/**
 * 전투, 탄막(Bullet-Hell), 장판(Telegraph), 보스 패턴, AI 동료 & 자동전투 시스템
 */
window.Abyss.Systems.Combat = (function () {
  const { Utils, Config, Data, Systems } = window.Abyss;

  let world = null;

  function createWorld(stageData) {
    const p1Stats = Systems.Storage.getComputedHeroStats("p1");
    const p2Stats = Systems.Storage.getComputedHeroStats("p2");
    const { CX, CY } = Config.ARENA;

    world = {
      stage: stageData,
      elapsed: 0,
      portalLockTimer: 0.7,
      shakeTime: 0,
      shakeMag: 0,
      kills: 0,
      stageLoot: [],
      stageGoldEarned: 0,

      p1: {
        id: "p1",
        x: CX - 56,
        y: CY + 95,
        facing: -Math.PI / 2,
        hp: p1Stats.maxHp,
        ...p1Stats,
        fireTimer: 0,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        invulnTimer: 0,
        afterimages: []
      },

      p2: {
        id: "p2",
        x: CX + 48,
        y: CY + 120,
        facing: -Math.PI / 2,
        hp: p2Stats.maxHp,
        ...p2Stats,
        fireTimer: 0,
        healAuraTimer: 7.0,
        reviveTimer: 0,
        invulnTimer: 0
      },

      cooldowns: {
        skillQ: 0,
        skillE: 0,
        ult: 0,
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
      shockwaves: []
    };

    return world;
  }

  function getWorld() {
    return world;
  }

  function syncHeroStatsFromStorage() {
    if (!world) return;
    ["p1", "p2"].forEach((key) => {
      const hero = world[key];
      const st = Systems.Storage.getComputedHeroStats(key);
      const ratio = hero.maxHp > 0 ? hero.hp / hero.maxHp : 1;
      Object.assign(hero, st);
      hero.hp = Math.min(hero.maxHp, Math.max(1, Math.round(hero.maxHp * ratio)));
    });
  }

  // 방 진입 시 적/보물상자/보스 배치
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
    world.portalLockTimer = 0.75;

    // 진입 방향에 맞춰 영웅 배치
    let spawnX = CX;
    let spawnY = CY + 125;
    if (enteredFrom === "N") { spawnX = CX; spawnY = CY - PORTAL_DIST + 58; }
    else if (enteredFrom === "S") { spawnX = CX; spawnY = CY + PORTAL_DIST - 58; }
    else if (enteredFrom === "W") { spawnX = CX - PORTAL_DIST + 58; spawnY = CY; }
    else if (enteredFrom === "E") { spawnX = CX + PORTAL_DIST - 58; spawnY = CY; }

    world.p1.x = spawnX - 18;
    world.p1.y = spawnY;
    world.p2.x = spawnX + 22;
    world.p2.y = spawnY + 14;
    clampToArena(world.p1);
    clampToArena(world.p2);

    if (room.type === "treasure") {
      room.cleared = true;
      if (!room.chestOpened) {
        world.chest = { x: CX, y: CY - 10, radius: 28, pulse: 0 };
      }
      Systems.UI.showRoomBanner("✨ 보물 방", room.chestOpened ? "이미 보물을 회수했습니다" : "황금 상자에 다가가 장비를 획득하세요!");
      return;
    }

    if (room.cleared) {
      Systems.UI.showRoomBanner("클리어된 구역", "포탈을 통해 인접 구역으로 이동하세요");
      return;
    }

    if (room.type === "boss") {
      spawnBoss(world.stage.boss);
      Systems.UI.showRoomBanner("⚠ BOSS 구역", world.stage.boss.name);
      return;
    }

    // 일반 / 시작 전투방 몬스터 스폰
    const scale = world.stage.enemyScale;
    const count = room.type === "start" ? 4 : Utils.randInt(5, 7);
    const pool = world.stage.enemyPool;

    for (let i = 0; i < count; i++) {
      const typeKey = Utils.pick(pool);
      const base = Data.Stages.ENEMY_TYPES[typeKey];
      const ang = (Math.PI * 2 * i) / count + Utils.rand(-0.3, 0.3);
      const dist = Utils.rand(70, 155);
      let ex = CX + Math.cos(ang) * dist;
      let ey = CY + Math.sin(ang) * dist;

      // 플레이어와 너무 가깝지 않도록 조정
      if (Utils.dist(ex, ey, world.p1.x, world.p1.y) < 115) {
        ex = CX - Math.cos(ang) * dist;
        ey = CY - Math.sin(ang) * dist;
      }

      world.enemies.push({
        id: Utils.uid(),
        typeKey,
        name: base.name,
        x: ex,
        y: ey,
        hp: Math.round(base.hp * scale),
        maxHp: Math.round(base.hp * scale),
        atk: Math.round(base.atk * scale),
        speed: base.speed,
        radius: base.radius,
        color: base.color,
        accent: base.accent,
        pattern: base.pattern,
        fireCd: base.fireCd,
        fireTimer: Utils.rand(0.6, base.fireCd),
        spiralAngle: Utils.rand(0, Math.PI * 2),
        gold: Math.round(base.gold * scale),
        hitFlash: 0
      });
    }

    Systems.UI.showRoomBanner(
      room.type === "start" ? `${world.stage.id} 던전 진입` : "전투 구역",
      "모든 몬스터를 처치하면 포탈이 열립니다"
    );
  }

  function spawnBoss(b) {
    const { CX, CY } = Config.ARENA;
    world.boss = {
      id: "boss_" + Utils.uid(),
      name: b.name,
      x: CX,
      y: CY - 70,
      hp: b.hp,
      maxHp: b.hp,
      atk: b.atk,
      radius: b.radius,
      speed: b.speed,
      color: b.color,
      swordColor: b.swordColor,
      patterns: b.patterns,
      patternIdx: 0,
      actionTimer: 1.4,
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
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color,
        size: Utils.rand(size * 0.6, size * 1.3),
        life: Utils.rand(0.22, 0.55),
        maxLife: 0.55
      });
    }
  }

  // ==================== 스킬 액션 ====================
  function useSkillQ() {
    if (!world || world.cooldowns.skillQ > 0) return;
    const sk = Data.Skills.skillQ;
    world.cooldowns.skillQ = sk.cooldown;
    Systems.Audio.playSkill();
    addShake(0.14, 5);

    const p1 = world.p1;
    const target = findNearestEnemy(p1.x, p1.y);
    const baseAng = target ? Utils.angle(p1.x, p1.y, target.x, target.y) : p1.facing;

    // 8방향 + 전방 집중 황금 검기
    for (let i = 0; i < 8; i++) {
      const ang = baseAng + (Math.PI * 2 * i) / 8;
      spawnPlayerBullet(p1.x, p1.y, ang, 460, p1.atk * sk.damageMult, "#ffd66b", "slash", true, 14);
    }
    [-0.18, 0, 0.18].forEach((off) => {
      spawnPlayerBullet(p1.x, p1.y, baseAng + off, 540, p1.atk * (sk.damageMult * 0.85), "#fff2a8", "slash", true, 16);
    });
    spawnParticles(p1.x, p1.y, "#ffd66b", 16, 170, 5);
  }

  function useSkillE() {
    if (!world || world.cooldowns.skillE > 0) return;
    const sk = Data.Skills.skillE;
    world.cooldowns.skillE = sk.cooldown;
    Systems.Audio.playSkill();
    addShake(0.2, 7);

    const p1 = world.p1;
    world.shockwaves.push({ x: p1.x, y: p1.y, r: 16, maxR: sk.radius, color: "#c25bff", life: 0.36, maxLife: 0.36 });

    // 반경 내 적 탄막 소거
    world.enemyBullets = world.enemyBullets.filter((b) => {
      if (Utils.dist(p1.x, p1.y, b.x, b.y) <= sk.radius) {
        spawnParticles(b.x, b.y, "#d98cff", 3, 70, 3);
        return false;
      }
      return true;
    });

    // 범위 피해
    getAllTargets().forEach((e) => {
      if (Utils.dist(p1.x, p1.y, e.x, e.y) <= sk.radius + e.radius) {
        damageEnemy(e, p1.atk * sk.damageMult, p1.critRate, p1.critMult, "#d98cff");
      }
    });
  }

  function useUltimate() {
    if (!world || world.cooldowns.ult > 0) return;
    const sk = Data.Skills.ult;
    world.cooldowns.ult = sk.cooldown;
    Systems.Audio.playUltimate();
    addShake(0.45, 11);

    // 화면 전체 탄막 소거
    world.enemyBullets.forEach((b) => spawnParticles(b.x, b.y, "#ff7ce5", 2, 60, 3));
    world.enemyBullets = [];

    const { CX, CY } = Config.ARENA;
    world.shockwaves.push({ x: CX, y: CY, r: 24, maxR: 280, color: "#ff5fe0", life: 0.55, maxLife: 0.55 });
    world.shockwaves.push({ x: world.p1.x, y: world.p1.y, r: 14, maxR: 220, color: "#ffd86b", life: 0.45, maxLife: 0.45 });

    // 모든 적에게 합동 다단 심판
    const combinedAtk = world.p1.atk + world.p2.atk * 0.75;
    getAllTargets().forEach((e) => {
      damageEnemy(e, combinedAtk * sk.damageMult * 0.55, world.p1.critRate + 0.2, world.p1.critMult, "#ffd95e");
      setTimeout(() => {
        if (world && e.hp > 0) {
          damageEnemy(e, combinedAtk * sk.damageMult * 0.55, world.p2.critRate + 0.2, world.p2.critMult, "#ff7ce5");
          spawnParticles(e.x, e.y, "#ff7ce5", 16, 190, 5);
        }
      }, 150);
    });

    // 듀오 체력 소량 회복
    healHero(world.p1, world.p1.maxHp * sk.healRatio);
    if (world.p2.hp > 0) healHero(world.p2, world.p2.maxHp * sk.healRatio);
    addFloatText(world.p1.x, world.p1.y - 26, "성광 심판!", "#ff99f0", 19, true);
  }

  function useDash(overrideDir = null) {
    if (!world || world.cooldowns.dash > 0) return;
    const sk = Data.Skills.dash;
    world.cooldowns.dash = sk.cooldown;
    Systems.Audio.playDash();

    const p1 = world.p1;
    let dx = 0;
    let dy = 0;
    if (overrideDir) {
      dx = overrideDir.x;
      dy = overrideDir.y;
    } else {
      const mv = Systems.Input.getMoveVector();
      if (mv.active) {
        dx = mv.x;
        dy = mv.y;
      } else {
        dx = Math.cos(p1.facing);
        dy = Math.sin(p1.facing);
      }
    }
    const len = Math.hypot(dx, dy) || 1;
    p1.dashVx = (dx / len) * p1.speed * sk.speedMult;
    p1.dashVy = (dy / len) * p1.speed * sk.speedMult;
    p1.dashTimer = sk.duration;
    p1.invulnTimer = Math.max(p1.invulnTimer, sk.invulnDuration);
    spawnParticles(p1.x, p1.y, "#74d4ff", 12, 130, 4);
  }

  function usePotion() {
    if (!world || world.potions <= 0 || world.cooldowns.potion > 0) return;
    if (world.p1.hp >= world.p1.maxHp && world.p2.hp >= world.p2.maxHp) return;
    world.potions -= 1;
    world.cooldowns.potion = Config.POTION_COOLDOWN;
    Systems.Audio.playHeal();

    healHero(world.p1, world.p1.maxHp * Config.POTION_HEAL_RATIO);
    if (world.p2.hp > 0) {
      healHero(world.p2, world.p2.maxHp * Config.POTION_HEAL_RATIO);
    } else {
      world.p2.hp = Math.round(world.p2.maxHp * 0.5);
      world.p2.reviveTimer = 0;
      addFloatText(world.p2.x, world.p2.y - 20, "부활!", "#7eff8d", 16, true);
    }
  }

  function healHero(hero, amount) {
    const val = Math.round(amount);
    hero.hp = Math.min(hero.maxHp, hero.hp + val);
    addFloatText(hero.x, hero.y - 22, `+${val}`, "#69ff7a", 15, true);
    spawnParticles(hero.x, hero.y, "#69ff7a", 8, 90, 3);
  }

  // ==================== 메인 프레임 업데이트 ====================
  function update(dt) {
    if (!world) return null;

    world.elapsed += dt;
    if (world.portalLockTimer > 0) world.portalLockTimer -= dt;
    if (world.shakeTime > 0) world.shakeTime -= dt;

    Object.keys(world.cooldowns).forEach((k) => {
      if (world.cooldowns[k] > 0) world.cooldowns[k] = Math.max(0, world.cooldowns[k] - dt);
    });

    const save = Systems.Storage.get();
    const room = Systems.Dungeon.getCurrentRoom();

    updateHeroP1(dt, save.autoBattle, room);
    updateHeroP2(dt);
    updateEnemies(dt);
    if (world.boss) updateBoss(dt);
    updateTelegraphs(dt);
    updateLasers(dt);
    updateBullets(dt);
    updateDropsAndChest(dt, room);
    updateEffects(dt);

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

    // 포탈 진입 체크
    if (room.cleared && world.portalLockTimer <= 0) {
      const portals = Systems.Dungeon.getPortalPositions(room);
      for (const p of portals) {
        if (Utils.dist(world.p1.x, world.p1.y, p.x, p.y) < Config.ARENA.PORTAL_RADIUS + 8) {
          Systems.Audio.playPortal();
          const moved = Systems.Dungeon.moveThroughPortal(p.dir);
          if (moved) {
            setupRoom(moved.room, moved.enteredFrom);
            return "ROOM_CHANGED";
          }
        }
      }
    }

    // 패배 체크
    if (world.p1.hp <= 0) {
      return "GAME_OVER";
    }

    return null;
  }

  function handleStageVictory() {
    Systems.Audio.playVictory();
    const stage = world.stage;
    Systems.Storage.markStageCleared(stage.index);
    Systems.Storage.addGold(stage.clearGold);
    world.stageGoldEarned += stage.clearGold;
    Systems.Storage.addExp(120 + stage.index * 70);

    // 보스 클리어 확정 장비 드롭
    const dropCount = stage.index >= 4 ? 2 : 1;
    for (let i = 0; i < dropCount; i++) {
      const item = Data.Items.generateItem(stage.index, true);
      Systems.Storage.addItem(item);
      world.stageLoot.push(item);
    }

    return "STAGE_CLEAR";
  }

  // ==================== 영웅 P1 이동 / 자동전투 ====================
  function updateHeroP1(dt, autoBattle, room) {
    const p1 = world.p1;
    if (p1.invulnTimer > 0) p1.invulnTimer -= dt;

    // 대시 잔상 정리
    p1.afterimages.forEach((a) => (a.life -= dt));
    p1.afterimages = p1.afterimages.filter((a) => a.life > 0);

    if (p1.dashTimer > 0) {
      p1.dashTimer -= dt;
      p1.x += p1.dashVx * dt;
      p1.y += p1.dashVy * dt;
      p1.afterimages.push({ x: p1.x, y: p1.y, life: 0.22 });
    } else {
      const manual = Systems.Input.getMoveVector();
      if (manual.active) {
        p1.x += manual.x * p1.speed * dt;
        p1.y += manual.y * p1.speed * dt;
        p1.facing = Math.atan2(manual.y, manual.x);
      } else if (autoBattle) {
        runAutoBattleP1(dt, room);
      }
    }
    clampToArena(p1);

    // 자동 기본 공격 (근처 적이 있으면 황금 검기 3연사)
    p1.fireTimer -= dt;
    const target = findNearestEnemy(p1.x, p1.y);
    if (target && p1.fireTimer <= 0) {
      p1.fireTimer = p1.fireInterval;
      const ang = Utils.angle(p1.x, p1.y, target.x, target.y);
      p1.facing = ang;
      Systems.Audio.playSlash();

      [-0.13, 0, 0.13].forEach((offset, idx) => {
        const mult = idx === 1 ? 0.65 : 0.42;
        spawnPlayerBullet(p1.x, p1.y, ang + offset, 510, p1.atk * mult, "#ffd972", "slash", false, 9);
      });
    }
  }

  function runAutoBattleP1(dt, room) {
    const p1 = world.p1;
    let vx = 0;
    let vy = 0;

    // 1. 위험 회피 (적 탄막 & 빨간 장판)
    const danger = computeAvoidanceVector(p1.x, p1.y, 115);
    vx += danger.x * 2.4;
    vy += danger.y * 2.4;

    if (danger.urgent && world.cooldowns.dash <= 0) {
      useDash({ x: danger.x || 1, y: danger.y || 0 });
      return;
    }

    // 2. 체력 낮으면 포션
    if (p1.hp / p1.maxHp < 0.42 && world.potions > 0) {
      usePotion();
    }

    // 3. 전투 중이면 적정 거리 유지 + 스킬 자동 사용
    const target = findNearestEnemy(p1.x, p1.y);
    if (target) {
      const d = Utils.dist(p1.x, p1.y, target.x, target.y);
      const ang = Utils.angle(p1.x, p1.y, target.x, target.y);
      const ideal = world.boss ? 165 : 135;
      if (d > ideal + 25) {
        vx += Math.cos(ang);
        vy += Math.sin(ang);
      } else if (d < ideal - 30) {
        vx -= Math.cos(ang);
        vy -= Math.sin(ang);
      } else {
        // 횡이동 스트레이핑
        vx += Math.cos(ang + Math.PI / 2) * 0.7;
        vy += Math.sin(ang + Math.PI / 2) * 0.7;
      }

      if (world.cooldowns.ult <= 0 && (world.boss || world.enemies.length >= 3)) useUltimate();
      else if (world.cooldowns.skillQ <= 0) useSkillQ();
      else if (world.cooldowns.skillE <= 0 && (world.enemyBullets.length >= 8 || d < 145)) useSkillE();
    } else if (world.chest) {
      const ang = Utils.angle(p1.x, p1.y, world.chest.x, world.chest.y);
      vx += Math.cos(ang) * 1.4;
      vy += Math.sin(ang) * 1.4;
    } else if (world.drops.length > 0) {
      const dr = world.drops[0];
      const ang = Utils.angle(p1.x, p1.y, dr.x, dr.y);
      vx += Math.cos(ang) * 1.4;
      vy += Math.sin(ang) * 1.4;
    } else if (room.cleared && world.portalLockTimer <= 0) {
      const nextDir = Systems.Dungeon.findNextObjectiveDir();
      const portals = Systems.Dungeon.getPortalPositions(room);
      const chosen = portals.find((p) => p.dir === nextDir) || portals[0];
      if (chosen) {
        const ang = Utils.angle(p1.x, p1.y, chosen.x, chosen.y);
        vx += Math.cos(ang) * 1.5;
        vy += Math.sin(ang) * 1.5;
      }
    }

    const len = Math.hypot(vx, vy);
    if (len > 0.1) {
      p1.x += (vx / len) * p1.speed * dt;
      p1.y += (vy / len) * p1.speed * dt;
      p1.facing = Math.atan2(vy, vx);
    }
  }

  // ==================== AI 동료 P2 (마법사 · 리아) ====================
  function updateHeroP2(dt) {
    const p2 = world.p2;
    if (p2.invulnTimer > 0) p2.invulnTimer -= dt;

    if (p2.hp <= 0) {
      p2.reviveTimer -= dt;
      if (p2.reviveTimer <= 0) {
        p2.hp = Math.round(p2.maxHp * 0.55);
        p2.invulnTimer = 2.0;
        addFloatText(p2.x, p2.y - 20, "리아 복귀!", "#ff99f0", 15, true);
      }
      return;
    }

    let vx = 0;
    let vy = 0;
    const danger = computeAvoidanceVector(p2.x, p2.y, 110);
    vx += danger.x * 2.5;
    vy += danger.y * 2.5;

    const target = findNearestEnemy(p2.x, p2.y);
    if (target) {
      const d = Utils.dist(p2.x, p2.y, target.x, target.y);
      const ang = Utils.angle(p2.x, p2.y, target.x, target.y);
      if (d < 145) {
        vx -= Math.cos(ang) * 1.1;
        vy -= Math.sin(ang) * 1.1;
      } else if (d > 210) {
        vx += Math.cos(ang) * 0.8;
        vy += Math.sin(ang) * 0.8;
      }
    }

    // 루온 근처 적정 거리 유지
    const dP1 = Utils.dist(p2.x, p2.y, world.p1.x, world.p1.y);
    if (dP1 > 110) {
      const a1 = Utils.angle(p2.x, p2.y, world.p1.x, world.p1.y);
      vx += Math.cos(a1) * 0.95;
      vy += Math.sin(a1) * 0.95;
    } else if (dP1 < 42) {
      const a1 = Utils.angle(world.p1.x, world.p1.y, p2.x, p2.y);
      vx += Math.cos(a1) * 0.7;
      vy += Math.sin(a1) * 0.7;
    }

    const len = Math.hypot(vx, vy);
    if (len > 0.15) {
      p2.x += (vx / len) * p2.speed * dt;
      p2.y += (vy / len) * p2.speed * dt;
      p2.facing = Math.atan2(vy, vx);
    }
    clampToArena(p2);

    // 마법사 보라빛 호밍 별탄 발사
    p2.fireTimer -= dt;
    if (target && p2.fireTimer <= 0) {
      p2.fireTimer = p2.fireInterval;
      const ang = Utils.angle(p2.x, p2.y, target.x, target.y);
      p2.facing = ang;
      Systems.Audio.playMagic();
      [-0.24, 0, 0.24].forEach((off) => {
        spawnPlayerBullet(p2.x, p2.y, ang + off, 390, p2.atk * 0.52, "#e06bff", "magic", false, 8, true);
      });
    }

    // 주기적 파티 치유 오라
    p2.healAuraTimer -= dt;
    if (p2.healAuraTimer <= 0) {
      p2.healAuraTimer = 10.5;
      if (world.p1.hp < world.p1.maxHp || p2.hp < p2.maxHp) {
        healHero(world.p1, world.p1.maxHp * 0.09);
        healHero(p2, p2.maxHp * 0.09);
        world.shockwaves.push({ x: p2.x, y: p2.y, r: 10, maxR: 110, color: "#ff7be5", life: 0.4, maxLife: 0.4 });
      }
    }
  }

  function computeAvoidanceVector(x, y, range) {
    let ax = 0;
    let ay = 0;
    let urgent = false;

    for (const b of world.enemyBullets) {
      const d = Utils.dist(x, y, b.x, b.y);
      if (d < range && d > 1) {
        const w = (range - d) / range;
        ax += ((x - b.x) / d) * w * 1.4;
        ay += ((y - b.y) / d) * w * 1.4;
        if (d < 34) urgent = true;
      }
    }

    for (const t of world.telegraphs) {
      if (t.type === "circle") {
        const d = Utils.dist(x, y, t.x, t.y);
        if (d < t.radius + 26) {
          const ang = d > 1 ? Utils.angle(t.x, t.y, x, y) : 0;
          ax += Math.cos(ang) * 2.2;
          ay += Math.sin(ang) * 2.2;
          if (t.elapsed / t.duration > 0.72) urgent = true;
        }
      }
    }

    // 아레나 외벽 밀어내기
    const { CX, CY, RADIUS } = Config.ARENA;
    const dc = Utils.dist(x, y, CX, CY);
    if (dc > RADIUS - 42) {
      const toCenter = Utils.angle(x, y, CX, CY);
      ax += Math.cos(toCenter) * 1.5;
      ay += Math.sin(toCenter) * 1.5;
    }

    return { x: ax, y: ay, urgent };
  }

  // ==================== 일반 몬스터 업데이트 ====================
  function updateEnemies(dt) {
    for (const e of world.enemies) {
      if (e.hitFlash > 0) e.hitFlash -= dt;
      const target = world.p1;
      const d = Utils.dist(e.x, e.y, target.x, target.y);
      const ang = Utils.angle(e.x, e.y, target.x, target.y);

      if (e.speed > 0 && d > 75) {
        e.x += Math.cos(ang) * e.speed * dt;
        e.y += Math.sin(ang) * e.speed * dt;
        clampToArena(e);
      }

      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireCd;
        fireEnemyPattern(e, ang);
      }
    }
  }

  function fireEnemyPattern(e, aimAng) {
    if (e.pattern === "aimed3") {
      [-0.22, 0, 0.22].forEach((off) => {
        spawnEnemyBullet(e.x, e.y, aimAng + off, 185, e.atk, "#ff684d", 7);
      });
    } else if (e.pattern === "spiral") {
      e.spiralAngle += 0.55;
      for (let i = 0; i < 5; i++) {
        const a = e.spiralAngle + (Math.PI * 2 * i) / 5;
        spawnEnemyBullet(e.x, e.y, a, 155, e.atk, "#d25eff", 7);
      }
    } else if (e.pattern === "radial6") {
      for (let i = 0; i < 6; i++) {
        spawnEnemyBullet(e.x, e.y, aimAng + (Math.PI * 2 * i) / 6, 170, e.atk, "#ff4b64", 8);
      }
    } else if (e.pattern === "ring8") {
      for (let i = 0; i < 8; i++) {
        spawnEnemyBullet(e.x, e.y, (Math.PI * 2 * i) / 8 + world.elapsed, 165, e.atk, "#5eeeff", 7);
      }
    } else if (e.pattern === "cone_and_ring") {
      world.telegraphs.push({
        type: "cone",
        x: e.x,
        y: e.y,
        angle: aimAng,
        spread: 0.7,
        radius: 130,
        elapsed: 0,
        duration: 0.9,
        damage: e.atk * 1.25
      });
      for (let i = 0; i < 8; i++) {
        spawnEnemyBullet(e.x, e.y, aimAng + (Math.PI * 2 * i) / 8, 175, e.atk, "#ff3b6b", 7);
      }
    }
  }

  // ==================== 보스 탄막 & 장판 패턴 ====================
  function updateBoss(dt) {
    const b = world.boss;
    b.animTime += dt;
    if (b.hitFlash > 0) b.hitFlash -= dt;

    if (!b.enraged && b.hp / b.maxHp <= 0.5) {
      b.enraged = true;
      addShake(0.4, 9);
      addFloatText(b.x, b.y - b.radius - 10, "광폭화!", "#ff3855", 22, true);
      world.shockwaves.push({ x: b.x, y: b.y, r: 20, maxR: 220, color: "#ff2644", life: 0.5, maxLife: 0.5 });
    }

    // 보스 완만한 위치 이동 (아레나 상단~중앙 장악)
    const { CX, CY } = Config.ARENA;
    const goalX = CX + Math.sin(b.animTime * 0.7) * 65;
    const goalY = CY - 62 + Math.cos(b.animTime * 0.5) * 35;
    b.x += (goalX - b.x) * dt * 1.3;
    b.y += (goalY - b.y) * dt * 1.3;

    b.actionTimer -= dt;
    if (b.actionTimer <= 0) {
      const pat = b.patterns[b.patternIdx % b.patterns.length];
      b.patternIdx++;
      executeBossPattern(b, pat);
      b.actionTimer = b.enraged ? 1.75 : 2.35;
    }
  }

  function executeBossPattern(b, pat) {
    const p1 = world.p1;
    const aim = Utils.angle(b.x, b.y, p1.x, p1.y);
    const { CX, CY, RADIUS } = Config.ARENA;

    if (pat === "meteors") {
      // 스크린샷 스타일 원형 과녁 낙하 메테오 4~5개
      const count = b.enraged ? 5 : 4;
      for (let i = 0; i < count; i++) {
        let tx, ty;
        if (i === 0) {
          tx = p1.x + Utils.rand(-20, 20);
          ty = p1.y + Utils.rand(-20, 20);
        } else {
          const a = Utils.rand(0, Math.PI * 2);
          const r = Utils.rand(50, RADIUS - 55);
          tx = CX + Math.cos(a) * r;
          ty = CY + Math.sin(a) * r;
        }
        world.telegraphs.push({
          type: "circle",
          x: tx,
          y: ty,
          radius: 44,
          elapsed: 0,
          duration: b.enraged ? 0.95 : 1.15,
          damage: b.atk * 1.25
        });
      }
    } else if (pat === "laser_sweep") {
      // 스크린샷 스타일 진홍빛 회전 레이저 빔
      Systems.Audio.playLaser();
      world.lasers.push({
        ox: b.x,
        oy: b.y + 10,
        angle: aim - 0.55,
        sweepSpeed: b.enraged ? 0.85 : 0.65,
        length: 440,
        width: 18,
        elapsed: 0,
        chargeTime: 0.78,
        activeTime: 1.35,
        damage: b.atk * 0.9,
        tickTimer: 0
      });
    } else if (pat === "cone_cleave") {
      // 스크린샷 스타일 부채꼴 대검 베기 장판
      world.telegraphs.push({
        type: "cone",
        x: b.x,
        y: b.y + 12,
        angle: aim,
        spread: 0.85,
        radius: 215,
        elapsed: 0,
        duration: b.enraged ? 0.85 : 1.05,
        damage: b.atk * 1.4
      });
    } else if (pat === "spiral_hell") {
      const waves = b.enraged ? 18 : 14;
      for (let i = 0; i < waves; i++) {
        const a = aim + (Math.PI * 2 * i) / waves;
        spawnEnemyBullet(b.x, b.y, a, 185, b.atk * 0.85, "#ff3b6b", 8);
        spawnEnemyBullet(b.x, b.y, a + 0.16, 138, b.atk * 0.85, "#c24dff", 7);
      }
    } else if (pat === "radial_curtain") {
      const count = b.enraged ? 16 : 12;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + b.animTime;
        spawnEnemyBullet(b.x, b.y, a, 165, b.atk * 0.85, "#ff7b3b", 8);
      }
    }
  }

  // ==================== 장판 & 레이저 처리 ====================
  function updateTelegraphs(dt) {
    const alive = [];
    for (const t of world.telegraphs) {
      t.elapsed += dt;
      if (t.elapsed >= t.duration) {
        triggerTelegraphExplosion(t);
      } else {
        alive.push(t);
      }
    }
    world.telegraphs = alive;
  }

  function triggerTelegraphExplosion(t) {
    Systems.Audio.playMeteor();
    addShake(0.16, 6);

    if (t.type === "circle") {
      spawnParticles(t.x, t.y, "#ff6824", 18, 175, 5);
      world.shockwaves.push({ x: t.x, y: t.y, r: 10, maxR: t.radius * 1.15, color: "#ff5524", life: 0.3, maxLife: 0.3 });

      // 폭발 시 4방향 소형 불꽃탄
      for (let i = 0; i < 4; i++) {
        spawnEnemyBullet(t.x, t.y, (Math.PI / 2) * i + 0.4, 145, t.damage * 0.55, "#ff8b38", 6);
      }

      [world.p1, world.p2].forEach((h) => {
        if (h.hp > 0 && Utils.dist(h.x, h.y, t.x, t.y) <= t.radius + h.radius * 0.5) {
          damageHero(h, t.damage);
        }
      });
    } else if (t.type === "cone") {
      spawnParticles(t.x + Math.cos(t.angle) * 90, t.y + Math.sin(t.angle) * 90, "#ff2a4b", 20, 180, 5);
      [world.p1, world.p2].forEach((h) => {
        if (h.hp <= 0) return;
        const d = Utils.dist(t.x, t.y, h.x, h.y);
        if (d <= t.radius + h.radius * 0.5) {
          const a = Utils.angle(t.x, t.y, h.x, h.y);
          let diff = Math.abs(a - t.angle);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff <= t.spread / 2) {
            damageHero(h, t.damage);
          }
        }
      });
    }
  }

  function updateLasers(dt) {
    const alive = [];
    for (const l of world.lasers) {
      l.elapsed += dt;
      if (world.boss) {
        l.ox = world.boss.x;
        l.oy = world.boss.y + 10;
      }
      const total = l.chargeTime + l.activeTime;
      if (l.elapsed >= total) continue;

      if (l.elapsed >= l.chargeTime) {
        l.angle += l.sweepSpeed * dt;
        l.tickTimer -= dt;
        if (l.tickTimer <= 0) {
          l.tickTimer = 0.22;
          const ex = l.ox + Math.cos(l.angle) * l.length;
          const ey = l.oy + Math.sin(l.angle) * l.length;
          [world.p1, world.p2].forEach((h) => {
            if (h.hp > 0 && pointToSegmentDist(h.x, h.y, l.ox, l.oy, ex, ey) < l.width * 0.65 + h.radius * 0.6) {
              damageHero(h, l.damage);
            }
          });
        }
      }
      alive.push(l);
    }
    world.lasers = alive;
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy || 1;
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Utils.clamp(t, 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  // ==================== 투사체 & 충돌 ====================
  function spawnPlayerBullet(x, y, angle, speed, damage, color, style = "slash", pierce = false, radius = 8, homing = false) {
    world.playerBullets.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle,
      speed,
      damage,
      color,
      style,
      pierce,
      radius,
      homing,
      hitIds: new Set(),
      life: 1.5
    });
  }

  function spawnEnemyBullet(x, y, angle, speed, damage, color, radius = 7) {
    world.enemyBullets.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      color,
      radius,
      life: 4.5
    });
  }

  function updateBullets(dt) {
    const { CX, CY, RADIUS } = Config.ARENA;
    const targets = getAllTargets();

    // 아군 투사체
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
          const next = cur + Utils.clamp(diff, -5.5 * dt, 5.5 * dt);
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
          const isMagic = b.style === "magic";
          const owner = isMagic ? world.p2 : world.p1;
          damageEnemy(e, b.damage, owner.critRate, owner.critMult, isMagic ? "#e69dff" : "#ffffff");
          spawnParticles(b.x, b.y, b.color, 4, 90, 3);
          if (!b.pierce) return false;
        }
      }
      return true;
    });

    // 적 투사체
    world.enemyBullets = world.enemyBullets.filter((b) => {
      b.life -= dt;
      if (b.life <= 0) return false;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Utils.dist(b.x, b.y, CX, CY) > RADIUS + 20) return false;

      for (const h of [world.p1, world.p2]) {
        if (h.hp <= 0) continue;
        if (Utils.dist(b.x, b.y, h.x, h.y) <= b.radius + h.radius * 0.65) {
          damageHero(h, b.damage);
          spawnParticles(b.x, b.y, b.color, 5, 80, 3);
          return false;
        }
      }
      return true;
    });
  }

  function damageEnemy(enemy, rawDmg, critRate, critMult, baseColor) {
    const isCrit = Math.random() < critRate;
    const dmg = Math.max(1, Math.round(rawDmg * (isCrit ? critMult : 1) * Utils.rand(0.92, 1.08)));
    enemy.hp -= dmg;
    enemy.hitFlash = 0.09;

    if (isCrit) {
      Systems.Audio.playCrit();
      addFloatText(enemy.x, enemy.y - enemy.radius * 0.6, dmg, "#ffd84d", 20, true);
    } else {
      Systems.Audio.playHit();
      addFloatText(enemy.x, enemy.y - enemy.radius * 0.5, dmg, baseColor, 14, false);
    }

    if (enemy.hp <= 0) {
      onEnemyKilled(enemy);
    }
  }

  function onEnemyKilled(enemy) {
    world.kills += 1;
    spawnParticles(enemy.x, enemy.y, enemy.accent || "#ff4d6a", 18, 175, 5);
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

    // 골드 & 확률적 장비 드롭
    spawnDrop(enemy.x, enemy.y, "gold", enemy.gold || 20);
    if (Math.random() < 0.24) {
      const item = Data.Items.generateItem(world.stage.index, false);
      spawnDrop(enemy.x + Utils.rand(-18, 18), enemy.y + Utils.rand(-18, 18), "item", item);
    }
    Systems.Storage.addExp(18 + world.stage.index * 8);
  }

  function damageHero(hero, rawDmg) {
    if (hero.invulnTimer > 0 || hero.hp <= 0) return;
    const dmg = Math.max(8, Math.round(rawDmg - hero.def * 0.65));
    hero.hp = Math.max(0, hero.hp - dmg);
    hero.invulnTimer = hero.id === "p1" ? 0.55 : 0.7;

    Systems.Audio.playHurt();
    addFloatText(hero.x, hero.y - 20, `-${dmg}`, "#ff5268", 15, true);
    if (hero.id === "p1") addShake(0.16, 6);

    if (hero.id === "p2" && hero.hp <= 0) {
      hero.reviveTimer = 11.0;
      addFloatText(hero.x, hero.y - 24, "리아 회복 대기...", "#ff94b8", 14, true);
    }
  }

  // ==================== 드롭 / 보물상자 ====================
  function spawnDrop(x, y, kind, payload) {
    world.drops.push({
      x,
      y,
      kind, // gold | item | potion
      payload,
      bob: Utils.rand(0, Math.PI * 2)
    });
  }

  function updateDropsAndChest(dt, room) {
    const p1 = world.p1;

    if (world.chest) {
      world.chest.pulse += dt * 3;
      if (Utils.dist(p1.x, p1.y, world.chest.x, world.chest.y) < world.chest.radius + p1.radius + 14) {
        room.chestOpened = true;
        Systems.Audio.playLoot();
        spawnParticles(world.chest.x, world.chest.y, "#ffd95e", 26, 190, 5);

        const goldAmt = 95 + world.stage.index * 55;
        spawnDrop(world.chest.x - 24, world.chest.y + 12, "gold", goldAmt);
        const item = Data.Items.generateItem(world.stage.index, true);
        spawnDrop(world.chest.x + 24, world.chest.y + 12, "item", item);
        if (world.potions < Config.POTION_CHARGES) {
          spawnDrop(world.chest.x, world.chest.y + 26, "potion", 1);
        }
        world.chest = null;
      }
    }

    world.drops = world.drops.filter((d) => {
      d.bob += dt * 4;
      const dist = Utils.dist(p1.x, p1.y, d.x, d.y);
      // 방 클리어 시 또는 근접 시 자동 흡수
      if (dist < 110 || room.cleared) {
        const ang = Utils.angle(d.x, d.y, p1.x, p1.y);
        d.x += Math.cos(ang) * 320 * dt;
        d.y += Math.sin(ang) * 320 * dt;
      }
      if (dist < 24) {
        if (d.kind === "gold") {
          Systems.Storage.addGold(d.payload);
          world.stageGoldEarned += d.payload;
          addFloatText(p1.x, p1.y - 24, `+${d.payload}G`, "#ffd866", 13, true);
        } else if (d.kind === "item") {
          Systems.Audio.playLoot();
          Systems.Storage.addItem(d.payload);
          world.stageLoot.push(d.payload);
          const rc = Config.RARITIES[d.payload.rarity];
          addFloatText(p1.x, p1.y - 28, `[${rc.name}] ${d.payload.name}`, rc.color, 13, true);
          Systems.UI.showBagNotif(true);
        } else if (d.kind === "potion") {
          world.potions = Math.min(Config.POTION_CHARGES, world.potions + 1);
          addFloatText(p1.x, p1.y - 24, "포션 +1", "#ff7287", 14, true);
        }
        return false;
      }
      return true;
    });
  }

  function updateEffects(dt) {
    world.particles.forEach((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
    });
    world.particles = world.particles.filter((p) => p.life > 0);

    world.floatTexts.forEach((f) => {
      f.y += f.vy * dt;
      f.life -= dt;
    });
    world.floatTexts = world.floatTexts.filter((f) => f.life > 0);

    world.shockwaves.forEach((s) => {
      s.life -= dt;
      const t = 1 - s.life / s.maxLife;
      s.r = Utils.lerp(16, s.maxR, t);
    });
    world.shockwaves = world.shockwaves.filter((s) => s.life > 0);
  }

  function getAllTargets() {
    const arr = [...world.enemies];
    if (world.boss) arr.push(world.boss);
    return arr;
  }

  function findNearestEnemy(x, y) {
    const targets = getAllTargets();
    let best = null;
    let bestD = Infinity;
    for (const e of targets) {
      if (e.hp <= 0) continue;
      const d = Utils.dist(x, y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  return {
    createWorld,
    getWorld,
    syncHeroStatsFromStorage,
    setupRoom,
    update,
    useSkillQ,
    useSkillE,
    useUltimate,
    useDash,
    usePotion
  };
})();
