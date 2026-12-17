/**
 * 독립 방(Room) 상태 관리 모듈
 * - 각 방은 자체 몬스터 배열, 보스, 상자 상태(잠김/해제/열림), 드롭, 클리어 여부를 보유
 * - 한 번 클리어한 방은 다시 입장해도 몬스터가 절대 되살아나지 않음
 * - 상자는 그 방의 몬스터(및 보스)를 전부 잡아야만 잠금이 풀림
 */
window.Abyss.Systems.Room = (function () {
  const { Utils, Config, Data } = window.Abyss;

  function makeRoomId(x, y) {
    return `${x},${y}`;
  }

  function createRoom(x, y, options = {}) {
    return {
      id: makeRoomId(x, y),
      key: makeRoomId(x, y), // 하위 호환
      x,
      y,
      type: options.type || "normal", // spawn | normal | elite | boss
      doors: {}, // { N: "x,y", S: ..., W: ..., E: ... }
      visited: !!options.visited,
      cleared: false,
      populated: false,
      hasElite: false,
      enemies: [],
      boss: null,
      chests: [], // [{ id, x, y, radius, locked, opened, tier, pulse }]
      drops: []   // 방 바닥에 남아있는 드롭 아이템/골드
    };
  }

  // 방 최초 초기화 (던전 생성 시 한 번만 배치되어 방마다 독립 유지)
  function populateRoom(room, stageData) {
    if (room.populated) return room;
    room.populated = true;

    const { CX, CY } = Config.ARENA;
    const scale = stageData.enemyScale || 1.0;

    if (room.type === "boss") {
      const bossKey = stageData.bossKey || "lich";
      const b = Data.Monsters.BOSSES[bossKey] || Data.Monsters.BOSSES.lich;
      room.boss = {
        id: "boss_" + Utils.uid(),
        archetype: b.archetype,
        name: b.name,
        x: CX,
        y: CY - 55,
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
      // 보스방 상자 1개 (보스 처치 전까지 잠금)
      room.chests.push(createChest(CX, CY - 135, "boss"));
      room.cleared = false;
      updateChestLocks(room);
      return room;
    }

    // 스폰 방은 가벼운 경비 2~3마리, 일반/엘리트 방은 3~5마리 혼합 배치
    const count = room.type === "spawn" ? Utils.randInt(2, 3) : Utils.randInt(3, 5);
    const pool = Data.Monsters.BASIC_POOL;

    for (let i = 0; i < count; i++) {
      const typeKey = Utils.pick(pool);
      const ang = (Math.PI * 2 * i) / count + Utils.rand(-0.35, 0.35);
      const dist = room.type === "spawn" ? Utils.rand(95, 148) : Utils.rand(55, 145);
      const ex = CX + Math.cos(ang) * dist;
      const ey = CY + Math.sin(ang) * dist;
      room.enemies.push(createMonsterInstance(typeKey, ex, ey, scale, false));
    }

    // 가끔 엘리트 몬스터 1마리 추가 (비네임드, 좋은 템 확정 드랍 없음, 체력과 패턴만 강화)
    if (room.type === "elite") {
      room.hasElite = true;
      const eliteKey = Utils.pick(Data.Monsters.ELITE_CANDIDATES);
      const ex = CX + Utils.rand(-45, 45);
      const ey = CY - Utils.rand(25, 75);
      room.enemies.push(createMonsterInstance(eliteKey, ex, ey, scale, true));
    }

    // 방별 상자 배치 (몬스터 전부 처치해야 잠금 해제)
    const chestRoll = Math.random();
    if (room.type === "elite" || chestRoll < Config.DUNGEON.CHEST_ROOM_CHANCE) {
      room.chests.push(createChest(CX + Utils.rand(-55, 55), CY + Utils.rand(-55, 40), "normal"));
      if (room.type === "elite" && Math.random() < Config.DUNGEON.DOUBLE_CHEST_CHANCE) {
        room.chests.push(createChest(CX + Utils.rand(-75, 75), CY + Utils.rand(-75, 55), "normal"));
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

    return {
      id: Utils.uid(),
      typeKey: base.id,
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
      fireCd: base.fireCd * cdMult,
      fireTimer: Utils.rand(0.9, base.fireCd * cdMult + 0.8),
      bulletColor: base.bulletColor,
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
      radius: 26,
      tier: tier || "normal",
      locked: true,
      opened: false,
      pulse: Utils.rand(0, Math.PI * 2)
    };
  }

  function hasLivingMonsters(room) {
    if (!room) return false;
    return room.enemies.length > 0 || !!room.boss;
  }

  // 몬스터 상태에 맞춰 방 상자의 잠금 상태 동기화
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

  // 아레나 중앙 좌표 변경(세로/가로 회전) 시 방 내부 오브젝트 좌표 보정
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
