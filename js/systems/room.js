/**
 * 독립 방(Room) 상태 관리 모듈
 * - 각 방은 (0, 0) 중심의 넓은 원형 던전 챔버(RADIUS 520) 좌표계 사용
 * - 방마다 몬스터·보스·상자(잠김/해제/열림)·드롭이 독립 저장되며 클리어 방은 리스폰되지 않음
 */
window.Abyss.Systems.Room = (function () {
  const { Utils, Config, Data } = window.Abyss;

  function makeRoomId(x, y) {
    return `${x},${y}`;
  }

  function createRoom(x, y, options = {}) {
    return {
      id: makeRoomId(x, y),
      key: makeRoomId(x, y),
      x,
      y,
      type: options.type || "normal", // spawn | normal | elite | boss
      doors: {},
      visited: !!options.visited,
      cleared: false,
      populated: false,
      hasElite: false,
      enemies: [],
      boss: null,
      chests: [],
      drops: []
    };
  }

  function populateRoom(room, stageData) {
    if (room.populated) return room;
    room.populated = true;

    const { CX, CY, HALF_W, HALF_H } = Config.ARENA;
    const hw = HALF_W || 510;
    const hh = HALF_H || 350;
    const scale = stageData.enemyScale || 1.0;

    if (room.type === "boss") {
      const bossKey = stageData.bossKey || "lich";
      const b = Data.Monsters.BOSSES[bossKey] || Data.Monsters.BOSSES.lich;
      room.boss = {
        id: "boss_" + Utils.uid(),
        archetype: b.archetype,
        name: b.name,
        x: CX,
        y: CY - 85,
        hp: Math.round(b.hp * scale),
        maxHp: Math.round(b.hp * scale),
        atk: Math.round(b.atk * scale),
        contactDmg: Math.round(b.contactDmg * scale),
        speed: b.speed,
        radius: b.radius,
        primaryColor: b.primaryColor,
        accentColor: b.accentColor,
        bulletColor: b.bulletColor,
        attackCd: b.attackCd,
        attackTimer: 1.3,
        hitFlash: 0,
        animTime: 0
      };
      room.chests.push(createChest(CX, CY - 220, "boss"));
      room.cleared = false;
      updateChestLocks(room);
      return room;
    }

    const count = room.type === "spawn" ? 3 : Utils.randInt(4, 6);
    const pool = Data.Monsters.BASIC_POOL;

    for (let i = 0; i < count; i++) {
      const typeKey = Utils.pick(pool);
      const ang = (Math.PI * 2 * i) / count + Utils.rand(-0.35, 0.35);
      const minD = room.type === "spawn" ? 185 : 105;
      const distX = Utils.rand(minD, hw - 125);
      const distY = Utils.rand(minD * 0.72, hh - 95);
      const ex = Utils.clamp(CX + Math.cos(ang) * distX, CX - hw + 105, CX + hw - 105);
      const ey = Utils.clamp(CY + Math.sin(ang) * distY, CY - hh + 85, CY + hh - 85);
      room.enemies.push(createMonsterInstance(typeKey, ex, ey, scale, false));
    }

    // 엘리트 몬스터 1마리 추가 (비네임드, 좋은 템 확정 드랍 없음, 체력과 패턴만 강화)
    if (room.type === "elite") {
      room.hasElite = true;
      const eliteKey = Utils.pick(Data.Monsters.ELITE_CANDIDATES);
      const ex = CX + Utils.rand(-95, 95);
      const ey = CY - Utils.rand(60, 160);
      room.enemies.push(createMonsterInstance(eliteKey, ex, ey, scale, true));
    }

    // 방별 상자 배치 (몬스터 전부 처치해야 잠금 해제)
    const chestRoll = Math.random();
    if (room.type === "elite" || chestRoll < Config.DUNGEON.CHEST_ROOM_CHANCE) {
      room.chests.push(createChest(CX + Utils.rand(-140, 140), CY + Utils.rand(-140, 100), "normal"));
      if (room.type === "elite" && Math.random() < Config.DUNGEON.DOUBLE_CHEST_CHANCE) {
        room.chests.push(createChest(CX + Utils.rand(-190, 190), CY + Utils.rand(-180, 140), "normal"));
      }
    }

    room.cleared = room.enemies.length === 0 && !room.boss;
    updateChestLocks(room);
    return room;
  }

  function createMonsterInstance(typeKey, x, y, scale, isElite) {
    const base = Data.Monsters.TYPES[typeKey];
    const mod = Data.Monsters.ELITE_MODIFIER;
    const hpMult = isElite ? mod.hpMult : 1;
    const atkMult = isElite ? mod.atkMult : 1;
    const contactMult = isElite ? mod.contactMult : 1;
    const radMult = isElite ? mod.radiusMult : 1;
    const spMult = isElite ? mod.speedMult : 1;
    const cdMult = isElite ? mod.fireCdMult : 1;
    const goldMult = isElite ? mod.goldMult : 1;

    let spriteKey = base.spriteKey || null;
    let bulletColor = base.bulletColor;
    if (Array.isArray(base.spriteKeys) && base.spriteKeys.length > 0) {
      spriteKey = isElite ? "slime_lava" : Utils.pick(base.spriteKeys);
      if (spriteKey === "slime_green") bulletColor = "#63ff6b";
      else if (spriteKey === "slime_purple") bulletColor = "#c85cff";
      else if (spriteKey === "slime_lava") bulletColor = "#ff6a2b";
    }

    const finalFireCd = base.fireCd * cdMult;

    return {
      id: Utils.uid(),
      typeKey: base.id,
      spriteKey,
      name: isElite ? mod.prefix + base.name : base.name,
      behavior: base.behavior,
      isElite: !!isElite,
      x,
      y,
      hp: Math.round(base.hp * scale * hpMult),
      maxHp: Math.round(base.hp * scale * hpMult),
      atk: Math.round(base.atk * scale * atkMult),
      contactDmg: Math.round(base.contactDmg * scale * contactMult),
      speed: base.speed * spMult,
      radius: Math.round(base.radius * radMult),
      preferredDist: base.preferredDist,
      fireCd: finalFireCd,
      fireTimer: Utils.rand(1.2, finalFireCd),
      bulletColor,
      bulletSpeed: base.bulletSpeed,
      primaryColor: base.primaryColor,
      accentColor: base.accentColor,
      gold: Math.round(base.gold * scale * goldMult),
      animPhase: Utils.rand(0, Math.PI * 2),
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      hitFlash: 0
    };
  }

  function createChest(x, y, tier) {
    return {
      id: "chest_" + Utils.uid(),
      x,
      y,
      radius: 28,
      tier: tier || "normal",
      locked: true,
      opened: false,
      lootGenerated: false,
      lootItems: [],
      autoOpenCooldown: 0,
      dismissed: false,
      pulse: Utils.rand(0, Math.PI * 2)
    };
  }

  function hasLivingMonsters(room) {
    if (!room) return false;
    return room.enemies.length > 0 || !!room.boss;
  }

  function updateChestLocks(room) {
    if (!room) return false;
    const alive = hasLivingMonsters(room);
    let newlyCleared = false;
    if (!alive && !room.cleared) {
      room.cleared = true;
      newlyCleared = true;
    }
    room.chests.forEach((ch) => {
      if (!ch.opened) ch.locked = alive;
    });
    return newlyCleared;
  }

  function offsetRoomContents(room, dx, dy) {
    if (!room || (dx === 0 && dy === 0)) return;
    room.enemies.forEach((e) => { e.x += dx; e.y += dy; });
    if (room.boss) { room.boss.x += dx; room.boss.y += dy; }
    room.chests.forEach((c) => { c.x += dx; c.y += dy; });
    room.drops.forEach((d) => { d.x += dx; d.y += dy; });
  }

  return {
    makeRoomId,
    createRoom,
    populateRoom,
    hasLivingMonsters,
    updateChestLocks,
    offsetRoomContents
  };
})();
