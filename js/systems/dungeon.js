/**
 * 6x6 던전 맵 생성 및 관리 시스템
 * - 총 36개 독립 방(0,0 ~ 5,5) 생성
 * - 상하좌우 인접 방 포탈 연결
 * - 맵 전체에 보스방 1개만 배치
 * - 각 플레이어가 서로 다른 방에서 시작하도록 스폰 방 배정
 */
window.Abyss.Systems.Dungeon = (function () {
  const { Utils, Config, Systems } = window.Abyss;

  const DIRS = [
    { key: "N", dx: 0, dy: -1, opp: "S" },
    { key: "S", dx: 0, dy: 1,  opp: "N" },
    { key: "W", dx: -1, dy: 0, opp: "E" },
    { key: "E", dx: 1, dy: 0,  opp: "W" }
  ];

  let currentDungeon = null;

  function generate(stageData) {
    const width = stageData.gridWidth || Config.DUNGEON.GRID_WIDTH || 6;
    const height = stageData.gridHeight || Config.DUNGEON.GRID_HEIGHT || 6;
    const rooms = new Map();

    // 1. 6x6 전체 방 생성
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const room = Systems.Room.createRoom(x, y, { type: "normal" });
        rooms.set(room.id, room);
      }
    }

    // 2. 상하좌우 인접 포탈 연결
    rooms.forEach((room) => {
      DIRS.forEach((d) => {
        const nx = room.x + d.dx;
        const ny = room.y + d.dy;
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          room.doors[d.key] = Systems.Room.makeRoomId(nx, ny);
        }
      });
    });

    // 3. 보스방 1개 배치 (중앙 2x2 구역 중 1곳)
    const centerCandidates = [
      Systems.Room.makeRoomId(Math.floor(width / 2) - 1, Math.floor(height / 2) - 1),
      Systems.Room.makeRoomId(Math.floor(width / 2),     Math.floor(height / 2) - 1),
      Systems.Room.makeRoomId(Math.floor(width / 2) - 1, Math.floor(height / 2)),
      Systems.Room.makeRoomId(Math.floor(width / 2),     Math.floor(height / 2))
    ];
    const bossRoomId = Utils.pick(centerCandidates);
    const bossRoom = rooms.get(bossRoomId);
    bossRoom.type = "boss";

    // 4. 플레이어 스폰 방 후보(외곽 방들) 중 서로 다른 방 선택
    const outerRoomIds = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const isEdge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
        const id = Systems.Room.makeRoomId(x, y);
        if (isEdge && id !== bossRoomId) outerRoomIds.push(id);
      }
    }

    // 로컬 플레이어 스폰 방 + 더미 플레이어 스폰 방 (서로 다른 방 보장)
    const shuffledOuter = Utils.shuffle(outerRoomIds);
    const localSpawnId = shuffledOuter[0];
    const localRoom = rooms.get(localSpawnId);
    localRoom.type = "spawn";
    localRoom.visited = true;

    // 더미 플레이어는 로컬 플레이어와 2~4칸 떨어진 다른 외곽/인접 방에 스폰
    let dummySpawnId = shuffledOuter.find((id) => {
      if (id === localSpawnId || id === bossRoomId) return false;
      const r = rooms.get(id);
      const manhattan = Math.abs(r.x - localRoom.x) + Math.abs(r.y - localRoom.y);
      return manhattan >= 2 && manhattan <= 4;
    }) || shuffledOuter[1];

    const dummyRoom = rooms.get(dummySpawnId);
    dummyRoom.type = "spawn";

    // 5. 나머지 방 중 가끔 엘리트 방 지정
    rooms.forEach((room) => {
      if (room.type === "normal" && Math.random() < Config.DUNGEON.ELITE_ROOM_CHANCE) {
        room.type = "elite";
      }
    });

    // 6. 36개 방 모두 독립 몬스터/상자 초기 배치 (방마다 영구 유지)
    rooms.forEach((room) => {
      Systems.Room.populateRoom(room, stageData);
    });

    currentDungeon = {
      stage: stageData,
      width,
      height,
      rooms,
      bossRoomId,
      spawnRoomIds: [localSpawnId, dummySpawnId],
      currentKey: localSpawnId
    };

    return currentDungeon;
  }

  function getDungeon() {
    return currentDungeon;
  }

  function getRoom(roomId) {
    if (!currentDungeon) return null;
    return currentDungeon.rooms.get(roomId) || null;
  }

  function getCurrentRoom() {
    if (!currentDungeon) return null;
    return currentDungeon.rooms.get(currentDungeon.currentKey) || null;
  }

  function setCurrentRoomId(roomId) {
    if (!currentDungeon || !currentDungeon.rooms.has(roomId)) return null;
    currentDungeon.currentKey = roomId;
    const room = currentDungeon.rooms.get(roomId);
    room.visited = true;
    return room;
  }

  function getOppositeDir(dirKey) {
    const d = DIRS.find((item) => item.key === dirKey);
    return d ? d.opp : null;
  }

  function getProgressCounts() {
    if (!currentDungeon) return { cleared: 0, total: 0 };
    let cleared = 0;
    currentDungeon.rooms.forEach((r) => {
      if (r.cleared) cleared++;
    });
    return { cleared, total: currentDungeon.rooms.size };
  }

  function offsetAllRooms(dx, dy) {
    if (!currentDungeon || (dx === 0 && dy === 0)) return;
    currentDungeon.rooms.forEach((room) => {
      Systems.Room.offsetRoomContents(room, dx, dy);
    });
  }

  return {
    DIRS,
    generate,
    getDungeon,
    getRoom,
    getCurrentRoom,
    setCurrentRoomId,
    getOppositeDir,
    getProgressCounts,
    offsetAllRooms
  };
})();
