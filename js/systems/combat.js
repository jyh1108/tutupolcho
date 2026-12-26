/**
 * 전투 시뮬레이션 시스템 (v3.1)
 * - 플레이어 자동공격 제거 → 100% 수동 공격 (모바일 공격 버튼 / PC 좌클릭 / J·F)
 * - 포탈 채널링 중 이동/피격/공격 시 취소되지 않음
 * - 넓은 던전 챔버(RADIUS 520) 기준 탄막 사거리 및 강화된 몬스터·엘리트·보스 패턴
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
      startGoldSnapshot: (Systems.CharacterAdapter.getCharacterProfile().gold || 0),
      bossDefeated: false,
      activeChest: null,
      nearbyChest: null,
      lootChannel: null,
      chestStatusMsg: "",
      chestStatusType: "info",
      chestStatusTimer: 0,
      fullBagToastCd: 0,

      players,
      hero: localPlayer,
      classData: localPlayer.classData,

      playerBullets: [],
      enemyBullets: [],
      telegraphs: [],
      particles: [],
      floatTexts: [],
      shockwaves: [],
      lightningArcs: [],
      slashArcs: [],

      intro: {
        active: true,
        phase: "hold", // "hold" (dark stillness) -> "countdown" (3-2-1) -> "opening" -> "done"
        holdTimer: 1.15,
        holdDuration: 1.15,
        timer: 3.05,
        lastCount: 4,
        beatElapsed: 0,
        gateOpenProgress: 0,
        roomId: localPlayer ? localPlayer.roomId : null,
        cageX: localPlayer ? localPlayer.x : Config.ARENA.CX,
        cageY: localPlayer ? localPlayer.y : Config.ARENA.CY + 80,
        cageHalfW: 56,
        cageHalfH: 48
      }
    };

    return world;
  }

  function getWorld() { return world; }

  function getActiveRoom() {
    const p = Systems.PlayerManager.getLocalPlayer();
    return p ? Systems.Dungeon.getRoom(p.roomId) : null;
  }

  function syncHeroStatsFromStorage() {
    Systems.PlayerManager.syncLocalPlayerFromAdapter();
  }

  function onEnterRoom(room) {
    if (!world || !room) return;
    room.visited = true;
    world.playerBullets = [];
    world.enemyBullets = [];
    world.telegraphs = [];
    world.particles = [];
    world.shockwaves = [];
    world.lightningArcs = [];
    world.slashArcs = [];
    world.activeChest = null;
    world.nearbyChest = null;
    world.lootChannel = null;
    world.chestStatusMsg = "";
    world.chestStatusTimer = 0;

    const p = Systems.PlayerManager.getLocalPlayer();
    if (p && Systems.Renderer && Systems.Renderer.snapCamera) {
      Systems.Renderer.snapCamera(p.x, p.y);
    }

    if (world.intro && world.intro.active && world.intro.roomId === room.id) {
      return;
    }

    const coordLabel = `(${room.x + 1}, ${room.y + 1})`;
    const dummiesHere = Systems.PlayerManager.getPlayersInRoom(room.id).filter((pl) => pl.isDummy);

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
      Systems.UI.showRoomBanner(`방 ${coordLabel} · 엘리트 출현`, "강력한 엘리트를 포함해 모두 처치해야 상자가 열립니다");
    } else {
      const sub = dummiesHere.length > 0
        ? "다른 플레이어(더미)가 같은 방에 있습니다!"
        : "모든 몬스터를 처치해야 상자 잠금이 풀립니다";
      Systems.UI.showRoomBanner(`던전 구역 ${coordLabel}`, sub);
    }
  }

  function clampToArena(ent) {
    const { CX, CY, HALF_W, HALF_H, RADIUS } = Config.ARENA;
    const r = ent.radius || 16;
    const limX = (HALF_W || RADIUS) - r;
    const limY = (HALF_H || RADIUS) - r;
    ent.x = Utils.clamp(ent.x, CX - limX, CX + limX);
    ent.y = Utils.clamp(ent.y, CY - limY, CY + limY);
  }

  function addShake(time, mag) {
    if (!world) return;
    world.shakeTime = Math.max(world.shakeTime, time);
    world.shakeMag = Math.max(world.shakeMag, mag);
  }

  const MAX_FLOAT_TEXTS = 24;
  const MAX_PARTICLES = 70;

  function addFloatText(x, y, text, color = "#fff", size = 15, bold = false) {
    if (!world) return;
    if (world.floatTexts.length >= MAX_FLOAT_TEXTS) {
      world.floatTexts.shift();
    }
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
    const room = MAX_PARTICLES - world.particles.length;
    if (room <= 0) return;
    const n = Math.min(count, room);
    for (let i = 0; i < n; i++) {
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

  function getManualAimAngle(p) {
    const stickAim = Systems.Input.getAimStickAngle ? Systems.Input.getAimStickAngle() : null;
    if (stickAim !== null) {
      p.facing = stickAim;
      if (Math.cos(stickAim) < -0.15) p.facingFlip = true;
      else if (Math.cos(stickAim) > 0.15) p.facingFlip = false;
      return stickAim;
    }
    const mouseWorld = Systems.Input.getAimPointerWorld();
    if (mouseWorld) {
      const ang = Utils.angle(p.x, p.y, mouseWorld.x, mouseWorld.y);
      p.facing = ang;
      if (Math.cos(ang) < -0.15) p.facingFlip = true;
      else if (Math.cos(ang) > 0.15) p.facingFlip = false;
      return ang;
    }
    return p.facing;
  }

  // ==================== 전사 근접 대검 휘두르기 (부채꼴 베기 + 콤보 모션) ====================
  function performMeleeSwordSwing(p, ang) {
    const room = getActiveRoom();
    const cls = p.classData;
    const range = p.meleeRange || 118;
    const arcSpan = p.meleeArc || 2.26; // 약 130도 넓은 전방 부채꼴

    if (!p.attackAnim) {
      p.attackAnim = { active: false, timer: 0, duration: 0.24, angle: ang, dir: 1 };
    }
    p.attackAnim.dir = p.attackAnim.dir === 1 ? -1 : 1;
    p.attackAnim.duration = 0.24;
    p.attackAnim.timer = 0.24;
    p.attackAnim.angle = ang;
    p.attackAnim.active = true;

    Systems.Audio.playSlash();

    world.slashArcs.push({
      x: p.x,
      y: p.y,
      angle: ang,
      dir: p.attackAnim.dir,
      range,
      arcSpan,
      life: 0.22,
      maxLife: 0.22,
      color: cls.bulletColor || "#ffd972"
    });

    // 검 끝단 미세 스파크 연출
    const tipX = p.x + Math.cos(ang) * (range * 0.72);
    const tipY = p.y + Math.sin(ang) * (range * 0.72);
    spawnParticles(tipX, tipY, "#ffe08a", 4, 85, 2.8);

    if (!room) return;
    const targets = getRoomTargets(room);
    let hitCount = 0;

    targets.forEach((e) => {
      if (e.hp <= 0) return;
      const d = Utils.dist(p.x, p.y, e.x, e.y);
      if (d > range + e.radius) return;

      let diff = Utils.angle(p.x, p.y, e.x, e.y) - ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      const closeContact = d <= p.radius + e.radius + 20;
      if (closeContact || Math.abs(diff) <= arcSpan * 0.54) {
        hitCount++;
        damageEnemy(room, e, p.atk * 1.18, p.critRate, p.critMult, "#ffe699");
        spawnParticles(e.x, e.y, "#ffcf66", 7, 130, 3.6);

        // 일반 적에게 묵직한 근접 넉백 적용
        if (!e.archetype) {
          const pushAng = d > 1 ? Utils.angle(p.x, p.y, e.x, e.y) : ang;
          e.x += Math.cos(pushAng) * 20;
          e.y += Math.sin(pushAng) * 20;
          clampToArena(e);
        }
      }
    });

    if (hitCount > 0) {
      addShake(0.08, 3.0);
    }
  }

  // ==================== 수동 기본 공격 발사 ====================
  function fireManualBasicAttack(p) {
    const ang = getManualAimAngle(p);
    const cls = p.classData;

    if (cls.id === "swordsman") {
      performMeleeSwordSwing(p, ang);
    } else if (cls.id === "mage") {
      Systems.Audio.playMagic();
      [-0.22, 0, 0.22].forEach((off) => {
        spawnPlayerBullet(p.x, p.y, ang + off, 420, p.atk * 0.5, cls.bulletColor, "magic", false, 9, true);
      });
    } else if (cls.id === "ranger") {
      Systems.Audio.playArrow();
      [-0.06, 0.06].forEach((off) => {
        spawnPlayerBullet(p.x, p.y, ang + off, 640, p.atk * 0.55, cls.bulletColor, "arrow", true, 8);
      });
    }
  }

  // ==================== 스킬 슬롯 실행 (해금 스킬 데이터 기반) ====================
  function useSkillSlot(slotKey) {
    const p = Systems.PlayerManager.getLocalPlayer();
    const room = getActiveRoom();
    if (!world || !p || !room || p.cooldowns[slotKey] > 0 || (world.intro && world.intro.active)) return;

    const skillId = p.equippedSkills[slotKey];
    const sk = Data.Skills[skillId];
    const lv = p.unlockedSkills[skillId] || 0;
    if (!sk || lv <= 0) return;

    const lvMult = 1 + (lv - 1) * 0.14;
    p.cooldowns[slotKey] = sk.cooldown;

    const aim = getManualAimAngle(p);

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
        spawnPlayerBullet(p.x, p.y, aim + (Math.PI * 2 * i) / 8, 490, p.atk * sk.damageMult * lvMult, sk.color, "slash", true, 14);
      }
      [-0.18, 0, 0.18].forEach((off) => {
        spawnPlayerBullet(p.x, p.y, aim + off, 570, p.atk * sk.damageMult * 0.85 * lvMult, "#fff2a8", "slash", true, 16);
      });
    } else if (skillId === "arcane_barrage") {
      const cnt = sk.count || 7;
      for (let i = 0; i < cnt; i++) {
        const off = (i - (cnt - 1) / 2) * 0.24;
        spawnPlayerBullet(p.x, p.y, aim + off, 410, p.atk * sk.damageMult * lvMult, sk.color, "magic", false, 10, true);
      }
    } else if (skillId === "piercing_volley") {
      for (let i = -3; i <= 3; i++) {
        spawnPlayerBullet(p.x, p.y, aim + i * 0.12, 640, p.atk * sk.damageMult * lvMult, sk.color, "arrow", true, 11);
      }
    } else if (skillId === "flame_vortex") {
      for (let i = 0; i < 12; i++) {
        spawnPlayerBullet(p.x, p.y, aim + (Math.PI * 2 * i) / 12, 420, p.atk * sk.damageMult * lvMult, sk.color, "magic", true, 12);
      }
      world.shockwaves.push({ x: p.x, y: p.y, r: 16, maxR: 150, color: sk.color, life: 0.35, maxLife: 0.35 });
    } else if (skillId === "chain_lightning") {
      const targets = getRoomTargets(room)
        .map((e) => ({ e, d: Utils.dist(p.x, p.y, e.x, e.y) }))
        .filter((item) => item.d <= 440)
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
      const rad = (sk.radius || 165) + 25;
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
            e.x += Math.cos(ka) * 44;
            e.y += Math.sin(ka) * 44;
            clampToArena(e);
          }
        }
      });
    } else if (skillId === "holy_judgment" || skillId === "astral_nova" || skillId === "spirit_tempest") {
      world.shockwaves.push({ x: p.x, y: p.y, r: 24, maxR: 380, color: sk.color, life: 0.55, maxLife: 0.55 });
      if (skillId === "spirit_tempest") {
        for (let i = 0; i < 16; i++) {
          spawnPlayerBullet(p.x, p.y, (Math.PI * 2 * i) / 16, 600, p.atk * 2.2 * lvMult, sk.color, "arrow", true, 12);
        }
      }
      getRoomTargets(room).forEach((e) => {
        if (Utils.dist(p.x, p.y, e.x, e.y) <= 420) {
          damageEnemy(room, e, p.atk * sk.damageMult * lvMult, p.critRate + 0.2, p.critMult, sk.color);
          spawnParticles(e.x, e.y, sk.color, 16, 185, 5);
        }
      });
      if (sk.healRatio) healPlayer(p, p.maxHp * sk.healRatio);
      addFloatText(p.x, p.y - 30, sk.name + "!", sk.color, 18, true);
    }
  }

  function useDash() {
    const p = Systems.PlayerManager.getLocalPlayer();
    if (!world || !p || p.cooldowns.dash > 0 || (world.intro && world.intro.active)) return;
    if (world.activeChest) {
      resetCurrentChestReveal("이동");
    }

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
    if (!world || !p || p.cooldowns.potion > 0 || (world.intro && world.intro.active)) return;
    if (p.hp >= p.maxHp) return;

    if (p.potions > 0) {
      p.potions -= 1;
      p.cooldowns.potion = Config.POTION_COOLDOWN;
      Systems.Audio.playHeal();
      healPlayer(p, p.maxHp * Config.POTION_HEAL_RATIO);
      return;
    }

    // 퀵슬롯 포션이 비었을 때 가방에 보관된 포션을 자동으로 꺼내 사용
    const bag = Systems.CharacterAdapter.getInventory ? Systems.CharacterAdapter.getInventory() : [];
    const bagPot = bag.find((it) => Data.Items.isPotionItem(it));
    if (!bagPot) return;
    useBagPotion(bagPot.uid);
  }

  function useBagPotion(uid) {
    if (!world) return { ok: false, reason: "no_world" };
    const p = Systems.PlayerManager.getLocalPlayer();
    if (!p) return { ok: false, reason: "no_player" };

    const bag = Systems.CharacterAdapter.getInventory ? Systems.CharacterAdapter.getInventory() : [];
    const item = bag.find((it) => it && it.uid === uid && Data.Items.isPotionItem(it));
    if (!item) return { ok: false, reason: "no_item" };

    // 체력이 깎여 있으면 바로 마셔서 회복
    if (p.hp < p.maxHp) {
      if (p.cooldowns.potion > 0) {
        addFloatText(p.x, p.y - 28, "포션 재사용 대기", "#ffb07a", 13, true);
        return { ok: false, reason: "cooldown" };
      }
      const removed = Systems.CharacterAdapter.removeLoot(uid);
      if (!removed) return { ok: false, reason: "remove_fail" };
      const sIdx = world.stageLoot.findIndex((it) => it && it.uid === uid);
      if (sIdx !== -1) world.stageLoot.splice(sIdx, 1);

      p.cooldowns.potion = Config.POTION_COOLDOWN;
      Systems.Audio.playHeal();
      healPlayer(p, p.maxHp * (item.healRatio || Config.POTION_HEAL_RATIO));
      return { ok: true, action: "healed" };
    }

    // 체력이 가득 찼는데 퀵슬롯에 빈 자리가 있으면 퀵슬롯으로 꺼내기
    if (p.potions < Config.POTION_CHARGES) {
      const removed = Systems.CharacterAdapter.removeLoot(uid);
      if (!removed) return { ok: false, reason: "remove_fail" };
      const sIdx = world.stageLoot.findIndex((it) => it && it.uid === uid);
      if (sIdx !== -1) world.stageLoot.splice(sIdx, 1);

      p.potions += 1;
      Systems.Audio.playLoot();
      addFloatText(p.x, p.y - 28, "포션 퀵슬롯 +1", "#ff7287", 13, true);
      return { ok: true, action: "refilled" };
    }

    addFloatText(p.x, p.y - 28, "체력·포션 가득 참", "#c5b9de", 13, true);
    return { ok: false, reason: "full" };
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

    const mv = Systems.Input.getMoveVector();

    // === 던전 입장 철창 대기 (어두운 정적 hold -> 순수 3·2·1 카운트다운 -> 말 없이 철창 개방) ===
    if (world.intro && (world.intro.phase === "hold" || world.intro.phase === "countdown")) {
      const intro = world.intro;

      // 플레이어는 철창 내부에서 살짝 이동/시선 전환만 가능 (공격·스킬·대시·이탈 불가)
      p.isMoving = !!(mv && mv.active);
      if (mv && mv.active) {
        p.x += mv.x * p.speed * 0.65 * dt;
        p.y += mv.y * p.speed * 0.65 * dt;
        p.facing = Math.atan2(mv.y, mv.x);
        if (Math.abs(mv.x) > 0.1) p.facingFlip = mv.x < 0;
      }
      const padX = Math.max(12, intro.cageHalfW - p.radius - 10);
      const padY = Math.max(10, intro.cageHalfH - p.radius - 12);
      p.x = Utils.clamp(p.x, intro.cageX - padX, intro.cageX + padX);
      p.y = Utils.clamp(p.y, intro.cageY - padY, intro.cageY + padY);
      Systems.Input.consumeAttackTap();

      if (intro.phase === "hold") {
        intro.holdTimer -= dt;
        if (intro.holdTimer <= 0) {
          intro.holdTimer = 0;
          intro.phase = "countdown";
          intro.timer = 3.05;
          intro.lastCount = 4;
          intro.beatElapsed = 0;
        }
        updateEffects(dt);
        return null;
      }

      // phase === "countdown"
      intro.timer -= dt;
      intro.beatElapsed += dt;

      const curNum = Math.min(3, Math.max(1, Math.ceil(intro.timer)));
      if (intro.timer > 0 && curNum < intro.lastCount) {
        intro.lastCount = curNum;
        intro.beatElapsed = 0;
        if (Systems.Audio.playCountdownBell) Systems.Audio.playCountdownBell(curNum);
        addShake(0.08, 2.2);
      }

      if (intro.timer <= 0) {
        intro.timer = 0;
        intro.active = false;
        intro.phase = "opening";
        intro.gateOpenProgress = 0;
        if (Systems.Audio.playGateOpen) Systems.Audio.playGateOpen();
        addShake(0.24, 5.5);
        for (let i = 0; i < 4; i++) {
          const sx = intro.cageX + (i % 2 === 0 ? -intro.cageHalfW : intro.cageHalfW);
          const sy = intro.cageY + (i < 2 ? -intro.cageHalfH : intro.cageHalfH);
          spawnParticles(sx, sy, "#e6ba6a", 6, 120, 3.2);
          spawnParticles(sx, sy, "#8c8279", 5, 95, 4.2);
        }
      }

      updateEffects(dt);
      return null;
    }

    // 철창이 위로 열리며 사라지는 전환 애니메이션 (아무 문구 없이 즉시 전투 개시)
    if (world.intro && world.intro.phase === "opening") {
      const intro = world.intro;
      intro.gateOpenProgress = Math.min(1, intro.gateOpenProgress + dt / 0.52);
      if (intro.gateOpenProgress >= 1) {
        intro.phase = "done";
      }
    }

    Object.keys(p.cooldowns).forEach((k) => {
      if (p.cooldowns[k] > 0) p.cooldowns[k] = Math.max(0, p.cooldowns[k] - dt);
    });

    updateLocalPlayer(p, dt, mv);
    Systems.PlayerManager.updateDummies(dt, clampToArena);

    // 포탈 채널링 업데이트 (portalSpeed 반영, 이동/피격에도 끊기지 않음)
    const teleported = Systems.Portal.updatePlayerPortal(p, room, dt, mv.active, {
      onStart: (portal, dur) => {
        addFloatText(p.x, p.y - 34, `포탈 이동 시작 (${dur.toFixed(1)}s)`, "#7deeff", 13, true);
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
    updateRoomChestsAndDrops(room, p, dt, !!(mv && mv.active));
    updateEffects(dt);

    const newlyCleared = Systems.Room.updateChestLocks(room);
    if (newlyCleared) {
      if (room.type === "boss") {
        world.bossDefeated = true;
        Systems.Audio.playVictory();
        Systems.CharacterAdapter.onDungeonBossDefeated(world.stage.index);
        Systems.CharacterAdapter.grantExp(140 + world.stage.index * 70);
        Systems.UI.showRoomBanner("보스 처치!", "보스방 상자 잠금이 해제되었습니다!");
      } else if (room.chests.length > 0) {
        Systems.Audio.playPortal();
        Systems.UI.showRoomBanner("방 클리어!", "상자 잠금이 해제되었습니다");
      } else {
        Systems.UI.showRoomBanner("방 클리어!", "포탈을 통해 옆 방으로 이동하세요");
      }
    }

    if (p.hp <= 0) {
      onPlayerDefeated();
      return "GAME_OVER";
    }
    return null;
  }

  // ==================== 로컬 플레이어 이동 & 100% 수동 공격 ====================
  function updateLocalPlayer(p, dt, mv) {
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.contactInvulnTimer > 0) p.contactInvulnTimer = Math.max(0, p.contactInvulnTimer - dt);
    if (p.attackAnim && p.attackAnim.active) {
      p.attackAnim.timer -= dt;
      if (p.attackAnim.timer <= 0) {
        p.attackAnim.timer = 0;
        p.attackAnim.active = false;
      }
    }
    p.isMoving = p.dashTimer > 0 || !!(mv && mv.active);
    p.afterimages.forEach((a) => (a.life -= dt));
    p.afterimages = p.afterimages.filter((a) => a.life > 0);

    const stickAim = Systems.Input.getAimStickAngle ? Systems.Input.getAimStickAngle() : null;
    const mouseWorld = Systems.Input.getAimPointerWorld();

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.x += p.dashVx * dt;
      p.y += p.dashVy * dt;
      p.afterimages.push({ x: p.x, y: p.y, life: 0.22 });
    } else if (mv.active) {
      p.x += mv.x * p.speed * dt;
      p.y += mv.y * p.speed * dt;
      // 공격 조이스틱이나 마우스로 조준 중이면 시선을 고정해 뒤로 가면서 공격(카이팅) 가능
      if (stickAim === null && !mouseWorld) {
        p.facing = Math.atan2(mv.y, mv.x);
        if (Math.abs(mv.x) > 0.1) p.facingFlip = mv.x < 0;
      }
    }
    clampToArena(p);

    // 트윈스틱 공격 조이스틱(최우선) 또는 PC 마우스 조준 시 캐릭터 시선 업데이트
    if (stickAim !== null) {
      p.facing = stickAim;
      if (Math.cos(stickAim) < -0.15) p.facingFlip = true;
      else if (Math.cos(stickAim) > 0.15) p.facingFlip = false;
    } else if (mouseWorld) {
      const aim = Utils.angle(p.x, p.y, mouseWorld.x, mouseWorld.y);
      p.facing = aim;
      if (Math.cos(aim) < -0.15) p.facingFlip = true;
      else if (Math.cos(aim) > 0.15) p.facingFlip = false;
    }

    // 자동공격 OFF: 공격 버튼 / 좌클릭 / J·F 키를 눌렀을 때만 수동 발사
    if (p.fireTimer > 0) p.fireTimer -= dt;
    if (Systems.Input.isAttackPressed() && p.fireTimer <= 0) {
      p.fireTimer = p.fireInterval;
      Systems.Input.consumeAttackTap();
      fireManualBasicAttack(p);
    }
  }

  // ==================== 강화된 다크 판타지 몬스터 6종 + 엘리트 AI ====================
  function updateRoomMonsters(room, p, dt) {
    for (const e of room.enemies) {
      if (e.hitFlash > 0) e.hitFlash -= dt;
      e.animPhase += dt * (e.behavior === "swooper" ? 8.2 : 4.2);

      const d = Utils.dist(e.x, e.y, p.x, p.y);
      const ang = Utils.angle(e.x, e.y, p.x, p.y);

      // 멈춰서 쏘지 않고 천천히 계속 플레이어 쪽으로 접근 (해골 궁수도 일정 거리까지 접근 후 천천히 횡이동)
      if (e.behavior === "ranged_kiter") {
        const keepDist = e.preferredDist || 165;
        if (d > keepDist) {
          e.x += Math.cos(ang) * e.speed * dt;
          e.y += Math.sin(ang) * e.speed * dt;
        } else {
          // 일정 거리 안에 들어오면 멈추지 않고 천천히 측면 이동 (조금씩 거리 유지)
          const strafeAng = ang + (Math.PI / 2) * e.strafeDir;
          e.x += Math.cos(strafeAng) * e.speed * 0.65 * dt;
          e.y += Math.sin(strafeAng) * e.speed * 0.65 * dt;
        }
      } else if (e.behavior === "swooper") {
        // 박쥐: 좌우로 부드럽게 흔들리며 플레이어에게 꾸준히 접근
        if (d > 4) {
          const wobble = Math.sin(e.animPhase) * 0.5;
          e.x += Math.cos(ang + wobble) * e.speed * dt;
          e.y += Math.sin(ang + wobble) * e.speed * dt;
        }
      } else if (e.behavior === "slime_blob") {
        // 슬라임: 통통 튀는 리듬으로 천천히 계속 접근
        if (d > 4) {
          const hop = 0.82 + Math.abs(Math.sin(e.animPhase)) * 0.3;
          e.x += Math.cos(ang) * e.speed * hop * dt;
          e.y += Math.sin(ang) * e.speed * hop * dt;
        }
      } else {
        // 해골 검사, 좀비: 플레이어 쪽으로 꾸준히 접근
        if (d > 4) {
          e.x += Math.cos(ang) * e.speed * dt;
          e.y += Math.sin(ang) * e.speed * dt;
        }
      }
      clampToArena(e);

      // 몸통 접촉 데미지 (피격 쿨다운/무적 시간 적용)
      if (d < e.radius + p.radius - 2) {
        damagePlayer(p, e.contactDmg, e.x, e.y, { isContact: true });
      }

      // 5종 모두 느린 탄막 발사 (긴 발사 간격 2.8~3.6초)
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && d < 620) {
        e.fireTimer = e.fireCd * Utils.rand(0.92, 1.08);
        executeMonsterAttack(e, p, ang, d);
      }
    }
  }

  function executeMonsterAttack(e, p, aim, distToPlayer) {
    if (e.isElite) {
      // 엘리트 강화 패턴 유지 (체력과 패턴 강화, 확정 레어 드랍 없음)
      if (e.behavior === "ranged_kiter") {
        [-0.28, -0.14, 0, 0.14, 0.28].forEach((off) => {
          spawnEnemyBullet(e.x, e.y, aim + off, e.bulletSpeed * 1.15, e.atk, e.bulletColor, 8);
        });
      } else if (e.behavior === "melee_cleave" || e.behavior === "tank_shambler") {
        world.telegraphs.push({
          type: "cone", x: e.x, y: e.y, angle: aim, spread: 1.05, radius: 175,
          elapsed: 0, duration: 0.72, damage: e.atk * 1.35
        });
        for (let i = 0; i < 8; i++) {
          spawnEnemyBullet(e.x, e.y, aim + (Math.PI * 2 * i) / 8, e.bulletSpeed * 0.95, e.atk * 0.9, e.bulletColor, 8);
        }
      } else {
        // 엘리트 슬라임 / 엘리트 박쥐
        [-0.3, -0.1, 0.1, 0.3].forEach((off) => {
          spawnEnemyBullet(e.x, e.y, aim + off, e.bulletSpeed * 1.1, e.atk, e.bulletColor, 8);
        });
        world.telegraphs.push({
          type: "circle", x: p.x, y: p.y, radius: 48,
          elapsed: 0, duration: 0.8, damage: e.atk * 1.2
        });
      }
      return;
    }

    // 일반 5종 탄막 패턴 (느린 탄속 120~170, 충분히 회피 가능)
    if (e.behavior === "slime_blob") {
      // 슬라임: 3갈래 느린 점액 탄막
      [-0.28, 0, 0.28].forEach((off) => {
        spawnEnemyBullet(e.x, e.y, aim + off, e.bulletSpeed, e.atk, e.bulletColor, 8);
      });
    } else if (e.behavior === "ranged_kiter") {
      // 해골 궁수: 2갈래 느린 조준 화살탄
      [-0.09, 0.09].forEach((off) => {
        spawnEnemyBullet(e.x, e.y, aim + off, e.bulletSpeed, e.atk, e.bulletColor, 7);
      });
    } else if (e.behavior === "melee_cleave") {
      // 해골 검사: 2갈래 검기 탄막 + 근접 부채꼴 베기 예고
      if (distToPlayer < 140) {
        world.telegraphs.push({
          type: "cone", x: e.x, y: e.y, angle: aim, spread: 0.85, radius: 120,
          elapsed: 0, duration: 0.72, damage: e.atk * 1.05
        });
      }
      [-0.18, 0.18].forEach((off) => {
        spawnEnemyBullet(e.x, e.y, aim + off, e.bulletSpeed, e.atk * 0.9, e.bulletColor, 7);
      });
    } else if (e.behavior === "tank_shambler") {
      // 좀비: 4방향 느린 독구슬 탄막
      for (let i = 0; i < 4; i++) {
        spawnEnemyBullet(e.x, e.y, aim + (Math.PI * 2 * i) / 4, e.bulletSpeed, e.atk * 0.85, e.bulletColor, 8);
      }
    } else {
      // 박쥐: 조준 음파탄
      spawnEnemyBullet(e.x, e.y, aim, e.bulletSpeed, e.atk, e.bulletColor, 7);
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
      if (d > 76) {
        b.x += Math.cos(aim) * b.speed * dt;
        b.y += Math.sin(aim) * b.speed * dt;
        clampToArena(b);
      }
    } else {
      const gx = CX + Math.sin(b.animTime * 0.65) * 140;
      const gy = CY - 95 + Math.cos(b.animTime * 0.5) * 85;
      b.x += (gx - b.x) * dt * 1.2;
      b.y += (gy - b.y) * dt * 1.2;
    }

    if (d < b.radius + p.radius - 4) {
      damagePlayer(p, b.contactDmg, b.x, b.y, { isContact: true });
    }

    b.attackTimer -= dt;
    if (b.attackTimer <= 0) {
      b.attackTimer = b.attackCd;
      if (b.archetype === "minotaur") {
        world.telegraphs.push({
          type: "cone", x: b.x, y: b.y, angle: aim, spread: 0.95, radius: 225,
          elapsed: 0, duration: 0.9, damage: b.atk * 1.25
        });
        [-0.3, -0.15, 0, 0.15, 0.3].forEach((off) => {
          spawnEnemyBullet(b.x, b.y, aim + off, 235, b.atk * 0.9, b.bulletColor, 9);
        });
      } else {
        [-0.4, -0.2, 0, 0.2, 0.4].forEach((off) => {
          spawnEnemyBullet(b.x, b.y, aim + off, 225, b.atk * 0.95, b.bulletColor, 9);
        });
        world.telegraphs.push({
          type: "circle", x: p.x, y: p.y, radius: 54,
          elapsed: 0, duration: 0.92, damage: b.atk * 1.15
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
          spawnParticles(t.x + Math.cos(t.angle) * 65, t.y + Math.sin(t.angle) * 65, "#ff4a5e", 12, 145, 4);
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
      angle, speed, damage, color, style, pierce, radius, homing, hitIds: new Set(), life: 1.8
    });
  }

  function spawnEnemyBullet(x, y, angle, speed, damage, color, radius = 7) {
    world.enemyBullets.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      damage, color, radius, life: 7.0
    });
  }

  function updateBullets(room, p, dt) {
    const { CX, CY, HALF_W, HALF_H, RADIUS } = Config.ARENA;
    const bLimX = (HALF_W || RADIUS) + 42;
    const bLimY = (HALF_H || RADIUS) + 42;
    const targets = getRoomTargets(room);

    world.playerBullets = world.playerBullets.filter((b) => {
      b.life -= dt;
      if (b.life <= 0) return false;

      if (b.homing && targets.length > 0) {
        const nearest = findNearestTarget(room, b.x, b.y);
        if (nearest && Utils.dist(b.x, b.y, nearest.x, nearest.y) < 340) {
          const desired = Utils.angle(b.x, b.y, nearest.x, nearest.y);
          const cur = Math.atan2(b.vy, b.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const next = cur + Utils.clamp(diff, -5.2 * dt, 5.2 * dt);
          b.vx = Math.cos(next) * b.speed;
          b.vy = Math.sin(next) * b.speed;
          b.angle = next;
        }
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (Math.abs(b.x - CX) > bLimX || Math.abs(b.y - CY) > bLimY) return false;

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
      if (Math.abs(b.x - CX) > bLimX || Math.abs(b.y - CY) > bLimY) return false;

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

    // 몬스터 드롭은 자동 획득되지 않고 미확인(revealed: false) 바닥 전리품으로 생성 (등급별 순차 탐색 로딩 적용)
    const dropEntries = [];
    const goldAmt = enemy.gold || 20;
    dropEntries.push(makeGoldLootEntry(goldAmt, true));

    // 엘리트라도 좋은 템 확정 드랍 없음 (일반 몬스터와 동일한 표준 드롭 확률)
    if (Math.random() < 0.26) {
      const item = Data.Items.generateItem(world.stage.index, false);
      dropEntries.push(makeChestLootEntryFromItem(item, false));
    }
    if (Math.random() < 0.12) {
      dropEntries.push(makeChestLootEntryFromItem(Data.Items.createPotionItem(), false));
    }
    spawnGroundLootPile(room, enemy.x, enemy.y, dropEntries, enemy.name);

    Systems.CharacterAdapter.grantExp(24 + world.stage.index * 10);
  }

  function damagePlayer(p, rawDmg, srcX = null, srcY = null, opts = null) {
    const isContact = !!(opts && opts.isContact);
    if (p.hp <= 0 || p.invulnTimer > 0) return;
    if (isContact && (p.contactInvulnTimer || 0) > 0) return;

    // 상자 탐색 로딩 중 피격되면 현재 탐색 중인 칸 진행도 초기화
    if (world && world.activeChest) {
      resetCurrentChestReveal("피격");
    }

    // 포탈 채널링은 Config.PORTAL.CANCEL_ON_HIT === false 이므로 피격 시 끊기지 않음
    if (Config.PORTAL.CANCEL_ON_HIT) {
      Systems.Portal.cancelChanneling(p, "피격", () => {
        addFloatText(p.x, p.y - 36, "포탈 취소! (피격)", "#ff5268", 13, true);
      });
    }

    let dmg = Math.max(18, Math.round(rawDmg - p.def * 0.45));
    p.invulnTimer = isContact ? 0.68 : 0.55;
    if (isContact) {
      p.contactInvulnTimer = 0.85;
    }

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
      addShake(0.16, 6);
    }

    if (srcX !== null && srcY !== null) {
      const ka = Utils.angle(srcX, srcY, p.x, p.y);
      p.x += Math.cos(ka) * 18;
      p.y += Math.sin(ka) * 18;
      clampToArena(p);
    }
  }

  // ==================== 방 상자(잠금/해제) & 드롭 ====================
  function setChestStatus() {
    // 상단 상태 배너 제거됨 (레이아웃 흔들림 방지)
  }

  function getChestGridDims(ch) {
    const cols = (ch && ch.gridCols) || (Config.INVENTORY && Config.INVENTORY.CHEST_COLS) || 6;
    const rows = (ch && ch.gridRows) || (Config.INVENTORY && Config.INVENTORY.CHEST_ROWS) || 5;
    return { cols, rows };
  }

  function buildChestOccupancy(entries, cols, rows, ignoreId = null) {
    const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
    (entries || []).forEach((it) => {
      if (!it || it.id === ignoreId) return;
      if (typeof it.gridX !== "number" || typeof it.gridY !== "number") return;
      const w = it.gridW || 1;
      const h = it.gridH || 1;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const gx = it.gridX + dx;
          const gy = it.gridY + dy;
          if (gx >= 0 && gx < cols && gy >= 0 && gy < rows) {
            grid[gy][gx] = it.id;
          }
        }
      }
    });
    return grid;
  }

  function canPlaceInChest(grid, x, y, w, h, cols, rows) {
    if (x < 0 || y < 0 || x + w > cols || y + h > rows) return false;
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        if (grid[y + dy][x + dx] !== null) return false;
      }
    }
    return true;
  }

  function findChestFreeSpot(entries, w, h, cols, rows) {
    const grid = buildChestOccupancy(entries, cols, rows);
    for (let y = 0; y <= rows - h; y++) {
      for (let x = 0; x <= cols - w; x++) {
        if (canPlaceInChest(grid, x, y, w, h, cols, rows)) {
          return { x, y };
        }
      }
    }
    return null;
  }

  function layoutChestLootGrid(ch) {
    const { cols, rows } = getChestGridDims(ch);
    ch.gridCols = cols;
    ch.gridRows = rows;
    const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
    const placed = [];

    const entries = Array.isArray(ch.lootItems) ? [...ch.lootItems] : [];
    const byArea = [...entries].sort((a, b) => ((b.gridW || 1) * (b.gridH || 1)) - ((a.gridW || 1) * (a.gridH || 1)));
    byArea.forEach((entry) => {
      const w = entry.gridW || 1;
      const h = entry.gridH || 1;
      let ok = false;
      for (let y = 0; y <= rows - h && !ok; y++) {
        for (let x = 0; x <= cols - w && !ok; x++) {
          if (canPlaceInChest(grid, x, y, w, h, cols, rows)) {
            for (let dy = 0; dy < h; dy++) {
              for (let dx = 0; dx < w; dx++) {
                grid[y + dy][x + dx] = entry.id;
              }
            }
            entry.gridX = x;
            entry.gridY = y;
            placed.push(entry);
            ok = true;
          }
        }
      }
    });

    placed.sort((a, b) => (a.gridY - b.gridY) || (a.gridX - b.gridX));
    ch.lootItems = placed;
  }

  function makeGoldLootEntry(goldAmt) {
    const val = Math.max(1, Math.round(goldAmt || 1));
    return {
      id: "cloot_" + Utils.uid(),
      kind: "gold",
      amount: val,
      name: `골드 주머니 (${val}G)`,
      icon: "💰",
      iconImg: "./assets/items/item_gold.png",
      rarity: "common",
      gridW: 1,
      gridH: 1,
      statLine: `가방 보관 (칸당 최대 500G)`,
      channelTime: 0,
      revealed: true,
      revealElapsed: 0,
      revealDuration: 0
    };
  }

  function makeChestLootEntryFromItem(item, revealed = false) {
    if (Data.Items.isGoldItem(item)) {
      return makeGoldLootEntry(item.amount || 1);
    }
    if (Data.Items.isPotionItem(item)) {
      const potTime = Data.Items.getLootChannelTime("uncommon");
      return {
        id: "cloot_" + Utils.uid(),
        kind: "potion",
        amount: 1,
        name: "회복 포션",
        icon: "🧪",
        iconImg: "./assets/items/item_potion.png",
        rarity: "uncommon",
        gridW: 1,
        gridH: 1,
        statLine: "소모품 · HP +45% 회복",
        channelTime: potTime,
        revealed: !!revealed,
        revealElapsed: revealed ? potTime : 0,
        revealDuration: potTime
      };
    }
    Data.Items.normalizeItem(item);
    const sz = Data.Items.getItemGridSize(item);
    const st = Data.Items.getItemStats(item);
    const time = Data.Items.getLootChannelTime
      ? Data.Items.getLootChannelTime(item.rarity)
      : 0.8;
    return {
      id: "cloot_" + Utils.uid(),
      kind: "item",
      item,
      name: item.name,
      icon: item.icon,
      iconImg: Data.Items.getItemIconSrc(item),
      rarity: item.rarity,
      gridW: sz.w,
      gridH: sz.h,
      statLine: `${Config.SLOT_NAMES[item.slot] || "장비"} · 공+${st.atk} 체+${st.hp} 방+${st.def}`,
      channelTime: time,
      revealed: !!revealed,
      revealElapsed: revealed ? time : 0,
      revealDuration: time
    };
  }

  function addEntryToContainer(container, entry) {
    if (!container || !entry) return false;
    const { cols, rows } = getChestGridDims(container);
    if (!Array.isArray(container.lootItems)) container.lootItems = [];

    // 골드는 같은 탐색 상태(미확인끼리 / 확인끼리)인 골드 주머니에만 합산
    if (entry.kind === "gold" && container.isGroundDrop) {
      const existingGold = container.lootItems.find((it) => it.kind === "gold" && !!it.revealed === !!entry.revealed);
      if (existingGold) {
        existingGold.amount += entry.amount;
        existingGold.name = `골드 주머니 (${existingGold.amount}G)`;
        existingGold.statLine = `획득 시 +${existingGold.amount} 골드`;
        return true;
      }
    }

    const w = entry.gridW || 1;
    const h = entry.gridH || 1;
    let spot = findChestFreeSpot(container.lootItems, w, h, cols, rows);
    if (!spot) {
      const testCh = { gridCols: cols, gridRows: rows, lootItems: [...container.lootItems] };
      layoutChestLootGrid(testCh);
      spot = findChestFreeSpot(testCh.lootItems, w, h, cols, rows);
      if (spot) container.lootItems = testCh.lootItems;
    }
    if (!spot) return false;

    entry.gridX = spot.x;
    entry.gridY = spot.y;
    container.lootItems.push(entry);
    return true;
  }

  // 바닥 전리품 컨테이너 생성 또는 근처(68px 이내) 전리품 주머니에 합치기
  function spawnGroundLootPile(room, x, y, entries, label = "바닥 전리품") {
    if (!room || !Array.isArray(entries) || entries.length === 0) return null;
    if (!Array.isArray(room.drops)) room.drops = [];

    const pos = { x, y, radius: 26 };
    clampToArena(pos);

    const remaining = [...entries];

    // 근처에 이미 바닥 전리품이 있으면 우선 거기에 넣기
    const nearbyPile = room.drops.find(
      (d) => d && d.isGroundDrop && Utils.dist(d.x, d.y, pos.x, pos.y) <= 68
    );
    if (nearbyPile) {
      for (let i = 0; i < remaining.length; ) {
        if (addEntryToContainer(nearbyPile, remaining[i])) {
          remaining.splice(i, 1);
        } else {
          i++;
        }
      }
      if (remaining.length === 0) return nearbyPile;
    }

    // 새 바닥 전리품 주머니 생성
    const cols = (Config.INVENTORY && Config.INVENTORY.CHEST_COLS) || 6;
    const rows = (Config.INVENTORY && Config.INVENTORY.CHEST_ROWS) || 5;
    const pile = {
      id: "drop_" + Utils.uid(),
      isGroundDrop: true,
      tier: "drop",
      label: label || "바닥 전리품",
      x: pos.x + (nearbyPile ? Utils.rand(-26, 26) : 0),
      y: pos.y + (nearbyPile ? Utils.rand(-22, 22) : 0),
      radius: 24,
      locked: false,
      opened: true,
      lootGenerated: true,
      gridCols: cols,
      gridRows: rows,
      lootItems: [],
      pulse: Utils.rand(0, Math.PI * 2)
    };
    clampToArena(pile);

    remaining.forEach((en) => addEntryToContainer(pile, en));
    pile.lootItems.sort((a, b) => ((a.gridY || 0) - (b.gridY || 0)) || ((a.gridX || 0) - (b.gridX || 0)));
    if (pile.lootItems.length > 0) {
      room.drops.push(pile);
      return pile;
    }
    return nearbyPile || null;
  }

  function generateChestLoot(ch, stageIndex, p) {
    const isBossChest = ch.tier === "boss";
    const entries = [];

    const itemCount = isBossChest ? Utils.randInt(3, 4) : Utils.randInt(2, 3);
    for (let i = 0; i < itemCount; i++) {
      const item = Data.Items.generateItem(stageIndex, isBossChest);
      entries.push(makeChestLootEntryFromItem(item, false));
    }

    const goldAmt = isBossChest
      ? ((world && world.stage && world.stage.clearGold) || (260 + stageIndex * 140))
      : (80 + stageIndex * 50);
    entries.push(makeGoldLootEntry(goldAmt));

    if ((p && p.potions < Config.POTION_CHARGES) || Math.random() < 0.45) {
      const potTime = Data.Items.getLootChannelTime("uncommon");
      entries.push({
        id: "cloot_" + Utils.uid(),
        kind: "potion",
        amount: 1,
        name: "회복 포션",
        icon: "🧪",
        iconImg: "./assets/items/item_potion.png",
        rarity: "uncommon",
        gridW: 1,
        gridH: 1,
        statLine: "소모품 · HP +45% 회복",
        channelTime: potTime,
        revealed: false,
        revealElapsed: 0,
        revealDuration: potTime
      });
    }

    ch.lootItems = entries;
    layoutChestLootGrid(ch);
    ch.lootGenerated = true;
  }

  function findLootContainerById(room, containerId) {
    if (!room || !containerId) return null;
    const ch = (room.chests || []).find((c) => c.id === containerId);
    if (ch) return ch;
    return (room.drops || []).find((d) => d && d.isGroundDrop && d.id === containerId) || null;
  }

  function getActiveChestObject() {
    if (!world || !world.activeChest) return null;
    const room = Systems.Dungeon.getRoom(world.activeChest.roomId);
    if (!room) return null;
    return findLootContainerById(room, world.activeChest.chestId);
  }

  function getNearbyChestObject() {
    if (!world || !world.nearbyChest) return null;
    const room = Systems.Dungeon.getRoom(world.nearbyChest.roomId);
    if (!room) return null;
    return findLootContainerById(room, world.nearbyChest.chestId);
  }

  // 현재 열린 상자에서 순차 탐색(로딩) 중인 첫 번째 미확인 아이템 반환
  function getActiveRevealState() {
    const ch = getActiveChestObject();
    if (!ch || !ch.opened || !Array.isArray(ch.lootItems)) return null;
    const idx = ch.lootItems.findIndex((it) => !it.revealed);
    if (idx === -1) return null;
    const entry = ch.lootItems[idx];
    const rarityTime = Data.Items.getLootChannelTime ? Data.Items.getLootChannelTime(entry.rarity || "common") : 0.8;
    const dur = Math.max(0.1, rarityTime || entry.revealDuration || entry.channelTime || 0.8);
    entry.revealDuration = dur;
    return {
      chestId: ch.id,
      lootId: entry.id,
      index: idx,
      elapsed: entry.revealElapsed || 0,
      duration: dur,
      progress: Math.min(1, (entry.revealElapsed || 0) / dur)
    };
  }

  function resetCurrentChestReveal(reason = null) {
    const ch = getActiveChestObject();
    if (!ch || !Array.isArray(ch.lootItems)) return false;
    const target = ch.lootItems.find((it) => !it.revealed);
    if (!target || (target.revealElapsed || 0) <= 0.05) return false;
    target.revealElapsed = 0;
    if (reason === "피격") {
      const p = Systems.PlayerManager.getLocalPlayer();
      if (p) addFloatText(p.x, p.y - 36, "탐색 중단 (피격)", "#ff7a6b", 13, true);
    }
    return true;
  }

  function openChestLoot(chestId = null) {
    if (!world) return { ok: false, reason: "no_world" };
    if (world.intro && world.intro.active) return { ok: false, reason: "intro" };
    const p = Systems.PlayerManager.getLocalPlayer();
    const room = getActiveRoom();
    if (!p || !room) return { ok: false, reason: "no_room" };

    let ch = null;
    if (chestId) {
      ch = findLootContainerById(room, chestId);
    } else {
      ch = getNearbyChestObject();
    }
    if (!ch || ch.locked) return { ok: false, reason: "locked" };

    const interactRange = (Config.LOOT_CHANNEL && Config.LOOT_CHANNEL.INTERACT_RANGE) || 96;
    const maxDist = Math.max(ch.radius + p.radius + 44, interactRange + 32);
    if (Utils.dist(p.x, p.y, ch.x, ch.y) > maxDist) {
      return { ok: false, reason: "too_far" };
    }

    if (!ch.opened) {
      ch.opened = true;
      generateChestLoot(ch, world.stage.index, p);
      Systems.Audio.playLoot();
      spawnParticles(ch.x, ch.y, "#ffd95e", 24, 185, 5);
    }

    if (!Array.isArray(ch.lootItems) || ch.lootItems.length === 0) {
      world.activeChest = null;
      return { ok: false, reason: "empty" };
    }

    world.activeChest = { roomId: room.id, chestId: ch.id };
    return { ok: true, chest: ch };
  }

  // 바닥 전리품 또는 해제된 상자를 캔버스에서 직접 탭/클릭해 열기
  function tryTapWorldLoot(clientX, clientY) {
    if (!world || (world.intro && world.intro.active)) return false;
    const p = Systems.PlayerManager.getLocalPlayer();
    const room = getActiveRoom();
    if (!p || !room || !Systems.Renderer || !Systems.Renderer.screenToWorld) return false;

    const wPos = Systems.Renderer.screenToWorld(clientX, clientY);
    if (!wPos) return false;

    const interactRange = (Config.LOOT_CHANNEL && Config.LOOT_CHANNEL.INTERACT_RANGE) || 96;
    const candidates = [
      ...(room.drops || []).filter((d) => d && d.isGroundDrop && d.lootItems && d.lootItems.length > 0),
      ...(room.chests || []).filter((c) => c && !c.locked && (!c.opened || (c.lootItems && c.lootItems.length > 0)))
    ];

    for (const c of candidates) {
      if (Utils.dist(wPos.x, wPos.y, c.x, c.y) <= (c.radius || 26) + 20) {
        const playerDist = Utils.dist(p.x, p.y, c.x, c.y);
        if (playerDist <= Math.max(c.radius + p.radius + 44, interactRange + 28)) {
          const res = openChestLoot(c.id);
          if (res && res.ok && Systems.UI && Systems.UI.updateHUD) {
            Systems.UI.updateHUD();
          }
          return true;
        }
        addFloatText(c.x, c.y - 26, "조금 더 가까이 가세요", "#ffd98a", 12, true);
        return true;
      }
    }
    return false;
  }

  function cleanupEmptyGroundDrop(room, ch) {
    if (!room || !ch || !ch.isGroundDrop) return;
    if (!Array.isArray(ch.lootItems) || ch.lootItems.length === 0) {
      room.drops = (room.drops || []).filter((d) => d && d.id !== ch.id);
    }
  }

  function canPlaceInChestContainer(chestId, w, h, targetX, targetY, ignoreLootId = null) {
    if (!world) return false;
    const room = getActiveRoom();
    if (!room) return false;
    const ch = findLootContainerById(room, chestId);
    if (!ch || !ch.opened) return false;
    const { cols, rows } = getChestGridDims(ch);
    const grid = buildChestOccupancy(ch.lootItems || [], cols, rows, ignoreLootId);
    return canPlaceInChest(grid, targetX, targetY, w, h, cols, rows);
  }

  function moveChestLootEntry(chestId, lootId, targetX, targetY) {
    if (!world) return { ok: false, reason: "no_world" };
    const room = getActiveRoom();
    if (!room) return { ok: false, reason: "no_room" };
    const ch = findLootContainerById(room, chestId);
    if (!ch || !ch.opened || !Array.isArray(ch.lootItems)) return { ok: false, reason: "no_chest" };
    const entry = ch.lootItems.find((it) => it.id === lootId);
    if (!entry || !entry.revealed) return { ok: false, reason: "no_item" };
    const w = entry.gridW || 1;
    const h = entry.gridH || 1;
    const { cols, rows } = getChestGridDims(ch);
    const grid = buildChestOccupancy(ch.lootItems, cols, rows, lootId);
    if (!canPlaceInChest(grid, targetX, targetY, w, h, cols, rows)) {
      return { ok: false, reason: "overlap" };
    }
    entry.gridX = targetX;
    entry.gridY = targetY;
    return { ok: true, x: targetX, y: targetY };
  }

  // 확인 완료된 상자/바닥 전리품을 가방에 넣기 (드래그 시 지정 좌표 targetX, targetY 배치 지원)
  function takeChestLoot(chestId, lootId, targetX = null, targetY = null) {
    if (!world) return { ok: false, reason: "no_world" };
    const p = Systems.PlayerManager.getLocalPlayer();
    const room = getActiveRoom();
    if (!p || !room) return { ok: false, reason: "no_room" };

    const ch = findLootContainerById(room, chestId);
    if (!ch || !ch.opened || !Array.isArray(ch.lootItems)) return { ok: false, reason: "no_chest" };
    const idx = ch.lootItems.findIndex((it) => it.id === lootId);
    if (idx === -1) return { ok: false, reason: "no_item" };

    const entry = ch.lootItems[idx];
    if (!entry.revealed) return { ok: false, reason: "unrevealed" };

    const hasExplicitPos = typeof targetX === "number" && typeof targetY === "number";

    if (entry.kind === "item") {
      const sz = Data.Items.getItemGridSize(entry.item);
      if (hasExplicitPos) {
        if (!Systems.CharacterAdapter.canPlaceItemAt(entry.item, targetX, targetY)) {
          Systems.Audio.playHurt();
          addFloatText(p.x, p.y - 34, "해당 칸에 놓을 수 없습니다!", "#ff5c72", 13, true);
          return { ok: false, reason: "overlap", neededW: sz.w, neededH: sz.h };
        }
      } else if (!Systems.CharacterAdapter.canFitLoot(entry.item)) {
        Systems.Audio.playHurt();
        addFloatText(p.x, p.y - 34, `가방 칸 부족! (${sz.w}×${sz.h})`, "#ff5c72", 14, true);
        return { ok: false, reason: "full", neededW: sz.w, neededH: sz.h };
      }

      const res = hasExplicitPos
        ? Systems.CharacterAdapter.grantLoot(entry.item, targetX, targetY)
        : Systems.CharacterAdapter.grantLoot(entry.item);
      if (!res || !res.ok) {
        Systems.Audio.playHurt();
        addFloatText(p.x, p.y - 34, hasExplicitPos ? "해당 칸이 겹칩니다!" : `가방 칸 부족! (${sz.w}×${sz.h})`, "#ff5c72", 13, true);
        return { ok: false, reason: res ? res.reason : "full", neededW: sz.w, neededH: sz.h };
      }
      ch.lootItems.splice(idx, 1);
      world.stageLoot.push(entry.item);
      Systems.Audio.playLoot();
      const rc = Config.RARITIES[entry.rarity] || Config.RARITIES.common;
      addFloatText(p.x, p.y - 30, `[${rc.name}] ${entry.name} 획득!`, rc.color, 13, true);
      Systems.UI.showBagNotif(true);
    } else if (entry.kind === "gold") {
      const res = hasExplicitPos
        ? Systems.CharacterAdapter.addGoldToBag(entry.amount, targetX, targetY)
        : Systems.CharacterAdapter.addGoldToBag(entry.amount);

      if (!res || !res.ok || res.added <= 0) {
        Systems.Audio.playHurt();
        addFloatText(p.x, p.y - 34, hasExplicitPos ? "해당 칸에 놓을 수 없습니다!" : "가방 칸 부족! (1×1)", "#ff5c72", 13, true);
        return { ok: false, reason: (res && res.reason) || "full", neededW: 1, neededH: 1 };
      }

      world.stageGoldEarned = Systems.CharacterAdapter.getBagGoldTotal();
      Systems.Audio.playLoot();
      addFloatText(p.x, p.y - 28, `+${res.added}G`, "#ffd866", 14, true);
      Systems.UI.showBagNotif(true);

      if (res.remaining > 0) {
        entry.amount = res.remaining;
        entry.name = `골드 주머니 (${entry.amount}G)`;
        entry.statLine = `가방 보관 (칸당 최대 500G)`;
        return { ok: true, partial: true, added: res.added, remaining: res.remaining, reason: "partial", neededW: 1, neededH: 1 };
      }

      ch.lootItems.splice(idx, 1);
    } else if (entry.kind === "potion") {
      if (p.potions < Config.POTION_CHARGES && !hasExplicitPos) {
        ch.lootItems.splice(idx, 1);
        p.potions = Math.min(Config.POTION_CHARGES, p.potions + (entry.amount || 1));
        Systems.Audio.playHeal();
        addFloatText(p.x, p.y - 28, "포션 +1", "#ff7287", 14, true);
      } else {
        // 가방 칸에 직접 드래그했거나 퀵슬롯이 가득 찬 경우 가방 지정 칸(또는 빈 칸)에 보관
        const potItem = Data.Items.createPotionItem();
        if (hasExplicitPos) {
          if (!Systems.CharacterAdapter.canPlaceItemAt(potItem, targetX, targetY)) {
            if (p.potions < Config.POTION_CHARGES) {
              ch.lootItems.splice(idx, 1);
              p.potions = Math.min(Config.POTION_CHARGES, p.potions + (entry.amount || 1));
              Systems.Audio.playHeal();
              addFloatText(p.x, p.y - 28, "포션 +1", "#ff7287", 14, true);
            } else {
              Systems.Audio.playHurt();
              addFloatText(p.x, p.y - 34, "해당 칸이 겹칩니다!", "#ff5c72", 13, true);
              return { ok: false, reason: "overlap", neededW: 1, neededH: 1 };
            }
          } else {
            const res = Systems.CharacterAdapter.grantLoot(potItem, targetX, targetY);
            if (!res || !res.ok) return { ok: false, reason: "overlap" };
            ch.lootItems.splice(idx, 1);
            world.stageLoot.push(potItem);
            Systems.Audio.playLoot();
            addFloatText(p.x, p.y - 28, "포션 가방 보관!", "#5ef28f", 13, true);
            Systems.UI.showBagNotif(true);
          }
        } else {
          if (!Systems.CharacterAdapter.canFitLoot(potItem)) {
            Systems.Audio.playHurt();
            addFloatText(p.x, p.y - 34, "가방 칸 부족! (1×1)", "#ff5c72", 14, true);
            return { ok: false, reason: "full", neededW: 1, neededH: 1 };
          }
          const res = Systems.CharacterAdapter.grantLoot(potItem);
          if (!res || !res.ok) return { ok: false, reason: "full" };
          ch.lootItems.splice(idx, 1);
          world.stageLoot.push(potItem);
          Systems.Audio.playLoot();
          addFloatText(p.x, p.y - 28, "포션 가방 보관!", "#5ef28f", 13, true);
          Systems.UI.showBagNotif(true);
        }
      }
    }

    if (ch.lootItems.length === 0) {
      cleanupEmptyGroundDrop(room, ch);
      world.activeChest = null;
      if (world.nearbyChest && world.nearbyChest.chestId === ch.id) {
        world.nearbyChest = null;
      }
      world.chestStatusMsg = "";
    }
    return { ok: true };
  }

  // 상자/바닥 전리품 내 골드를 버튼 한 번으로 가방(500G 스택)에 획득
  function takeAllRevealedGold(chestId = null) {
    if (!world) return { ok: false, amount: 0, remaining: 0 };
    const p = Systems.PlayerManager.getLocalPlayer();
    const room = getActiveRoom();
    if (!p || !room) return { ok: false, amount: 0, remaining: 0 };

    const ch = (chestId ? findLootContainerById(room, chestId) : null) || getActiveChestObject();
    if (!ch || !ch.opened || !Array.isArray(ch.lootItems)) return { ok: false, amount: 0, remaining: 0 };

    let totalAdded = 0;
    let totalRemaining = 0;
    const kept = [];

    ch.lootItems.forEach((it) => {
      if (!it || it.kind !== "gold") {
        kept.push(it);
        return;
      }
      const amt = Math.max(0, Math.round(it.amount || 0));
      if (amt <= 0) return;

      const res = Systems.CharacterAdapter.addGoldToBag(amt);
      if (res && res.added > 0) totalAdded += res.added;
      const rem = res ? res.remaining : amt;
      if (rem > 0) {
        totalRemaining += rem;
        it.amount = rem;
        it.name = `골드 주머니 (${rem}G)`;
        it.statLine = `가방 보관 (칸당 최대 500G)`;
        kept.push(it);
      }
    });

    ch.lootItems = kept;
    world.stageGoldEarned = Systems.CharacterAdapter.getBagGoldTotal();

    if (totalAdded > 0) {
      Systems.Audio.playLoot();
      addFloatText(p.x, p.y - 28, `+${totalAdded}G`, "#ffd866", 14, true);
      Systems.UI.showBagNotif(true);
    } else if (totalRemaining > 0) {
      Systems.Audio.playHurt();
      addFloatText(p.x, p.y - 34, "가방 칸 부족! (1×1)", "#ff5c72", 14, true);
    }

    if (ch.lootItems.length === 0) {
      cleanupEmptyGroundDrop(room, ch);
      world.activeChest = null;
      if (world.nearbyChest && world.nearbyChest.chestId === ch.id) {
        world.nearbyChest = null;
      }
      world.chestStatusMsg = "";
    }

    return {
      ok: totalAdded > 0,
      amount: totalAdded,
      remaining: totalRemaining,
      reason: totalAdded > 0 ? (totalRemaining > 0 ? "partial" : "ok") : "full",
      neededW: 1,
      neededH: 1
    };
  }

  // 플레이어 사망 시 던전에서 먹은 골드 & 가방 골드 칸 전부 손실
  function onPlayerDefeated() {
    if (!world) return 0;
    const lostBagGold = Systems.CharacterAdapter.clearBagGold ? Systems.CharacterAdapter.clearBagGold() : 0;
    if (typeof world.startGoldSnapshot === "number" && Systems.CharacterAdapter.setGold) {
      Systems.CharacterAdapter.setGold(world.startGoldSnapshot);
    }
    world.stageGoldEarned = 0;
    closeChestLoot();
    return lostBagGold;
  }

  // 가방 아이템 버리기: 상자/전리품 창이 열려 있으면 그 안으로 넣고, 아니면 바닥에 전리품으로 떨어뜨림 (사라지지 않음!)
  function dropItemFromBag(uid, preferredChestId = null) {
    if (!world) return { ok: false, reason: "던전 안에서만 버릴 수 있습니다." };
    const p = Systems.PlayerManager.getLocalPlayer();
    const room = getActiveRoom();
    if (!p || !room) return { ok: false, reason: "던전 안에서만 버릴 수 있습니다." };

    const bag = Systems.CharacterAdapter.getInventory ? Systems.CharacterAdapter.getInventory() : [];
    const target = bag.find((i) => i && i.uid === uid);
    if (!target) return { ok: false, reason: "아이템이 없습니다." };

    const openCh = (preferredChestId ? findLootContainerById(room, preferredChestId) : null) || getActiveChestObject();
    const entry = makeChestLootEntryFromItem(target, true);

    // 1. 상자(또는 전리품) 창이 열려 있고 공간이 있으면 상자 안에 넣기
    if (openCh && openCh.opened && addEntryToContainer(openCh, entry)) {
      const removed = Systems.CharacterAdapter.removeLoot(uid);
      if (!removed) {
        openCh.lootItems = openCh.lootItems.filter((it) => it.id !== entry.id);
        return { ok: false, reason: "제거 실패" };
      }
      const sIdx = world.stageLoot.findIndex((it) => it && it.uid === uid);
      if (sIdx !== -1) world.stageLoot.splice(sIdx, 1);
      world.stageGoldEarned = Systems.CharacterAdapter.getBagGoldTotal();
      Systems.Audio.playHit();
      return { ok: true, destination: openCh.isGroundDrop ? "ground" : "chest", item: removed };
    }

    // 2. 상자 창이 닫혀 있거나 상자 공간이 부족하면 바닥에 전리품 형태로 드롭 (절대 사라지지 않음!)
    const removed = Systems.CharacterAdapter.removeLoot(uid);
    if (!removed) return { ok: false, reason: "제거 실패" };
    const sIdx = world.stageLoot.findIndex((it) => it && it.uid === uid);
    if (sIdx !== -1) world.stageLoot.splice(sIdx, 1);

    const floorEntry = makeChestLootEntryFromItem(removed, true);
    spawnGroundLootPile(room, p.x, p.y + 18, [floorEntry], "바닥 전리품");
    world.stageGoldEarned = Systems.CharacterAdapter.getBagGoldTotal();
    Systems.Audio.playHit();
    addFloatText(p.x, p.y - 26, `${removed.name} 바닥에 버림`, "#ffd58a", 12, true);
    return { ok: true, destination: "ground", item: removed };
  }

  // 장착 중인 장비도 바로 버리기 지원 (열린 상자 또는 바닥 전리품으로 이동, 사라지지 않음)
  function dropItemFromEquipped(slotKey) {
    if (!world) return { ok: false, reason: "던전 안에서만 버릴 수 있습니다." };
    const p = Systems.PlayerManager.getLocalPlayer();
    const room = getActiveRoom();
    if (!p || !room) return { ok: false, reason: "던전 안에서만 버릴 수 있습니다." };

    const eq = Systems.CharacterAdapter.getEquipment ? Systems.CharacterAdapter.getEquipment() : {};
    const target = eq[slotKey];
    if (!target) return { ok: false, reason: "장착된 장비가 없습니다." };

    const removed = Systems.CharacterAdapter.removeEquippedSlot ? Systems.CharacterAdapter.removeEquippedSlot(slotKey) : null;
    if (!removed) return { ok: false, reason: "해제 실패" };
    syncHeroStatsFromStorage();

    const openCh = getActiveChestObject();
    const entry = makeChestLootEntryFromItem(removed, true);
    if (openCh && openCh.opened && addEntryToContainer(openCh, entry)) {
      Systems.Audio.playHit();
      return { ok: true, destination: openCh.isGroundDrop ? "ground" : "chest", item: removed };
    }

    spawnGroundLootPile(room, p.x, p.y + 18, [entry], "바닥 전리품");
    Systems.Audio.playHit();
    addFloatText(p.x, p.y - 26, `${removed.name} 바닥에 버림`, "#ffd58a", 12, true);
    return { ok: true, destination: "ground", item: removed };
  }

  function putBagItemToChest(chestId, uid, targetX = null, targetY = null) {
    if (typeof targetX !== "number" || typeof targetY !== "number") {
      return dropItemFromBag(uid, chestId);
    }
    if (!world) return { ok: false, reason: "no_world" };
    const p = Systems.PlayerManager.getLocalPlayer();
    const room = getActiveRoom();
    if (!p || !room) return { ok: false, reason: "no_room" };
    const ch = findLootContainerById(room, chestId) || getActiveChestObject();
    if (!ch || !ch.opened) return { ok: false, reason: "no_chest" };

    const bag = Systems.CharacterAdapter.getInventory ? Systems.CharacterAdapter.getInventory() : [];
    const target = bag.find((i) => i && i.uid === uid);
    if (!target) return { ok: false, reason: "no_item" };

    const sz = Data.Items.getItemGridSize(target);
    const { cols, rows } = getChestGridDims(ch);
    const grid = buildChestOccupancy(ch.lootItems || [], cols, rows);
    if (!canPlaceInChest(grid, targetX, targetY, sz.w, sz.h, cols, rows)) {
      Systems.Audio.playHurt();
      addFloatText(p.x, p.y - 32, "해당 칸이 겹칩니다!", "#ff5c72", 13, true);
      return { ok: false, reason: "overlap" };
    }

    const removed = Systems.CharacterAdapter.removeLoot(uid);
    if (!removed) return { ok: false, reason: "remove_fail" };
    const sIdx = world.stageLoot.findIndex((it) => it && it.uid === uid);
    if (sIdx !== -1) world.stageLoot.splice(sIdx, 1);

    const entry = makeChestLootEntryFromItem(removed, true);
    entry.gridX = targetX;
    entry.gridY = targetY;
    if (!Array.isArray(ch.lootItems)) ch.lootItems = [];
    ch.lootItems.push(entry);
    world.stageGoldEarned = Systems.CharacterAdapter.getBagGoldTotal();
    Systems.Audio.playHit();
    return { ok: true, destination: ch.isGroundDrop ? "ground" : "chest", item: removed };
  }

  function equipBagItemFromChest(uid) {
    if (!world) return { ok: false };
    const res = Systems.Storage.equipItem(uid);
    if (!res || !res.ok) {
      const p = Systems.PlayerManager.getLocalPlayer();
      Systems.Audio.playHurt();
      if (p) addFloatText(p.x, p.y - 32, (res && res.reason) || "교체 공간 부족!", "#ff5c72", 13, true);
      return res || { ok: false };
    }
    Systems.Audio.playLoot();
    syncHeroStatsFromStorage();
    return { ok: true };
  }

  function closeChestLoot() {
    if (!world) return;
    resetCurrentChestReveal(null);
    world.lootChannel = null;
    world.activeChest = null;
    world.chestStatusMsg = "";
    world.chestStatusTimer = 0;
  }

  function updateChestReveal(room, p, dt) {
    if (!world) return;
    if (world.chestStatusTimer > 0) {
      world.chestStatusTimer -= dt;
      if (world.chestStatusTimer <= 0) {
        world.chestStatusMsg = "";
      }
    }

    if (!world.activeChest) return;

    if (world.activeChest.roomId !== room.id) {
      closeChestLoot();
      return;
    }

    const openCh = findLootContainerById(room, world.activeChest.chestId);
    const closeRange = (Config.LOOT_CHANNEL && Config.LOOT_CHANNEL.CLOSE_RANGE) || 155;
    if (!openCh || Utils.dist(p.x, p.y, openCh.x, openCh.y) > closeRange) {
      closeChestLoot();
      return;
    }

    if (!Array.isArray(openCh.lootItems) || openCh.lootItems.length === 0) {
      cleanupEmptyGroundDrop(room, openCh);
      closeChestLoot();
      return;
    }

    const nextEntry = openCh.lootItems.find((it) => !it.revealed);
    if (!nextEntry) return;

    const rarityTime = Data.Items.getLootChannelTime ? Data.Items.getLootChannelTime(nextEntry.rarity || "common") : 0.8;
    const dur = Math.max(0.1, rarityTime || nextEntry.revealDuration || nextEntry.channelTime || 0.8);
    nextEntry.revealDuration = dur;
    nextEntry.revealElapsed = (nextEntry.revealElapsed || 0) + dt;

    if (nextEntry.revealElapsed >= dur) {
      nextEntry.revealElapsed = dur;
      nextEntry.revealed = true;
      Systems.Audio.playLoot();
    }
  }

  function updateRoomChestsAndDrops(room, p, dt, isMoving) {
    if (world.fullBagToastCd > 0) world.fullBagToastCd = Math.max(0, world.fullBagToastCd - dt);

    const interactRange = (Config.LOOT_CHANNEL && Config.LOOT_CHANNEL.INTERACT_RANGE) || 96;
    let closestContainer = null;
    let closestDist = Infinity;

    // 1. 보물상자 탐색
    (room.chests || []).forEach((ch) => {
      ch.pulse += dt * 3;
      if (ch.locked) return;
      const hasRemainingLoot = !ch.opened || (Array.isArray(ch.lootItems) && ch.lootItems.length > 0);
      if (!hasRemainingLoot) return;

      const dist = Utils.dist(p.x, p.y, ch.x, ch.y);
      const triggerRange = Math.max(ch.radius + p.radius + 28, interactRange);
      if (dist <= triggerRange && dist < closestDist) {
        closestDist = dist;
        closestContainer = ch;
      }
    });

    // 2. 바닥 전리품(몬스터 드롭 & 플레이어가 버린 아이템) — 자동 획득 없음!
    room.drops = (room.drops || []).filter((d) => d && d.isGroundDrop && Array.isArray(d.lootItems) && d.lootItems.length > 0);
    room.drops.forEach((pile) => {
      pile.pulse = (pile.pulse || 0) + dt * 3.2;
      const dist = Utils.dist(p.x, p.y, pile.x, pile.y);
      const triggerRange = Math.max((pile.radius || 24) + p.radius + 28, interactRange);
      if (dist <= triggerRange && dist < closestDist) {
        closestDist = dist;
        closestContainer = pile;
      }
    });

    world.nearbyChest = closestContainer ? { roomId: room.id, chestId: closestContainer.id } : null;

    updateChestReveal(room, p, dt);
  }

  function compactLife(arr) {
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].life > 0) arr[w++] = arr[i];
    }
    arr.length = w;
  }

  function updateEffects(dt) {
    const pts = world.particles;
    if (pts.length) {
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.94; pt.vy *= 0.94; pt.life -= dt;
      }
      compactLife(pts);
    }

    const fts = world.floatTexts;
    if (fts.length) {
      for (let i = 0; i < fts.length; i++) {
        fts[i].y += fts[i].vy * dt; fts[i].life -= dt;
      }
      compactLife(fts);
    }

    const sws = world.shockwaves;
    if (sws.length) {
      for (let i = 0; i < sws.length; i++) {
        const s = sws[i];
        s.life -= dt;
        s.r = Utils.lerp(16, s.maxR, 1 - s.life / s.maxLife);
      }
      compactLife(sws);
    }

    const lts = world.lightningArcs;
    if (lts.length) {
      for (let i = 0; i < lts.length; i++) lts[i].life -= dt;
      compactLife(lts);
    }

    if (world.slashArcs && world.slashArcs.length) {
      const lp = Systems.PlayerManager.getLocalPlayer();
      const sas = world.slashArcs;
      for (let i = 0; i < sas.length; i++) {
        sas[i].life -= dt;
        if (lp) { sas[i].x = lp.x; sas[i].y = lp.y; }
      }
      compactLife(sas);
    }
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

  return {
    createWorld,
    getWorld,
    getActiveRoom,
    getActiveChestObject,
    getNearbyChestObject,
    getActiveRevealState,
    openChestLoot,
    tryTapWorldLoot,
    canPlaceInChestContainer,
    moveChestLootEntry,
    takeChestLoot,
    takeAllRevealedGold,
    onPlayerDefeated,
    dropItemFromBag,
    dropItemFromEquipped,
    putBagItemToChest,
    equipBagItemFromChest,
    closeChestLoot,
    syncHeroStatsFromStorage,
    onEnterRoom,
    update,
    useSkillSlot,
    useDash,
    usePotion,
    useBagPotion
  };
})();
