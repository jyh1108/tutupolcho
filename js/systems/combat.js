/**
 * 솔로 전투 시스템
 * - 자동사냥 / AI 팀원 완전 제거
 * - 직업별 고유 평타 (검술사 3갈래 검기 / 마법사 유도 별탄 / 궁수 관통 화살)
 * - 슬라임 몬스터: 접촉 대미지 + 가끔씩 1발 탄막 발사
 * - 장착 스킬(Q/E/R) 동적 실행 + 스킬북 드롭 + 보물상자 3택 스킬 카드
 */
window.Abyss.Systems.Combat = (function () {
  const { Utils, Config, Data, Systems } = window.Abyss;

  let world = null;

  function createWorld(stageData) {
    const cls = Systems.Storage.getClassData();
    const stats = Systems.Storage.getComputedHeroStats();
    const { CX, CY } = Config.ARENA;

    world = {
      stage: stageData,
      classData: cls,
      elapsed: 0,
      portalLockTimer: 0.7,
      shakeTime: 0,
      shakeMag: 0,
      kills: 0,
      stageLoot: [],
      stageGoldEarned: 0,
      pendingSkillEvent: null,

      hero: {
        x: CX,
        y: CY + 110,
        facing: -Math.PI / 2,
        facingFlip: false,
        hp: stats.maxHp,
        shield: 0,
        ...stats,
        fireTimer: 0,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        invulnTimer: 0,
        afterimages: []
      },

      cooldowns: {
        slotQ: 0,
        slotE: 0,
        slotR: 0,
        dash: 0,
        potion: 0
      },
      potions: Config.POTION_CHARGES,

      enemies: [],
      boss: null,
      playerBullets: [],
      enemyBullets: [],
      telegraphs: [],
      lasers: [],
      drops: [],
      chest: null,
      particles: [],
      floatTexts: [],
      shockwaves: [],
      lightningArcs: []
    };

    return world;
  }

  function getWorld() { return world; }

  function syncHeroStatsFromStorage() {
    if (!world) return;
    const st = Systems.Storage.getComputedHeroStats();
    const h = world.hero;
    const ratio = h.maxHp > 0 ? h.hp / h.maxHp : 1;
    Object.assign(h, st);
    h.hp = Math.min(h.maxHp, Math.max(1, Math.round(h.maxHp * ratio)));
  }

  function setupRoom(room, enteredFrom = null) {
    const { CX, CY, PORTAL_DIST } = Config.ARENA;
    world.enemies = [];
    world.boss = null;
    world.playerBullets = [];
    world.enemyBullets = [];
    world.telegraphs = [];
    world.lasers = [];
    world.drops = [];
    world.chest = null;
    world.shockwaves = [];
    world.lightningArcs = [];
    world.portalLockTimer = 0.75;

    let spawnX = CX, spawnY = CY + 125;
    if (enteredFrom === "N") { spawnX = CX; spawnY = CY - PORTAL_DIST + 58; }
    else if (enteredFrom === "S") { spawnX = CX; spawnY = CY + PORTAL_DIST - 58; }
    else if (enteredFrom === "W") { spawnX = CX - PORTAL_DIST + 58; spawnY = CY; }
    else if (enteredFrom === "E") { spawnX = CX + PORTAL_DIST - 58; spawnY = CY; }

    world.hero.x = spawnX;
    world.hero.y = spawnY;
    clampToArena(world.hero);

    if (room.type === "treasure") {
      room.cleared = true;
      if (!room.chestOpened) {
        world.chest = { x: CX, y: CY - 10, radius: 32, pulse: 0 };
      }
      Systems.UI.showRoomBanner("✨ 보물 방", room.chestOpened ? "이미 보물을 회수했습니다" : "상자를 열면 장비와 3택 스킬 카드를 획득합니다!");
      return;
    }

    if (room.cleared) {
      Systems.UI.showRoomBanner("클리어된 구역", "포탈을 통해 인접 방으로 이동하세요");
      return;
    }

    if (room.type === "boss") {
      spawnBoss(world.stage.boss);
      Systems.UI.showRoomBanner("⚠ BOSS 구역", world.stage.boss.name);
      return;
    }

    // 초반 슬라임 무리 스폰
    const scale = world.stage.enemyScale;
    const count = room.type === "start" ? 4 : Utils.randInt(5, 7);
    const pool = world.stage.enemyPool;

    for (let i = 0; i < count; i++) {
      const typeKey = Utils.pick(pool);
      const base = Data.Stages.ENEMY_TYPES[typeKey];
      const ang = (Math.PI * 2 * i) / count + Utils.rand(-0.35, 0.35);
      const dist = Utils.rand(75, 160);
      let ex = CX + Math.cos(ang) * dist;
      let ey = CY + Math.sin(ang) * dist;

      if (Utils.dist(ex, ey, world.hero.x, world.hero.y) < 120) {
        ex = CX - Math.cos(ang) * dist;
        ey = CY - Math.sin(ang) * dist;
      }

      world.enemies.push({
        id: Utils.uid(),
        typeKey,
        spriteKey: base.spriteKey,
        name: base.name,
        x: ex,
        y: ey,
        hp: Math.round(base.hp * scale),
        maxHp: Math.round(base.hp * scale),
        atk: Math.round(base.atk * scale),
        contactDmg: Math.round(base.contactDmg * scale),
        speed: base.speed,
        radius: base.radius,
        drawSize: base.drawSize,
        bulletColor: base.bulletColor,
        bulletSpeed: base.bulletSpeed,
        pattern: base.pattern,
        fireCd: base.fireCd,
        fireTimer: Utils.rand(1.1, base.fireCd + 0.9),
        hopPhase: Utils.rand(0, Math.PI * 2),
        gold: Math.round(base.gold * scale),
        hitFlash: 0
      });
    }

    Systems.UI.showRoomBanner(
      room.type === "start" ? `${world.stage.id} 던전 진입` : "슬라임 구역",
      "슬라임 접촉과 탄막을 피해 모두 처치하세요!"
    );
  }

  function spawnBoss(b) {
    const { CX, CY } = Config.ARENA;
    world.boss = {
      id: "boss_" + Utils.uid(),
      name: b.name,
      spriteKey: b.spriteKey,
      x: CX,
      y: CY - 68,
      hp: b.hp,
      maxHp: b.hp,
      atk: b.atk,
      contactDmg: b.contactDmg,
      radius: b.radius,
      drawSize: b.drawSize,
      speed: b.speed,
      patterns: b.patterns,
      patternIdx: 0,
      actionTimer: 1.5,
      enraged: false,
      hitFlash: 0,
      animTime: 0
    };
  }

  function clampToArena(ent) {
    const { CX, CY, RADIUS } = Config.ARENA;
    const dx = ent.x - CX;
    const dy = ent.y - CY;
    const d = Math.hypot(dx, dy);
    const limit = RADIUS - (ent.radius || 16);
    if (d > limit && d > 0) {
      ent.x = CX + (dx / d) * limit;
      ent.y = CY + (dy / d) * limit;
    }
  }

  function addShake(time, mag) {
    world.shakeTime = Math.max(world.shakeTime, time);
    world.shakeMag = Math.max(world.shakeMag, mag);
  }

  function addFloatText(x, y, text, color = "#fff", size = 16, bold = false) {
    world.floatTexts.push({
      x: x + Utils.rand(-12, 12),
      y: y + Utils.rand(-8, 6),
      vy: -48,
      text: String(text),
      color,
      size,
      bold,
      life: 0.72,
      maxLife: 0.72
    });
  }

  function spawnParticles(x, y, color, count = 8, speed = 130, size = 4) {
    for (let i = 0; i < count; i++) {
      const a = Utils.rand(0, Math.PI * 2);
      const sp = Utils.rand(speed * 0.35, speed);
      world.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color,
        size: Utils.rand(size * 0.6, size * 1.3),
        life: Utils.rand(0.22, 0.55),
        maxLife: 0.55
      });
    }
  }

  // ==================== 동적 스킬 슬롯(Q / E / R) 실행 ====================
  function useSkillSlot(slotKey) {
    if (!world || world.cooldowns[slotKey] > 0) return;
    const save = Systems.Storage.get();
    const skillId = save.equippedSkills[slotKey];
    const sk = Data.Skills[skillId];
    if (!sk) return;

    const lv = save.unlockedSkills[skillId] || 1;
    const lvMult = 1 + (lv - 1) * 0.14;
    world.cooldowns[slotKey] = sk.cooldown;

    const h = world.hero;
    const target = findNearestEnemy(h.x, h.y);
    const aim = target ? Utils.angle(h.x, h.y, target.x, target.y) : h.facing;

    if (sk.clearsAllBullets) {
      Systems.Audio.playUltimate();
      addShake(0.42, 10);
      world.enemyBullets.forEach((b) => spawnParticles(b.x, b.y, sk.color, 2, 65, 3));
      world.enemyBullets = [];
    } else {
      Systems.Audio.playSkill();
      addShake(0.16, 6);
    }

    // 스킬별 고유 효과 실행
    if (skillId === "cross_slash") {
      for (let i = 0; i < 8; i++) {
        spawnPlayerBullet(h.x, h.y, aim + (Math.PI * 2 * i) / 8, 460, h.atk * sk.damageMult * lvMult, sk.color, "slash", true, 14);
      }
      [-0.18, 0, 0.18].forEach((off) => {
        spawnPlayerBullet(h.x, h.y, aim + off, 540, h.atk * sk.damageMult * 0.85 * lvMult, "#fff2a8", "slash", true, 16);
      });
    } else if (skillId === "arcane_barrage") {
      const cnt = sk.count || 7;
      for (let i = 0; i < cnt; i++) {
        const off = ((i - (cnt - 1) / 2) * 0.24);
        spawnPlayerBullet(h.x, h.y, aim + off, 380, h.atk * sk.damageMult * lvMult, sk.color, "magic", false, 10, true);
      }
    } else if (skillId === "piercing_volley") {
      for (let i = -3; i <= 3; i++) {
        spawnPlayerBullet(h.x, h.y, aim + i * 0.12, 600, h.atk * sk.damageMult * lvMult, sk.color, "arrow", true, 11);
      }
    } else if (skillId === "flame_vortex") {
      for (let i = 0; i < 12; i++) {
        spawnPlayerBullet(h.x, h.y, aim + (Math.PI * 2 * i) / 12, 390, h.atk * sk.damageMult * lvMult, sk.color, "magic", true, 12);
      }
      world.shockwaves.push({ x: h.x, y: h.y, r: 16, maxR: 130, color: sk.color, life: 0.35, maxLife: 0.35 });
    } else if (skillId === "chain_lightning") {
      const targets = getAllTargets()
        .map((e) => ({ e, d: Utils.dist(h.x, h.y, e.x, e.y) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, sk.maxTargets || 5);
      let prevX = h.x, prevY = h.y;
      targets.forEach(({ e }) => {
        world.lightningArcs.push({ x1: prevX, y1: prevY, x2: e.x, y2: e.y, life: 0.28, maxLife: 0.28 });
        damageEnemy(e, h.atk * sk.damageMult * lvMult, h.critRate + 0.15, h.critMult, sk.color);
        spawnParticles(e.x, e.y, sk.color, 10, 140, 4);
        prevX = e.x; prevY = e.y;
      });
    } else if (skillId === "whirlwind_guard" || skillId === "abyss_pulse" || skillId === "gale_step" || skillId === "abyss_shield") {
      const rad = sk.radius || 165;
      world.shockwaves.push({ x: h.x, y: h.y, r: 18, maxR: rad, color: sk.color, life: 0.38, maxLife: 0.38 });
      if (sk.clearsBullets) {
        world.enemyBullets = world.enemyBullets.filter((b) => {
          if (Utils.dist(h.x, h.y, b.x, b.y) <= rad) {
            spawnParticles(b.x, b.y, sk.color, 3, 70, 3);
            return false;
          }
          return true;
        });
      }
      if (sk.shieldRatio) {
        h.shield = Math.min(Math.round(h.maxHp * 0.6), h.shield + Math.round(h.maxHp * sk.shieldRatio * lvMult));
        addFloatText(h.x, h.y - 26, "보호막!", "#6be6ff", 16, true);
      }
      getAllTargets().forEach((e) => {
        if (Utils.dist(h.x, h.y, e.x, e.y) <= rad + e.radius) {
          damageEnemy(e, h.atk * sk.damageMult * lvMult, h.critRate, h.critMult, sk.color);
          // 슬라임 넉백
          if (!world.boss || e.id !== world.boss.id) {
            const ka = Utils.angle(h.x, h.y, e.x, e.y);
            e.x += Math.cos(ka) * 42;
            e.y += Math.sin(ka) * 42;
            clampToArena(e);
          }
        }
      });
    } else if (skillId === "holy_judgment" || skillId === "astral_nova" || skillId === "spirit_tempest") {
      const { CX, CY } = Config.ARENA;
      world.shockwaves.push({ x: CX, y: CY, r: 22, maxR: 280, color: sk.color, life: 0.55, maxLife: 0.55 });
      if (skillId === "spirit_tempest") {
        for (let i = 0; i < 16; i++) {
          spawnPlayerBullet(h.x, h.y, (Math.PI * 2 * i) / 16, 560, h.atk * 2.2 * lvMult, sk.color, "arrow", true, 12);
        }
      }
      getAllTargets().forEach((e) => {
        damageEnemy(e, h.atk * sk.damageMult * lvMult, h.critRate + 0.2, h.critMult, sk.color);
        spawnParticles(e.x, e.y, sk.color, 16, 185, 5);
      });
      if (sk.healRatio) healHero(h.maxHp * sk.healRatio);
      addFloatText(h.x, h.y - 30, sk.name + "!", sk.color, 18, true);
    }
  }

  function useDash() {
    if (!world || world.cooldowns.dash > 0) return;
    const dCfg = Config.DASH;
    world.cooldowns.dash = dCfg.cooldown;
    Systems.Audio.playDash();

    const h = world.hero;
    const mv = Systems.Input.getMoveVector();
    const dx = mv.active ? mv.x : Math.cos(h.facing);
    const dy = mv.active ? mv.y : Math.sin(h.facing);
    const len = Math.hypot(dx, dy) || 1;
    h.dashVx = (dx / len) * h.speed * dCfg.speedMult;
    h.dashVy = (dy / len) * h.speed * dCfg.speedMult;
    h.dashTimer = dCfg.duration;
    h.invulnTimer = Math.max(h.invulnTimer, dCfg.invulnDuration);
    spawnParticles(h.x, h.y, world.classData.ringColor, 12, 130, 4);
  }

  function usePotion() {
    if (!world || world.potions <= 0 || world.cooldowns.potion > 0) return;
    if (world.hero.hp >= world.hero.maxHp) return;
    world.potions -= 1;
    world.cooldowns.potion = Config.POTION_COOLDOWN;
    Systems.Audio.playHeal();
    healHero(world.hero.maxHp * Config.POTION_HEAL_RATIO);
  }

  function healHero(amount) {
    const h = world.hero;
    const val = Math.round(amount);
    h.hp = Math.min(h.maxHp, h.hp + val);
    addFloatText(h.x, h.y - 24, `+${val}`, "#69ff7a", 15, true);
    spawnParticles(h.x, h.y, "#69ff7a", 8, 90, 3);
  }

  // ==================== 메인 업데이트 ====================
  function update(dt) {
    if (!world) return null;

    world.elapsed += dt;
    if (world.portalLockTimer > 0) world.portalLockTimer -= dt;
    if (world.shakeTime > 0) world.shakeTime -= dt;

    Object.keys(world.cooldowns).forEach((k) => {
      if (world.cooldowns[k] > 0) world.cooldowns[k] = Math.max(0, world.cooldowns[k] - dt);
    });

    const room = Systems.Dungeon.getCurrentRoom();

    updateHero(dt);
    updateEnemies(dt);
    if (world.boss) updateBoss(dt);
    updateTelegraphs(dt);
    updateLasers(dt);
    updateBullets(dt);
    const pickupEvent = updateDropsAndChest(dt, room);
    updateEffects(dt);

    if (pickupEvent) return pickupEvent;

    // 방 클리어 판정
    if (!room.cleared && world.enemies.length === 0 && !world.boss) {
      room.cleared = true;
      if (room.type === "boss") {
        return handleStageVictory();
      } else {
        Systems.Audio.playPortal();
        Systems.UI.showRoomBanner("구역 클리어!", "포탈이 열렸습니다. 다음 방으로 이동하세요");
      }
    }

    // 포탈 이동
    if (room.cleared && world.portalLockTimer <= 0) {
      const portals = Systems.Dungeon.getPortalPositions(room);
      for (const p of portals) {
        if (Utils.dist(world.hero.x, world.hero.y, p.x, p.y) < Config.ARENA.PORTAL_RADIUS + 10) {
          Systems.Audio.playPortal();
          const moved = Systems.Dungeon.moveThroughPortal(p.dir);
          if (moved) {
            setupRoom(moved.room, moved.enteredFrom);
            return "ROOM_CHANGED";
          }
        }
      }
    }

    if (world.hero.hp <= 0) return "GAME_OVER";
    return null;
  }

  function handleStageVictory() {
    Systems.Audio.playVictory();
    const stage = world.stage;
    Systems.Storage.markStageCleared(stage.index);
    Systems.Storage.addGold(stage.clearGold);
    world.stageGoldEarned += stage.clearGold;
    Systems.Storage.addExp(120 + stage.index * 70);

    const dropCount = stage.index >= 4 ? 2 : 1;
    for (let i = 0; i < dropCount; i++) {
      const item = Data.Items.generateItem(stage.index, true);
      Systems.Storage.addItem(item);
      world.stageLoot.push(item);
    }

    // 보스 격파 보상으로 스킬북 1종 자동 해금/강화 기록
    const allSkillIds = Object.keys(Data.Skills);
    const bonusSkill = Utils.pick(allSkillIds);
    const res = Systems.Storage.unlockOrUpgradeSkill(bonusSkill);
    world.stageLoot.push({
      isSkillBook: true,
      name: `${Data.Skills[bonusSkill].name} ${res.isNew ? "해금!" : `Lv.${res.level}`}`,
      icon: Data.Skills[bonusSkill].icon,
      rarity: Data.Skills[bonusSkill].rarity
    });

    return "STAGE_CLEAR";
  }

  // ==================== 수동 영웅 이동 & 직업별 기본 공격 ====================
  function updateHero(dt) {
    const h = world.hero;
    if (h.invulnTimer > 0) h.invulnTimer -= dt;

    h.afterimages.forEach((a) => (a.life -= dt));
    h.afterimages = h.afterimages.filter((a) => a.life > 0);

    if (h.dashTimer > 0) {
      h.dashTimer -= dt;
      h.x += h.dashVx * dt;
      h.y += h.dashVy * dt;
      h.afterimages.push({ x: h.x, y: h.y, life: 0.22 });
    } else {
      const mv = Systems.Input.getMoveVector();
      if (mv.active) {
        h.x += mv.x * h.speed * dt;
        h.y += mv.y * h.speed * dt;
        h.facing = Math.atan2(mv.y, mv.x);
        if (Math.abs(mv.x) > 0.1) h.facingFlip = mv.x < 0;
      }
    }
    clampToArena(h);

    // 전투 중 가장 가까운 적을 향해 직업별 기본 공격 발사
    h.fireTimer -= dt;
    const target = findNearestEnemy(h.x, h.y);
    if (target && h.fireTimer <= 0) {
      h.fireTimer = h.fireInterval;
      const ang = Utils.angle(h.x, h.y, target.x, target.y);
      h.facing = ang;
      if (Math.cos(ang) < -0.15) h.facingFlip = true;
      else if (Math.cos(ang) > 0.15) h.facingFlip = false;

      const cls = world.classData;
      if (cls.id === "swordsman") {
        Systems.Audio.playSlash();
        [-0.14, 0, 0.14].forEach((off, idx) => {
          spawnPlayerBullet(h.x, h.y, ang + off, 510, h.atk * (idx === 1 ? 0.65 : 0.42), cls.bulletColor, "slash", false, 10);
        });
      } else if (cls.id === "mage") {
        Systems.Audio.playMagic();
        [-0.22, 0, 0.22].forEach((off) => {
          spawnPlayerBullet(h.x, h.y, ang + off, 390, h.atk * 0.5, cls.bulletColor, "magic", false, 9, true);
        });
      } else if (cls.id === "ranger") {
        Systems.Audio.playArrow();
        [-0.06, 0.06].forEach((off) => {
          spawnPlayerBullet(h.x, h.y, ang + off, 610, h.atk * 0.55, cls.bulletColor, "arrow", true, 8);
        });
      }
    }
  }

  // ==================== 슬라임 몬스터 (접촉 대미지 + 가끔 1발 탄막) ====================
  function updateEnemies(dt) {
    const h = world.hero;
    for (const e of world.enemies) {
      if (e.hitFlash > 0) e.hitFlash -= dt;
      e.hopPhase += dt * 4.5;

      const d = Utils.dist(e.x, e.y, h.x, h.y);
      const ang = Utils.angle(e.x, e.y, h.x, h.y);

      // 슬라임이 플레이어를 향해 통통 튀며 접근
      if (d > 4) {
        const hopBoost = 0.75 + Math.abs(Math.sin(e.hopPhase)) * 0.45;
        e.x += Math.cos(ang) * e.speed * hopBoost * dt;
        e.y += Math.sin(ang) * e.speed * hopBoost * dt;
        clampToArena(e);
      }

      // 가까이 붙으면 접촉 대미지!
      if (d < e.radius + h.radius - 2) {
        damageHero(e.contactDmg, e.x, e.y);
      }

      // 가끔씩 탄 1발씩 발사
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireCd * Utils.rand(0.85, 1.25);
        const radius = e.pattern === "single_heavy" ? 9 : 7;
        spawnEnemyBullet(e.x, e.y, ang, e.bulletSpeed, e.atk, e.bulletColor, radius);
      }
    }
  }

  // ==================== 보스 업데이트 ====================
  function updateBoss(dt) {
    const b = world.boss;
    const h = world.hero;
    b.animTime += dt;
    if (b.hitFlash > 0) b.hitFlash -= dt;

    if (!b.enraged && b.hp / b.maxHp <= 0.5) {
      b.enraged = true;
      addShake(0.4, 9);
      addFloatText(b.x, b.y - b.radius - 10, "광폭화!", "#ff3855", 22, true);
      world.shockwaves.push({ x: b.x, y: b.y, r: 20, maxR: 220, color: "#ff2644", life: 0.5, maxLife: 0.5 });
    }

    const { CX, CY } = Config.ARENA;
    const goalX = CX + Math.sin(b.animTime * 0.65) * 65;
    const goalY = CY - 62 + Math.cos(b.animTime * 0.48) * 36;
    b.x += (goalX - b.x) * dt * 1.2;
    b.y += (goalY - b.y) * dt * 1.2;

    // 보스 몸통 접촉 대미지
    if (Utils.dist(b.x, b.y, h.x, h.y) < b.radius + h.radius - 6) {
      damageHero(b.contactDmg, b.x, b.y);
    }

    b.actionTimer -= dt;
    if (b.actionTimer <= 0) {
      const pat = b.patterns[b.patternIdx % b.patterns.length];
      b.patternIdx++;
      executeBossPattern(b, pat);
      b.actionTimer = b.enraged ? 1.8 : 2.4;
    }
  }

  function executeBossPattern(b, pat) {
    const h = world.hero;
    const aim = Utils.angle(b.x, b.y, h.x, h.y);
    const { CX, CY, RADIUS } = Config.ARENA;

    if (pat === "meteors") {
      const count = b.enraged ? 5 : 4;
      for (let i = 0; i < count; i++) {
        let tx, ty;
        if (i === 0) {
          tx = h.x + Utils.rand(-18, 18);
          ty = h.y + Utils.rand(-18, 18);
        } else {
          const a = Utils.rand(0, Math.PI * 2);
          const r = Utils.rand(50, RADIUS - 55);
          tx = CX + Math.cos(a) * r;
          ty = CY + Math.sin(a) * r;
        }
        world.telegraphs.push({
          type: "circle", x: tx, y: ty, radius: 44, elapsed: 0,
          duration: b.enraged ? 0.98 : 1.18, damage: b.atk * 1.25
        });
      }
    } else if (pat === "laser_sweep") {
      Systems.Audio.playLaser();
      world.lasers.push({
        ox: b.x, oy: b.y + 10, angle: aim - 0.55, sweepSpeed: b.enraged ? 0.8 : 0.62,
        length: 440, width: 18, elapsed: 0, chargeTime: 0.82, activeTime: 1.35, damage: b.atk * 0.9, tickTimer: 0
      });
    } else if (pat === "cone_cleave") {
      world.telegraphs.push({
        type: "cone", x: b.x, y: b.y + 12, angle: aim, spread: 0.85, radius: 215,
        elapsed: 0, duration: b.enraged ? 0.88 : 1.08, damage: b.atk * 1.35
      });
    } else if (pat === "spiral_hell") {
      const waves = b.enraged ? 16 : 12;
      for (let i = 0; i < waves; i++) {
        const a = aim + (Math.PI * 2 * i) / waves;
        spawnEnemyBullet(b.x, b.y, a, 175, b.atk * 0.85, "#ff3b6b", 8);
      }
    } else if (pat === "radial_curtain") {
      const count = b.enraged ? 14 : 10;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + b.animTime;
        spawnEnemyBullet(b.x, b.y, a, 160, b.atk * 0.85, "#ff7b3b", 8);
      }
    }
  }

  function updateTelegraphs(dt) {
    const alive = [];
    for (const t of world.telegraphs) {
      t.elapsed += dt;
      if (t.elapsed >= t.duration) triggerTelegraphExplosion(t);
      else alive.push(t);
    }
    world.telegraphs = alive;
  }

  function triggerTelegraphExplosion(t) {
    Systems.Audio.playMeteor();
    addShake(0.16, 6);
    const h = world.hero;

    if (t.type === "circle") {
      spawnParticles(t.x, t.y, "#ff6824", 16, 170, 5);
      world.shockwaves.push({ x: t.x, y: t.y, r: 10, maxR: t.radius * 1.15, color: "#ff5524", life: 0.3, maxLife: 0.3 });
      for (let i = 0; i < 4; i++) {
        spawnEnemyBullet(t.x, t.y, (Math.PI / 2) * i + 0.4, 140, t.damage * 0.55, "#ff8b38", 6);
      }
      if (Utils.dist(h.x, h.y, t.x, t.y) <= t.radius + h.radius * 0.5) damageHero(t.damage);
    } else if (t.type === "cone") {
      spawnParticles(t.x + Math.cos(t.angle) * 90, t.y + Math.sin(t.angle) * 90, "#ff2a4b", 18, 175, 5);
      const d = Utils.dist(t.x, t.y, h.x, h.y);
      if (d <= t.radius + h.radius * 0.5) {
        const a = Utils.angle(t.x, t.y, h.x, h.y);
        let diff = Math.abs(a - t.angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff <= t.spread / 2) damageHero(t.damage);
      }
    }
  }

  function updateLasers(dt) {
    const h = world.hero;
    const alive = [];
    for (const l of world.lasers) {
      l.elapsed += dt;
      if (world.boss) { l.ox = world.boss.x; l.oy = world.boss.y + 10; }
      if (l.elapsed >= l.chargeTime + l.activeTime) continue;

      if (l.elapsed >= l.chargeTime) {
        l.angle += l.sweepSpeed * dt;
        l.tickTimer -= dt;
        if (l.tickTimer <= 0) {
          l.tickTimer = 0.22;
          const ex = l.ox + Math.cos(l.angle) * l.length;
          const ey = l.oy + Math.sin(l.angle) * l.length;
          if (pointToSegmentDist(h.x, h.y, l.ox, l.oy, ex, ey) < l.width * 0.65 + h.radius * 0.6) {
            damageHero(l.damage);
          }
        }
      }
      alive.push(l);
    }
    world.lasers = alive;
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const lenSq = dx * dx + dy * dy || 1;
    const t = Utils.clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  // ==================== 투사체 & 충돌 ====================
  function spawnPlayerBullet(x, y, angle, speed, damage, color, style = "slash", pierce = false, radius = 8, homing = false) {
    world.playerBullets.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      angle, speed, damage, color, style, pierce, radius, homing, hitIds: new Set(), life: 1.5
    });
  }

  function spawnEnemyBullet(x, y, angle, speed, damage, color, radius = 7) {
    world.enemyBullets.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, damage, color, radius, life: 4.5
    });
  }

  function updateBullets(dt) {
    const { CX, CY, RADIUS } = Config.ARENA;
    const targets = getAllTargets();
    const h = world.hero;

    world.playerBullets = world.playerBullets.filter((b) => {
      b.life -= dt;
      if (b.life <= 0) return false;

      if (b.homing && targets.length > 0) {
        const nearest = findNearestEnemy(b.x, b.y);
        if (nearest) {
          const desired = Utils.angle(b.x, b.y, nearest.x, nearest.y);
          const cur = Math.atan2(b.vy, b.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const next = cur + Utils.clamp(diff, -5.8 * dt, 5.8 * dt);
          b.vx = Math.cos(next) * b.speed;
          b.vy = Math.sin(next) * b.speed;
          b.angle = next;
        }
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Utils.dist(b.x, b.y, CX, CY) > RADIUS + 28) return false;

      for (const e of targets) {
        if (e.hp <= 0 || b.hitIds.has(e.id)) continue;
        if (Utils.dist(b.x, b.y, e.x, e.y) <= b.radius + e.radius) {
          b.hitIds.add(e.id);
          damageEnemy(e, b.damage, h.critRate, h.critMult, "#ffffff");
          spawnParticles(b.x, b.y, b.color, 4, 90, 3);
          if (!b.pierce) return false;
        }
      }
      return true;
    });

    world.enemyBullets = world.enemyBullets.filter((b) => {
      b.life -= dt;
      if (b.life <= 0) return false;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Utils.dist(b.x, b.y, CX, CY) > RADIUS + 20) return false;

      if (Utils.dist(b.x, b.y, h.x, h.y) <= b.radius + h.radius * 0.65) {
        damageHero(b.damage);
        spawnParticles(b.x, b.y, b.color, 5, 80, 3);
        return false;
      }
      return true;
    });
  }

  function damageEnemy(enemy, rawDmg, critRate, critMult, baseColor) {
    const isCrit = Math.random() < critRate;
    const dmg = Math.max(1, Math.round(rawDmg * (isCrit ? critMult : 1) * Utils.rand(0.92, 1.08)));
    enemy.hp -= dmg;
    enemy.hitFlash = 0.1;

    if (isCrit) {
      Systems.Audio.playCrit();
      addFloatText(enemy.x, enemy.y - enemy.radius * 0.7, dmg, "#ffd84d", 20, true);
    } else {
      Systems.Audio.playHit();
      addFloatText(enemy.x, enemy.y - enemy.radius * 0.6, dmg, baseColor, 14, false);
    }

    if (enemy.hp <= 0) onEnemyKilled(enemy);
  }

  function onEnemyKilled(enemy) {
    world.kills += 1;
    spawnParticles(enemy.x, enemy.y, enemy.bulletColor || "#ff4d6a", 18, 170, 5);
    addShake(0.12, 4);

    if (world.boss && enemy.id === world.boss.id) {
      world.boss = null;
      world.enemyBullets = [];
      world.telegraphs = [];
      world.lasers = [];
      addShake(0.5, 12);
      return;
    }

    world.enemies = world.enemies.filter((e) => e.id !== enemy.id);
    spawnDrop(enemy.x, enemy.y, "gold", enemy.gold || 20);

    const roll = Math.random();
    if (roll < 0.14) {
      // 스킬북 드롭!
      const skId = Utils.pick(Object.keys(Data.Skills));
      spawnDrop(enemy.x + Utils.rand(-18, 18), enemy.y + Utils.rand(-18, 18), "skill_tome", skId);
    } else if (roll < 0.36) {
      const item = Data.Items.generateItem(world.stage.index, false);
      spawnDrop(enemy.x + Utils.rand(-18, 18), enemy.y + Utils.rand(-18, 18), "item", item);
    }
    Systems.Storage.addExp(20 + world.stage.index * 8);
  }

  function damageHero(rawDmg, srcX = null, srcY = null) {
    const h = world.hero;
    if (h.invulnTimer > 0 || h.hp <= 0) return;

    let dmg = Math.max(8, Math.round(rawDmg - h.def * 0.65));
    h.invulnTimer = 0.62;

    if (h.shield > 0) {
      const absorbed = Math.min(h.shield, dmg);
      h.shield -= absorbed;
      dmg -= absorbed;
      if (absorbed > 0) addFloatText(h.x, h.y - 26, `방어 -${absorbed}`, "#6be6ff", 13, true);
    }

    if (dmg > 0) {
      h.hp = Math.max(0, h.hp - dmg);
      Systems.Audio.playHurt();
      addFloatText(h.x, h.y - 20, `-${dmg}`, "#ff5268", 15, true);
      addShake(0.16, 6);
    }

    // 접촉 피격 시 살짝 밀려나 연속 충돌 방지
    if (srcX !== null && srcY !== null) {
      const ka = Utils.angle(srcX, srcY, h.x, h.y);
      h.x += Math.cos(ka) * 20;
      h.y += Math.sin(ka) * 20;
      clampToArena(h);
    }
  }

  // ==================== 드롭 / 보물상자 / 스킬북 습득 ====================
  function spawnDrop(x, y, kind, payload) {
    world.drops.push({ x, y, kind, payload, bob: Utils.rand(0, Math.PI * 2) });
  }

  function updateDropsAndChest(dt, room) {
    const h = world.hero;
    let skillEvent = null;

    if (world.chest) {
      world.chest.pulse += dt * 3;
      if (Utils.dist(h.x, h.y, world.chest.x, world.chest.y) < world.chest.radius + h.radius + 14) {
        room.chestOpened = true;
        Systems.Audio.playLoot();
        spawnParticles(world.chest.x, world.chest.y, "#ffd95e", 26, 190, 5);

        const goldAmt = 95 + world.stage.index * 55;
        spawnDrop(world.chest.x - 28, world.chest.y + 14, "gold", goldAmt);
        const item = Data.Items.generateItem(world.stage.index, true);
        spawnDrop(world.chest.x + 28, world.chest.y + 14, "item", item);
        if (world.potions < Config.POTION_CHARGES) {
          spawnDrop(world.chest.x, world.chest.y + 30, "potion", 1);
        }
        world.chest = null;

        // 보물상자 개봉 시 3택 스킬 카드 선택 이벤트 발동!
        const choices = Utils.shuffle(Object.keys(Data.Skills)).slice(0, 3);
        world.pendingSkillEvent = { mode: "choice3", choices };
        skillEvent = "SKILL_PICK";
      }
    }

    world.drops = world.drops.filter((d) => {
      d.bob += dt * 4;
      const dist = Utils.dist(h.x, h.y, d.x, d.y);
      if (dist < 115 || room.cleared) {
        const ang = Utils.angle(d.x, d.y, h.x, h.y);
        d.x += Math.cos(ang) * 320 * dt;
        d.y += Math.sin(ang) * 320 * dt;
      }
      if (dist < 26) {
        if (d.kind === "gold") {
          Systems.Storage.addGold(d.payload);
          world.stageGoldEarned += d.payload;
          addFloatText(h.x, h.y - 24, `+${d.payload}G`, "#ffd866", 13, true);
        } else if (d.kind === "item") {
          Systems.Audio.playLoot();
          Systems.Storage.addItem(d.payload);
          world.stageLoot.push(d.payload);
          const rc = Config.RARITIES[d.payload.rarity];
          addFloatText(h.x, h.y - 28, `[${rc.name}] ${d.payload.name}`, rc.color, 13, true);
          Systems.UI.showBagNotif(true);
        } else if (d.kind === "potion") {
          world.potions = Math.min(Config.POTION_CHARGES, world.potions + 1);
          addFloatText(h.x, h.y - 24, "포션 +1", "#ff7287", 14, true);
        } else if (d.kind === "skill_tome") {
          Systems.Audio.playLoot();
          world.pendingSkillEvent = { mode: "drop", skillId: d.payload };
          skillEvent = "SKILL_PICK";
        }
        return false;
      }
      return true;
    });

    return skillEvent;
  }

  function updateEffects(dt) {
    world.particles.forEach((p) => {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; p.life -= dt;
    });
    world.particles = world.particles.filter((p) => p.life > 0);

    world.floatTexts.forEach((f) => { f.y += f.vy * dt; f.life -= dt; });
    world.floatTexts = world.floatTexts.filter((f) => f.life > 0);

    world.shockwaves.forEach((s) => {
      s.life -= dt;
      s.r = Utils.lerp(16, s.maxR, 1 - s.life / s.maxLife);
    });
    world.shockwaves = world.shockwaves.filter((s) => s.life > 0);

    world.lightningArcs.forEach((a) => (a.life -= dt));
    world.lightningArcs = world.lightningArcs.filter((a) => a.life > 0);
  }

  function getAllTargets() {
    const arr = [...world.enemies];
    if (world.boss) arr.push(world.boss);
    return arr;
  }

  function findNearestEnemy(x, y) {
    let best = null, bestD = Infinity;
    for (const e of getAllTargets()) {
      if (e.hp <= 0) continue;
      const d = Utils.dist(x, y, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function recenterWorld(dx, dy) {
    if (!world || (dx === 0 && dy === 0)) return;
    world.hero.x += dx;
    world.hero.y += dy;
    clampToArena(world.hero);
    world.hero.afterimages.forEach((a) => { a.x += dx; a.y += dy; });
    world.enemies.forEach((e) => { e.x += dx; e.y += dy; clampToArena(e); });
    if (world.boss) { world.boss.x += dx; world.boss.y += dy; }
    [world.playerBullets, world.enemyBullets, world.telegraphs, world.drops, world.particles, world.floatTexts, world.shockwaves]
      .forEach((arr) => arr.forEach((o) => { o.x += dx; o.y += dy; }));
    world.lasers.forEach((l) => { l.ox += dx; l.oy += dy; });
    world.lightningArcs.forEach((a) => { a.x1 += dx; a.y1 += dy; a.x2 += dx; a.y2 += dy; });
    if (world.chest) { world.chest.x += dx; world.chest.y += dy; }
  }

  return {
    createWorld,
    getWorld,
    syncHeroStatsFromStorage,
    recenterWorld,
    setupRoom,
    update,
    useSkillSlot,
    useDash,
    usePotion
  };
})();
