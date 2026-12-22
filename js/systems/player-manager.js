/**
 * 플레이어 배열 관리 시스템 (멀티플레이 PvP 확장 대비)
 * - 모든 플레이어를 players[] 배열로 관리하며 각 플레이어는 현재 방 ID(roomId)를 보유
 * - 1단계: 로컬 플레이어 1명 + 다른 방에서 시작하는 테스트용 더미 플레이어 1명
 */
window.Abyss.Systems.PlayerManager = (function () {
  const { Utils, Config, Data, Systems } = window.Abyss;

  let players = [];

  function createPlayer(config) {
    const cls = Data.Classes[config.classId] || Data.Classes.swordsman;
    const stats = config.stats;
    const { CX, CY } = Config.ARENA;

    return {
      id: config.id,
      name: config.name,
      isLocal: !!config.isLocal,
      isDummy: !!config.isDummy,
      classId: cls.id,
      lobbyClassId: config.lobbyClassId || (cls.id === "swordsman" ? "fighter" : (cls.id === "mage" ? "wizard" : "ranger")),
      isMoving: false,
      classData: cls,
      roomId: config.roomId,
      x: config.x !== undefined ? config.x : CX,
      y: config.y !== undefined ? config.y : CY + 135,
      facing: -Math.PI / 2,
      facingFlip: false,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      atk: stats.atk,
      def: stats.def,
      speed: stats.speed,
      portalSpeed: stats.portalSpeed || 1.0,
      critRate: stats.critRate,
      critMult: stats.critMult,
      fireInterval: stats.fireInterval,
      meleeRange: stats.meleeRange || (cls.baseStats && cls.baseStats.meleeRange) || 118,
      meleeArc: stats.meleeArc || (cls.baseStats && cls.baseStats.meleeArc) || 2.26,
      radius: stats.radius,
      shield: 0,
      fireTimer: 0,
      attackAnim: { active: false, timer: 0, duration: 0.24, angle: 0, dir: 1 },
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      invulnTimer: 0,
      afterimages: [],
      potions: Config.POTION_CHARGES,
      cooldowns: { slotQ: 0, slotE: 0, slotR: 0, dash: 0, potion: 0 },
      unlockedSkills: config.unlockedSkills || {},
      equippedSkills: config.equippedSkills || { ...cls.starterSkills },
      channeling: Systems.Portal.createChannelState(),
      dummyAi: config.isDummy ? { moveTimer: 1.5, dirX: 0, dirY: 0 } : null
    };
  }

  function initForDungeon(dungeon) {
    players = [];

    const profile = Systems.CharacterAdapter.getCharacterProfile();
    const localStats = Systems.CharacterAdapter.getCharacterStats();
    const localSpawnId = dungeon.spawnRoomIds[0];

    const lobbyProf = window.Abyss.Lobby && window.Abyss.Lobby.App
      ? window.Abyss.Lobby.App.getProfile()
      : null;
    const localLobbyClassId = (lobbyProf && lobbyProf.classId)
      || (profile.classId === "swordsman" ? "fighter" : (profile.classId === "mage" ? "wizard" : "ranger"));

    const localPlayer = createPlayer({
      id: profile.id || "player_local",
      name: profile.name,
      isLocal: true,
      isDummy: false,
      classId: profile.classId,
      lobbyClassId: localLobbyClassId,
      roomId: localSpawnId,
      x: Config.ARENA.CX,
      y: Config.ARENA.CY + 80,
      stats: localStats,
      unlockedSkills: Systems.CharacterAdapter.getUnlockedSkills(),
      equippedSkills: Systems.CharacterAdapter.getEquippedSkills()
    });
    players.push(localPlayer);

    const otherClasses = Object.keys(Data.Classes).filter((id) => id !== profile.classId);
    const dummyClassId = Utils.pick(otherClasses);
    const dummyCls = Data.Classes[dummyClassId];
    const dummyStats = Systems.CharacterAdapter.getCharacterStats(dummyClassId);
    const dummySpawnId = dungeon.spawnRoomIds[1];
    const dummyUnlocked = {};
    Object.values(dummyCls.starterSkills).forEach((sid) => { dummyUnlocked[sid] = 1; });

    const dummyPlayer = createPlayer({
      id: "player_dummy_1",
      name: `[더미] ${dummyCls.shortName}`,
      isLocal: false,
      isDummy: true,
      classId: dummyClassId,
      lobbyClassId: dummyClassId === "swordsman" ? "fighter" : (dummyClassId === "mage" ? "wizard" : (localLobbyClassId === "ranger" ? "rogue" : "ranger")),
      roomId: dummySpawnId,
      x: Config.ARENA.CX + 65,
      y: Config.ARENA.CY + 45,
      stats: dummyStats,
      unlockedSkills: dummyUnlocked,
      equippedSkills: { ...dummyCls.starterSkills }
    });
    players.push(dummyPlayer);

    return players;
  }

  function getPlayers() { return players; }
  function getLocalPlayer() { return players.find((p) => p.isLocal) || players[0] || null; }
  function getDummyPlayers() { return players.filter((p) => p.isDummy); }
  function getPlayersInRoom(roomId) { return players.filter((p) => p.roomId === roomId); }

  function syncLocalPlayerFromAdapter() {
    const p = getLocalPlayer();
    if (!p) return;
    const st = Systems.CharacterAdapter.getCharacterStats();
    const ratio = p.maxHp > 0 ? p.hp / p.maxHp : 1;
    p.maxHp = st.maxHp;
    p.atk = st.atk;
    p.def = st.def;
    p.speed = st.speed;
    p.portalSpeed = st.portalSpeed || 1.0;
    p.critRate = st.critRate;
    p.critMult = st.critMult;
    p.fireInterval = st.fireInterval;
    p.hp = Math.min(p.maxHp, Math.max(1, Math.round(p.maxHp * ratio)));
    p.unlockedSkills = Systems.CharacterAdapter.getUnlockedSkills();
    p.equippedSkills = Systems.CharacterAdapter.getEquippedSkills();
  }

  function updateDummies(dt, clampFn) {
    const { CX, CY } = Config.ARENA;
    players.forEach((p) => {
      if (!p.isDummy || p.hp <= 0) return;
      if (p.invulnTimer > 0) p.invulnTimer -= dt;
      const ai = p.dummyAi;
      ai.moveTimer -= dt;
      if (ai.moveTimer <= 0) {
        ai.moveTimer = Utils.rand(1.4, 2.8);
        if (Math.random() < 0.4) {
          ai.dirX = 0;
          ai.dirY = 0;
        } else {
          const ang = Utils.dist(p.x, p.y, CX, CY) > 220
            ? Utils.angle(p.x, p.y, CX, CY) + Utils.rand(-0.5, 0.5)
            : Utils.rand(0, Math.PI * 2);
          ai.dirX = Math.cos(ang);
          ai.dirY = Math.sin(ang);
        }
      }
      p.isMoving = (ai.dirX !== 0 || ai.dirY !== 0);
      if (p.isMoving) {
        p.x += ai.dirX * p.speed * 0.48 * dt;
        p.y += ai.dirY * p.speed * 0.48 * dt;
        p.facing = Math.atan2(ai.dirY, ai.dirX);
        p.facingFlip = ai.dirX < -0.1;
        if (clampFn) clampFn(p);
      }
    });
  }

  function offsetAllPlayers(dx, dy) {
    players.forEach((p) => {
      p.x += dx;
      p.y += dy;
      p.afterimages.forEach((a) => { a.x += dx; a.y += dy; });
    });
  }

  return {
    initForDungeon,
    getPlayers,
    getLocalPlayer,
    getDummyPlayers,
    getPlayersInRoom,
    syncLocalPlayerFromAdapter,
    updateDummies,
    offsetAllPlayers
  };
})();
