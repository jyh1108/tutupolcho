/**
 * 전투 시뮬레이션 시스템 (1단계: 2D 다크앤다커 PvP 던전 기반)
 * - 현재 로컬 플레이어가 속한 방(roomId)의 독립 상태(room.enemies, room.boss, room.chests, room.drops)를 직접 시뮬레이션
 * - 포탈 채널링 중 이동하거나 피격 시 즉시 취소
 * - 방의 모든 몬스터를 처치해야만 상자 잠금 해제
 * - 기본 몬스터 6종 + 비네임드 엘리트(강화 패턴, 좋은 템 확정 드랍 없음) + 보스 1마리(기본 공격)
 * - 스킬 파밍 드롭 제거 (캐릭터 해금 스킬 데이터 사용)
 */
window.Abyss.Systems.Combat = (function () {
  const { Utils, Config, Data, Systems } = window.Abyss;

  let world = null;

  function createWorld(stageData) {
    const dungeon = Systems.Dungeon.getDungeon();
    const players = Systems.PlayerManager.initForDungeon(dungeon);
    const localPlayer = Systems.PlayerManager.getLocalPlayer();

    world = {
      stage: stageData,
      elapsed: 0,
      shakeTime: 0,
      shakeMag: 0,
      kills: 0,
      stageLoot: [],
      stageGoldEarned: 0,
      bossDefeated: false,

      // 멀티플레이 대비 플레이어 배열 참조 + 현재 로컬 플레이어 편의 참조
      players,
      hero: localPlayer,
      classData: localPlayer.classData,

      // 현재 보고 있는 방의 일시적 이펙트/투사체 (방 이동 시 초기화)
      playerBullets: [],
      enemyBullets: [],
      telegraphs: [],
      particles: [],
      floatTexts: [],
      shockwaves: [],
      lightningArcs: []
    };

    return world;
  }

  function getWorld() {
    return world;
  }

  function getActiveRoom() {
    const p = Systems.PlayerManager.getLocalPlayer();
    return p ? Systems.Dungeon.getRoom(p.roomId) : null;
  }

  function syncHeroStatsFromStorage() {
    Systems.PlayerManager.syncLocalPlayerFromAdapter();
  }

  // 방 진입 시 일시 이펙트만 정리 (몬스터/상자/드롭은 방 객체에 독립 유지!)
  function onEnterRoom(room) {
    if (!world || !room) return;
    room.visited = true;
    world.playerBullets = [];
    world.enemyBullets = [];
    world.telegraphs = [];
    world.particles = [];
    world.shockwaves = [];
    world.lightningArcs = [];

    const coordLabel = `(${room.x + 1}, ${room.y + 1})`;
    const dummiesHere = Systems.PlayerManager.getPlayersInRoom(room.id).filter((p) => p.isDummy);

    if (room.type === "boss") {
      if (room.boss) {
        Systems.UI.showRoomBanner(`⚠ 보스 방 ${coordLabel}`, room.boss.name);
      } else {
        Systems.UI.showRoomBanner(`보스 방 ${coordLabel} (클리어)`, "보스가 이미 처치된 방입니다");
      }
    } else if (room.cleared) {
      const sub = dummiesHere.length > 0
        ? "이 방에 다른 플레이어(더미)가 있습니다"
        : "이미 클리어한 방입니다 (몬스터 리스폰 없음)";
      Systems.UI.showRoomBanner(`방 ${coordLabel} · 클리어`, sub);
    } else if (room.hasElite) {
      Systems.UI.showRoomBanner(`방 ${coordLabel} · 엘리트 출현`, "모든 몬스터를 처치하면 상자가 열립니다");
    } else {
      const sub = dummiesHere.length > 0
        ? "다른 플레이어(더미)가 같은 방에 있습니다!"
        : "몬스터를 모두 잡아야 상자 잠금이 풀립니다";
      Systems.UI.showRoomBanner(`던전 구역 ${coordLabel}`, sub);
    }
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
    if (!world) return;
    world.shakeTime = Math.max(world.shakeTime, time);
    world.shakeMag = Math.max(world.shakeMag, mag);
  }

  function addFloatText(x, y, text, color = "#fff", size = 15, bold = false) {
    if (!world) return;
    world.floatTexts.push({
      x: x + Utils.rand(-10, 10),
      y: y + Utils.rand(-8, 6),
      vy: -46,
      text: String(text),
      color,
      size,
      bold,
      life: 0.78,
      maxLife: 0.78
    });
  }

  function spawnParticles(x, y, color, count = 8, speed = 130, size = 4) {
    if (!world) return;
    for (let i = 0; i < count; i++) {
      const a = Utils.rand(0, Math.PI * 2);
      const sp = Utils.rand(speed * 0.35, speed);
      world.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color,
        size: Utils.rand(size * 0.6, size * 1.3),
        life: Utils.rand(0.22, 0.52),
        maxLife: 0.52
      });
    }
  }

  // ==================== 스킬 슬롯 실행 (해금 스킬 데이터 기반) ====================
  function useSkillSlot(slotKey) {
    const p = Systems.PlayerManager.getLocalPlayer();
    const room = getActiveRoom();
    if (!world || !p || !room || p.cooldowns[slotKey] > 0) return;

    const skillId = p.equippedSkills[slotKey];
    const sk = Data.Skills[skillId];
    const lv = p.unlockedSkills[skillId] || 0;
    if (!sk || lv <= 0) return; // 해금되지 않은 스킬은 사용 불가

    // 스킬 시전 시 포탈 채널링 취소
    Systems.Portal.cancelChanneling(p, "스킬 사용", () => {
      addFloatText(p.x, p.y - 32, "포탈 취소!", "#ff9f5a", 13, true);
    });

    const lvMult = 1 + (lv - 1) * 0.14;
    p.cooldowns[slotKey] = sk.cooldown;

    const target = findNearestTarget(room, p.x, p.y);
    const aim = target ? Utils.angle(p.x, p.y, target.x, target.y) : p.facing;

    if (sk.clearsAllBullets) {
      Systems.Audio.playUltimate();
      addShake(0.4, 9);
      world.enemyBullets.forEach((b) => spawnParticles(b.x, b.y, sk.color, 2, 65, 3));
      world.enemyBullets = [];
    } else {
      Systems.Audio.playSkill();
      addShake(0.15, 5);
    }

    if (skillId === "cross_slash") {
      for (let i = 0; i < 8; i++) {
        spawnPlayerBullet(p.x, p.y, aim + (Math.PI * 2 * i) / 8, 460, p.atk * sk.damageMult * lvMult, sk.color, "slash", true, 14);
      }
      [-0.18, 0, 0.18].forEach((off) => {
        spawnPlayerBullet(p.x, p.y, aim + off, 540, p.atk * sk.damageMult * 0.85 * lvMult, "#fff2a8", "slash", true, 16);
      });
    } else if (skillId === "arcane_barrage") {
      const cnt = sk.count || 7;
      for (let i = 0; i < cnt; i++) {
        const off = (i - (cnt - 1) / 2) * 0.24;
        spawnPlayerBullet(p.x, p.y, aim + off, 380, p.atk * sk.damageMult * lvMult, sk.color, "magic", false, 10, true);
      }
    } else if (skillId === "piercing_volley") {
      for (let i = -3; i <= 3; i++) {
        spawnPlayerBullet(p.x, p.y, aim + i * 0.12, 600, p.atk * sk.damageMult * lvMult, sk.color, "arrow", true, 11);
      }
    } else if (skillId === "flame_vortex") {
      for (let i = 0; i < 12; i++) {
        spawnPlayerBullet(p.x, p.y, aim + (Math.PI * 2 * i) / 12, 390, p.atk * sk.damageMult * lvMult, sk.color, "magic", true, 12);
      }
      world.shockwaves.push({ x: p.x, y: p.y, r: 16, maxR: 130, color: sk.color, life: 0.35, maxLife: 0.35 });
    } else if (skillId === "chain_lightning") {
      const targets = getRoomTargets(room)
        .map((e) => ({ e, d: Utils.dist(p.x, p.y, e.x, e.y) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, sk.maxTargets || 5);
      let prevX = p.x, prevY = p.y;
      targets.forEach(({ e }) => {
        world.lightningArcs.push({ x1: prevX, y1: prevY, x2: e.x, y2: e.y, life: 0.28, maxLife: 0.28 });
        damageEnemy(room, e, p.atk * sk.damageMult * lvMult, p.critRate + 0.15, p.critMult, sk.color);
        spawnParticles(e.x, e.y, sk.color, 10, 140, 4);
        prevX = e.x; prevY = e.y;
      });
    } else if (skillId === "whirlwind_guard" || skillId === "abyss_pulse" || skillId === "gale_step" || skillId === "abyss_shield") {
      const rad = sk.radius || 165;
      world.shockwaves.push({ x: p.x, y: p.y, r: 18, maxR: rad, color: sk.color, life: 0.38, maxLife: 0.38 });
      if (sk.clearsBullets) {
        world.enemyBullets = world.enemyBullets.filter((b) => {
          if (Utils.dist(p.x, p.y, b.x, b.y) <= rad) {
            spawnParticles(b.x, b.y, sk.color, 3, 70, 3);
            return false;
          }
          return true;
        });
      }
      if (sk.shieldRatio) {
        p.shield = Math.min(Math.round(p.maxHp * 0.6), p.shield + Math.round(p.maxHp * sk.shieldRatio * lvMult));
        addFloatText(p.x, p.y - 26, "보호막!", "#6be6ff", 16, true);
      }
      getRoomTargets(room).forEach((e) => {
        if (Utils.dist(p.x, p.y, e.x, e.y) <= rad + e.radius) {
          damageEnemy(room, e, p.atk * sk.damageMult * lvMult, p.critRate, p.critMult, sk.color);
          if (!room.boss || e.id !== room.boss.id) {
            const ka = Utils.angle(p.x, p.y, e.x, e.y);
            e.x += Math.cos(ka) * 38;
            e.y += Math.sin(ka) * 38;
            clampToArena(e);
          }
        }
      });
    } else if (skillId === "holy_judgment" || skillId === "astral_nova" || skillId === "spirit_tempest") {
      const { CX, CY } = Config.ARENA;
      world.shockwaves.push({ x: CX, y: CY, r: 22, maxR: 280, color: sk.color, life: 0.55, maxLife: 0.55 });
      if (skillId === "spirit_tempest") {
        for (let i = 0; i < 16; i++) {
          spawnPlayerBullet(p.x, p.y, (Math.PI * 2 * i) / 16, 560, p.atk * 2.2 * lvMult, sk.color, "arrow", true, 12);
        }
      }
      getRoomTargets(room).forEach((e) => {
        damageEnemy(room, e, p.atk * sk.damageMult * lvMult, p.critRate + 0.2, p.critMult, sk.color);
        spawnParticles(e.x, e.y, sk.color, 16, 185, 5);
      });
      if (sk.healRatio) healPlayer(p, p.maxHp * sk.healRatio);
      addFloatText(p.x, p.y - 30, sk.name + "!", sk.color, 18, true);
    }
  }

  function useDash() {
    const p = Systems.PlayerManager.getLocalPlayer();
    if (!world || !p || p.cooldowns.dash > 0) return;

    Systems.Portal.cancelChanneling(p, "대시", () => {
      addFloatText(p.x, p.y - 32, "포탈 취소!", "#ff9f5a", 13, true);
    });

    const dCfg = Config.DASH;
    p.cooldowns.dash = dCfg.cooldown;
    Systems.Audio.playDash();

    const mv = Systems.Input.getMoveVector();
    const dx = mv.active ? mv.x : Math.cos(p.facing);
    const dy = mv.active ? mv.y : Math.sin(p.facing);
    const len = Math.hypot(dx, dy) || 1;
    p.dashVx = (dx / len) * p.speed * dCfg.speedMult;
    p.dashVy = (dy / len) * p.speed * dCfg.speedMult;
    p.dashTimer = dCfg.duration;
    p.invulnTimer = Math.max(p.invulnTimer, dCfg.invulnDuration);
    spawnParticles(p.x, p.y, p.classData.ringColor, 12, 130, 4);
  }

  function usePotion() {
    const p = Systems.PlayerManager.getLocalPlayer();
    if (!world || !p || p.potions <= 0 || p.cooldowns.potion > 0) return;
    if (p.hp >= p.maxHp) return;
    p.potions -= 1;
    p.cooldowns.potion = Config.POTION_COOLDOWN;
    Systems.Audio.playHeal();
    healPlayer(p, p.maxHp * Config.POTION_HEAL_RATIO);
  }

  function healPlayer(p, amount) {
    const val = Math.round(amount);
    p.hp = Math.min(p.maxHp, p.hp + val);
    addFloatText(p.x, p.y - 24, `+${val}`, "#69ff7a", 15, true);
    spawnParticles(p.x, p.y, "#69ff7a", 8, 90, 3);
  }

  // ==================== 메인 프레임 업데이트 ====================
  function update(dt) {
    if (!world) return null;
    const p = Systems.PlayerManager.getLocalPlayer();
    const room = getActiveRoom();
    if (!p || !room) return null;

    world.elapsed += dt;
    if (world.shakeTime > 0) world.shakeTime -= dt;

    Object.keys(p.cooldowns).forEach((k) => {
      if (p.cooldowns[k] > 0) p.cooldowns[k] = Math.max(0, p.cooldowns[k] - dt);
    });

    const mv = Systems.Input.getMoveVector();
    updateLocalPlayer(p, room, dt, mv);
    Systems.PlayerManager.updateDummies(dt, clampToArena);

    // 포탈 채널링 업데이트 (portalSpeed 반영, 이동/피격 시 취소)
    const teleported = Systems.Portal.updatePlayerPortal(p, room, dt, mv.active, {
      onStart: (portal, dur) => {
        addFloatText(p.x, p.y - 34, `포탈 채널링 (${dur.toFixed(1)}s)`, "#7deeff", 13, true);
      },
      onCancel: (reason) => {
        addFloatText(p.x, p.y - 34, `채널링 취소 (${reason})`, "#ff7a6b", 13, true);
      }
    });

    if (teleported) {
      Systems.Audio.playPortal();
      const nextRoom = Systems.Dungeon.getRoom(teleported.toRoomId);
      onEnterRoom(nextRoom);
      return "ROOM_CHANGED";
    }

    updateRoomMonsters(room, p, dt);
    if (room.boss) updateRoomBoss(room, p, dt);
    updateTelegraphs(room, p, dt);
    updateBullets(room, p, dt);
    updateRoomChestsAndDrops(room, p, dt);
    updateEffects(dt);

    // 방 몬스터 전멸 시 상자 잠금 자동 해제
    const newlyCleared = Systems.Room.updateChestLocks(room);
    if (newlyCleared) {
      if (room.type === "boss") {
        world.bossDefeated = true;
        Systems.Audio.playVictory();
        Systems.CharacterAdapter.onDungeonBossDefeated(world.stage.index);
        Systems.CharacterAdapter.grantGold(world.stage.clearGold);
        world.stageGoldEarned += world.stage.clearGold;
        Systems.CharacterAdapter.grantExp(140 + world.stage.index * 70);
        Systems.UI.showRoomBanner("보스 처치!", "보스방 상자 잠금이 해제되었습니다!");
      } else if (room.chests.length > 0) {
        Systems.Audio.playPortal();
        Systems.UI.showRoomBanner("방 클리어!", "상자 잠금이 해제되었습니다");
      } else {
        Systems.UI.showRoomBanner("방 클리어!", "포탈에서 멈춰 채널링하면 옆 방으로 이동합니다");
      }
    }

    if (p.hp <= 0) return "GAME_OVER";
    return null;
  }

  // ==================== 로컬 플레이어 이동 & 기본 공격 ====================
  function updateLocalPlayer(p, room, dt, mv) {
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    p.afterimages.forEach((a) => (a.life -= dt));
    p.afterimages = p.afterimages.filter((a) => a.life > 0);

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.x += p.dashVx * dt;
      p.y += p.dashVy * dt;
      p.afterimages.push({ x: p.x, y: p.y, life: 0.22 });
    } else if (mv.active) {
      p.x += mv.x * p.speed * dt;
      p.y += mv.y * p.speed * dt;
      p.facing = Math.atan2(mv.y, mv.x);
      if (Math.abs(mv.x) > 0.1) p.facingFlip = mv.x < 0;
    }
    clampToArena(p);

    // 포탈 채널링 중에는 기본 공격 중단 (채널링 집중)
    if (p.channeling && p.channeling.active) return;

    p.fireTimer -= dt;
    const target = findNearestTarget(room, p.x, p.y);
    if (target && p.fireTimer <= 0) {
      p.fireTimer = p.fireInterval;
      const ang = Utils.angle(p.x, p.y, target.x, target.y);
      p.facing = ang;
      if (Math.cos(ang) < -0.15) p.facingFlip = true;
      else if (Math.cos(ang) > 0.15) p.facingFlip = false;

      const cls = p.classData;
      if (cls.id === "swordsman") {
        Systems.Audio.playSlash();
        [-0.14, 0, 0.14].forEach((off, idx) => {
          spawnPlayerBullet(p.x, p.y, ang + off, 510, p.atk * (idx === 1 ? 0.65 : 0.42), cls.bulletColor, "slash", false, 10);
        });
      } else if (cls.id === "mage") {
        Systems.Audio.playMagic();
        [-0.22, 0, 0.22].forEach((off) => {
          spawnPlayerBullet(p.x, p.y, ang + off, 390, p.atk * 0.5, cls.bulletColor, "magic", false, 9, true);
        });
      } else if (cls.id === "ranger") {
        Systems.Audio.playArrow();
        [-0.06, 0.06].forEach((off) => {
          spawnPlayerBullet(p.x, p.y, ang + off, 610, p.atk * 0.55, cls.bulletColor, "arrow", true, 8);
        });
      }
    }
  }

  // ==================== 다크 판타지 기본 몬스터 6종 + 비네임드 엘리트 AI ====================
  function updateRoomMonsters(room, p, dt) {
    for (const e of room.enemies) {
      if (e.hitFlash > 0) e.hitFlash -= dt;
      e.animPhase += dt * (e.behavior === "swooper" ? 8.5 : 4.2);

      const d = Utils.dist(e.x, e.y, p.x, p.y);
      const ang = Utils.angle(e.x, e.y, p.x, p.y);

      // 행동 패턴별 이동
      if (e.behavior === "ranged_kiter") {
        if (d > e.preferredDist + 24) {
          e.x += Math.cos(ang) * e.speed * dt;
          e.y += Math.sin(ang) * e.speed * dt;
        } else if (d < e.preferredDist - 28) {
          e.x -= Math.cos(ang) * e.speed * 0.85 * dt;
          e.y -= Math.sin(ang) * e.speed * 0.85 * dt;
        } else {
          e.x += Math.cos(ang + Math.PI / 2 * e.strafeDir) * e.speed * 0.55 * dt;
          e.y += Math.sin(ang + Math.PI / 2 * e.strafeDir) * e.speed * 0.55 * dt;
        }
      } else if (e.behavior === "swooper") {
        const wobble = Math.sin(e.animPhase) * 0.85;
        e.x += Math.cos(ang + wobble) * e.speed * dt;
        e.y += Math.sin(ang + wobble) * e.speed * dt;
      } else if (e.behavior === "skirmisher") {
        const side = Math.sin(e.animPhase * 0.7) * 0.55;
        if (d > e.preferredDist) {
          e.x += Math.cos(ang + side) * e.speed * dt;
          e.y += Math.sin(ang + side) * e.speed * dt;
        } else {
          e.x += Math.cos(ang + Math.PI / 2 * e.strafeDir) * e.speed * 0.85 * dt;
          e.y += Math.sin(ang + Math.PI / 2 * e.strafeDir) * e.speed * 0.85 * dt;
        }
      } else {
        // melee_cleave (해골 전사), tank_shambler (좀비), curse_caster (미라)
        if (d > e.preferredDist) {
          e.x += Math.cos(ang) * e.speed * dt;
          e.y += Math.sin(ang) * e.speed * dt;
        }
      }
      clampToArena(e);

      // 접촉 피격
      if (d < e.radius + p.radius - 2) {
        damagePlayer(p, e.contactDmg, e.x, e.y);
      }

      // 공격 패턴 (엘리트는 강화 패턴 사용)
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireCd * Utils.rand(0.88, 1.18);
        executeMonsterAttack(e, ang, d);
      }
    }
  }

  function executeMonsterAttack(e, aim, distToPlayer) {
    if (e.isElite) {
      // 엘리트 강화 패턴 (체력 + 패턴 강화, 확정 레어 드랍 없음)
      if (e.behavior === "ranged_kiter") {
        [-0.24, -0.08, 0.08, 0.24].forEach((off) => {
          spawnEnemyBullet(e.x, e.y, aim + off, e.bulletSpeed * 1.12, e.atk, e.bulletColor, 7);
        });
      } else if (e.behavior === "melee_cleave" || e.behavior === "tank_shambler") {
        world.telegraphs.push({
          type: "cone", x: e.x, y: e.y, angle: aim, spread: 0.95, radius: 135,
          elapsed: 0, duration: 0.78, damage: e.atk * 1.25
        });
        for (let i = 0; i < 6; i++) {
          spawnEnemyBullet(e.x, e.y, aim + (Math.PI * 2 * i) / 6, e.bulletSpeed * 0.9, e.atk * 0.85, e.bulletColor, 7);
        }
      } else {
        [-0.28, 0, 0.28].forEach((off) => {
          spawnEnemyBullet(e.x, e.y, aim + off, e.bulletSpeed * 1.05, e.atk, e.bulletColor, 8);
        });
        world.telegraphs.push({
          type: "circle", x: e.x + Math.cos(aim) * 70, y: e.y + Math.sin(aim) * 70, radius: 36,
          elapsed: 0, duration: 0.85, damage: e.atk * 1.1
        });
      }
      return;
    }

    // 일반 몬스터 기본 공격
    if (e.behavior === "ranged_kiter") {
      spawnEnemyBullet(e.x, e.y, aim, e.bulletSpeed, e.atk, e.bulletColor, 6);
    } else if (e.behavior === "melee_cleave") {
      if (distToPlayer < 120) {
        world.telegraphs.push({
          type: "cone", x: e.x, y: e.y, angle: aim, spread: 0.75, radius: 96,
          elapsed: 0, duration: 0.72, damage: e.atk
        });
      } else {
        spawnEnemyBullet(e.x, e.y, aim, e.bulletSpeed, e.atk * 0.85, e.bulletColor, 6);
      }
    } else if (e.behavior === "curse_caster") {
      [-0.18, 0.18].forEach((off) => {
        spawnEnemyBullet(e.x, e.y, aim + off, e.bulletSpeed, e.atk, e.bulletColor, 7);
      });
    } else {
      spawnEnemyBullet(e.x, e.y, aim, e.bulletSpeed, e.atk, e.bulletColor, 6);
    }
  }

  // ==================== 보스 AI (1단계: 자리 배치 & 기본 공격) ====================
  function updateRoomBoss(room, p, dt) {
    const b = room.boss;
    b.animTime += dt;
    if (b.hitFlash > 0) b.hitFlash -= dt;

    const { CX, CY } = Config.ARENA;
    const d = Utils.dist(b.x, b.y, p.x, p.y);
    const aim = Utils.angle(b.x, b.y, p.x, p.y);

    if (b.archetype === "minotaur") {
      // 미노타우로스: 플레이어 쪽으로 묵직하게 추격
      if (d > 68) {
        b.x += Math.cos(aim) * b.speed * dt;
        b.y += Math.sin(aim) * b.speed * dt;
        clampToArena(b);
      }
    } else {
      // 리치: 아레나 중앙 상단에서 완만하게 부유
      const gx = CX + Math.sin(b.animTime * 0.65) * 58;
      const gy = CY - 55 + Math.cos(b.animTime * 0.5) * 32;
      b.x += (gx - b.x) * dt * 1.2;
      b.y += (gy - b.y) * dt * 1.2;
    }

    if (d < b.radius + p.radius - 4) {
      damagePlayer(p, b.contactDmg, b.x, b.y);
    }

    // 1단계 기본 공격 (세부 보스 패턴은 다음 단계에서 확장)
    b.attackTimer -= dt;
    if (b.attackTimer <= 0) {
      b.attackTimer = b.attackCd;
      if (b.archetype === "minotaur") {
        world.telegraphs.push({
          type: "cone", x: b.x, y: b.y, angle: aim, spread: 0.9, radius: 175,
          elapsed: 0, duration: 0.95, damage: b.atk * 1.2
        });
        [-0.25, 0, 0.25].forEach((off) => {
          spawnEnemyBullet(b.x, b.y, aim + off, 195, b.atk * 0.85, b.bulletColor, 8);
        });
      } else {
        // 리치 기본 공격: 영혼탄 5갈래
        [-0.36, -0.18, 0, 0.18, 0.36].forEach((off) => {
          spawnEnemyBullet(b.x, b.y, aim + off, 180, b.atk * 0.9, b.bulletColor, 8);
        });
      }
    }
  }

  // ==================== 장판 / 투사체 / 피격 처리 ====================
  function updateTelegraphs(room, p, dt) {
    const alive = [];
    for (const t of world.telegraphs) {
      t.elapsed += dt;
      if (t.elapsed >= t.duration) {
        Systems.Audio.playMeteor();
        addShake(0.12, 4);
        if (t.type === "circle") {
          spawnParticles(t.x, t.y, "#ff6842", 12, 140, 4);
          if (Utils.dist(p.x, p.y, t.x, t.y) <= t.radius + p.radius * 0.5) {
            damagePlayer(p, t.damage, t.x, t.y);
          }
        } else if (t.type === "cone") {
          spawnParticles(t.x + Math.cos(t.angle) * 60, t.y + Math.sin(t.angle) * 60, "#ff4a5e", 12, 145, 4);
          const d = Utils.dist(t.x, t.y, p.x, p.y);
          if (d <= t.radius + p.radius * 0.5) {
            const a = Utils.angle(t.x, t.y, p.x, p.y);
            let diff = Math.abs(a - t.angle);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            if (diff <= t.spread / 2) damagePlayer(p, t.damage, t.x, t.y);
          }
        }
      } else {
        alive.push(t);
      }
    }
    world.telegraphs = alive;
  }

  function spawnPlayerBullet(x, y, angle, speed, damage, color, style = "slash", pierce = false, radius = 8, homing = false) {
    world.playerBullets.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      angle, speed, damage, color, style, pierce, radius, homing, hitIds: new Set(), life: 1.5
    });
  }

  function spawnEnemyBullet(x, y, angle, speed, damage, color, radius = 7) {
    world.enemyBullets.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      damage, color, radius, life: 4.2
    });
  }

  function updateBullets(room, p, dt) {
    const { CX, CY, RADIUS } = Config.ARENA;
    const targets = getRoomTargets(room);

    world.playerBullets = world.playerBullets.filter((b) => {
      b.life -= dt;
      if (b.life <= 0) return false;

      if (b.homing && targets.length > 0) {
        const nearest = findNearestTarget(room, b.x, b.y);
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
          damageEnemy(room, e, b.damage, p.critRate, p.critMult, "#ffffff");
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

      if (Utils.dist(b.x, b.y, p.x, p.y) <= b.radius + p.radius * 0.65) {
        damagePlayer(p, b.damage, b.x, b.y);
        spawnParticles(b.x, b.y, b.color, 5, 80, 3);
        return false;
      }
      return true;
    });
  }

  function damageEnemy(room, enemy, rawDmg, critRate, critMult, baseColor) {
    const isCrit = Math.random() < critRate;
    const dmg = Math.max(1, Math.round(rawDmg * (isCrit ? critMult : 1) * Utils.rand(0.92, 1.08)));
    enemy.hp -= dmg;
    enemy.hitFlash = 0.1;

    if (isCrit) {
      Systems.Audio.playCrit();
      addFloatText(enemy.x, enemy.y - enemy.radius * 0.7, dmg, "#ffd84d", 19, true);
    } else {
      Systems.Audio.playHit();
      addFloatText(enemy.x, enemy.y - enemy.radius * 0.6, dmg, baseColor, 14, false);
    }

    if (enemy.hp <= 0) onEnemyKilled(room, enemy);
  }

  function onEnemyKilled(room, enemy) {
    world.kills += 1;
    spawnParticles(enemy.x, enemy.y, enemy.bulletColor || "#ff4d6a", 16, 165, 5);
    addShake(0.12, 4);

    if (room.boss && enemy.id === room.boss.id) {
      room.boss = null;
      world.enemyBullets = [];
      world.telegraphs = [];
      addShake(0.45, 10);
      return;
    }

    room.enemies = room.enemies.filter((e) => e.id !== enemy.id);
    spawnRoomDrop(room, enemy.x, enemy.y, "gold", enemy.gold || 20);

    // 엘리트라도 좋은 템 확정 드랍 없음 (일반 몬스터와 동일한 표준 드롭 확률 사용)
    if (Math.random() < 0.22) {
      const item = Data.Items.generateItem(world.stage.index, false);
      spawnRoomDrop(room, enemy.x + Utils.rand(-16, 16), enemy.y + Utils.rand(-16, 16), "item", item);
    }

    Systems.CharacterAdapter.grantExp(20 + world.stage.index * 8);
  }

  function damagePlayer(p, rawDmg, srcX = null, srcY = null) {
    if (p.invulnTimer > 0 || p.hp <= 0) return;

    // 피격 시 포탈 채널링 즉시 취소!
    Systems.Portal.cancelChanneling(p, "피격", () => {
      addFloatText(p.x, p.y - 36, "포탈 취소! (피격)", "#ff5268", 13, true);
    });

    let dmg = Math.max(8, Math.round(rawDmg - p.def * 0.65));
    p.invulnTimer = 0.58;

    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, dmg);
      p.shield -= absorbed;
      dmg -= absorbed;
      if (absorbed > 0) addFloatText(p.x, p.y - 26, `방어 -${absorbed}`, "#6be6ff", 13, true);
    }

    if (dmg > 0) {
      p.hp = Math.max(0, p.hp - dmg);
      Systems.Audio.playHurt();
      addFloatText(p.x, p.y - 20, `-${dmg}`, "#ff5268", 15, true);
      addShake(0.15, 5);
    }

    if (srcX !== null && srcY !== null) {
      const ka = Utils.angle(srcX, srcY, p.x, p.y);
      p.x += Math.cos(ka) * 16;
      p.y += Math.sin(ka) * 16;
      clampToArena(p);
    }
  }

  // ==================== 방 상자(잠금/해제) & 드롭 ====================
  function spawnRoomDrop(room, x, y, kind, payload) {
    room.drops.push({ x, y, kind, payload, bob: Utils.rand(0, Math.PI * 2) });
  }

  function updateRoomChestsAndDrops(room, p, dt) {
    room.chests.forEach((ch) => {
      if (ch.opened) return;
      ch.pulse += dt * 3;
      const dist = Utils.dist(p.x, p.y, ch.x, ch.y);
      if (dist < ch.radius + p.radius + 10) {
        if (ch.locked) {
          // 잠긴 상자는 열리지 않음
          return;
        }
        ch.opened = true;
        Systems.Audio.playLoot();
        spawnParticles(ch.x, ch.y, "#ffd95e", 24, 185, 5);

        const isBossChest = ch.tier === "boss";
        const goldAmt = (isBossChest ? 160 : 75) + world.stage.index * 45;
        spawnRoomDrop(room, ch.x - 22, ch.y + 12, "gold", goldAmt);
        const item = Data.Items.generateItem(world.stage.index, isBossChest);
        spawnRoomDrop(room, ch.x + 22, ch.y + 12, "item", item);
        if (p.potions < Config.POTION_CHARGES && Math.random() < 0.55) {
          spawnRoomDrop(room, ch.x, ch.y + 24, "potion", 1);
        }
      }
    });

    room.drops = room.drops.filter((d) => {
      d.bob += dt * 4;
      const dist = Utils.dist(p.x, p.y, d.x, d.y);
      if (dist < 105) {
        const ang = Utils.angle(d.x, d.y, p.x, p.y);
        d.x += Math.cos(ang) * 310 * dt;
        d.y += Math.sin(ang) * 310 * dt;
      }
      if (dist < 26) {
        if (d.kind === "gold") {
          Systems.CharacterAdapter.grantGold(d.payload);
          world.stageGoldEarned += d.payload;
          addFloatText(p.x, p.y - 24, `+${d.payload}G`, "#ffd866", 13, true);
        } else if (d.kind === "item") {
          Systems.Audio.playLoot();
          Systems.CharacterAdapter.grantLoot(d.payload);
          world.stageLoot.push(d.payload);
          const rc = Config.RARITIES[d.payload.rarity];
          addFloatText(p.x, p.y - 28, `[${rc.name}] ${d.payload.name}`, rc.color, 13, true);
          Systems.UI.showBagNotif(true);
        } else if (d.kind === "potion") {
          p.potions = Math.min(Config.POTION_CHARGES, p.potions + 1);
          addFloatText(p.x, p.y - 24, "포션 +1", "#ff7287", 14, true);
        }
        return false;
      }
      return true;
    });
  }

  function updateEffects(dt) {
    world.particles.forEach((pt) => {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.94; pt.vy *= 0.94; pt.life -= dt;
    });
    world.particles = world.particles.filter((pt) => pt.life > 0);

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

  function getRoomTargets(room) {
    if (!room) return [];
    const arr = [...room.enemies];
    if (room.boss) arr.push(room.boss);
    return arr;
  }

  function findNearestTarget(room, x, y) {
    let best = null, bestD = Infinity;
    for (const e of getRoomTargets(room)) {
      if (e.hp <= 0) continue;
      const d = Utils.dist(x, y, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function recenterWorld(dx, dy) {
    if (!world || (dx === 0 && dy === 0)) return;
    Systems.Dungeon.offsetAllRooms(dx, dy);
    Systems.PlayerManager.offsetAllPlayers(dx, dy);
    [world.playerBullets, world.enemyBullets, world.telegraphs, world.particles, world.floatTexts, world.shockwaves]
      .forEach((arr) => arr.forEach((o) => { o.x += dx; o.y += dy; }));
    world.lightningArcs.forEach((a) => { a.x1 += dx; a.y1 += dy; a.x2 += dx; a.y2 += dy; });
  }

  return {
    createWorld,
    getWorld,
    getActiveRoom,
    syncHeroStatsFromStorage,
    recenterWorld,
    onEnterRoom,
    update,
    useSkillSlot,
    useDash,
    usePotion
  };
})();
