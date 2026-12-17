/**
 * 던전 맵 & 방 연결 / 포탈 시스템
 * - 1층 진입 시 시작방 → 전투방들 → 보물방 → 보스방 그래프를 절차적 생성
 */
window.Abyss.Systems.Dungeon = (function () {
  const { Utils, Config } = window.Abyss;

  const DIRS = [
    { key: "N", dx: 0, dy: -1, opp: "S" },
    { key: "S", dx: 0, dy: 1,  opp: "N" },
    { key: "W", dx: -1, dy: 0, opp: "E" },
    { key: "E", dx: 1, dy: 0,  opp: "W" }
  ];

  let currentDungeon = null;

  function generate(stageData) {
    const targetCount = stageData.roomCount || 6;
    const rooms = new Map();

    const makeKey = (x, y) => `${x},${y}`;
    const startRoom = {
      x: 0,
      y: 0,
      key: "0,0",
      type: "start", // start | combat | treasure | boss
      cleared: false,
      visited: true,
      chestOpened: false,
      doors: {},
      dist: 0
    };
    rooms.set(startRoom.key, startRoom);

    const coords = [startRoom];
    let guard = 0;

    while (rooms.size < targetCount && guard < 200) {
      guard++;
      const base = Utils.pick(coords);
      const dir = Utils.pick(DIRS);
      const nx = base.x + dir.dx;
      const ny = base.y + dir.dy;
      const nKey = makeKey(nx, ny);

      if (!rooms.has(nKey)) {
        const room = {
          x: nx,
          y: ny,
          key: nKey,
          type: "combat",
          cleared: false,
          visited: false,
          chestOpened: false,
          doors: {},
          dist: base.dist + 1
        };
        rooms.set(nKey, room);
        coords.push(room);
      }
    }

    // 인접 방끼리 문/포탈 연결
    rooms.forEach((room) => {
      DIRS.forEach((d) => {
        const neighbor = rooms.get(makeKey(room.x + d.dx, room.y + d.dy));
        if (neighbor) {
          room.doors[d.key] = neighbor.key;
        }
      });
    });

    // BFS로 시작방 기준 최단 거리 계산
    const queue = [startRoom];
    const visitedDist = new Set([startRoom.key]);
    startRoom.dist = 0;
    while (queue.length) {
      const cur = queue.shift();
      Object.values(cur.doors).forEach((nKey) => {
        if (!visitedDist.has(nKey)) {
          visitedDist.add(nKey);
          const nr = rooms.get(nKey);
          nr.dist = cur.dist + 1;
          queue.push(nr);
        }
      });
    }

    // 가장 먼 방을 보스방으로 지정
    const nonStart = Array.from(rooms.values()).filter((r) => r.key !== startRoom.key);
    nonStart.sort((a, b) => b.dist - a.dist);
    const bossRoom = nonStart[0];
    bossRoom.type = "boss";

    // 두 번째로 먼(또는 막다른) 방 중 하나를 보물방으로 지정
    const treasureCandidates = nonStart.slice(1);
    if (treasureCandidates.length > 0) {
      const deadEnd = treasureCandidates.find((r) => Object.keys(r.doors).length === 1);
      const chosen = deadEnd || treasureCandidates[0];
      chosen.type = "treasure";
    }

    // 시작방은 가벼운 첫 전투방 역할 (적 처치 후 포탈 오픈)
    startRoom.type = "start";

    currentDungeon = {
      stage: stageData,
      rooms,
      currentKey: startRoom.key,
      bossKey: bossRoom.key
    };

    return currentDungeon;
  }

  function getDungeon() {
    return currentDungeon;
  }

  function getCurrentRoom() {
    if (!currentDungeon) return null;
    return currentDungeon.rooms.get(currentDungeon.currentKey);
  }

  function getPortalPositions(room) {
    const { CX, CY, PORTAL_DIST } = Config.ARENA;
    const map = {
      N: { x: CX, y: CY - PORTAL_DIST, dir: "N", label: "북" },
      S: { x: CX, y: CY + PORTAL_DIST, dir: "S", label: "남" },
      W: { x: CX - PORTAL_DIST, y: CY, dir: "W", label: "서" },
      E: { x: CX + PORTAL_DIST, y: CY, dir: "E", label: "동" }
    };
    const portals = [];
    Object.entries(room.doors).forEach(([dirKey, targetKey]) => {
      const targetRoom = currentDungeon.rooms.get(targetKey);
      portals.push({
        ...map[dirKey],
        targetKey,
        targetType: targetRoom.type,
        targetCleared: targetRoom.cleared
      });
    });
    return portals;
  }

  function moveThroughPortal(dirKey) {
    const cur = getCurrentRoom();
    if (!cur || !cur.doors[dirKey]) return null;
    const nextKey = cur.doors[dirKey];
    currentDungeon.currentKey = nextKey;
    const nextRoom = currentDungeon.rooms.get(nextKey);
    nextRoom.visited = true;
    const opp = DIRS.find((d) => d.key === dirKey).opp;
    return { room: nextRoom, enteredFrom: opp };
  }

  // 자동전투가 미탐험/보스방 방향으로 이동할 포탈 방향 계산
  function findNextObjectiveDir() {
    const cur = getCurrentRoom();
    if (!cur) return null;
    const rooms = currentDungeon.rooms;

    // BFS로 가장 가까운 (미클리어 일반방 > 미개봉 보물방 > 보스방) 탐색
    const findPathTo = (predicate) => {
      const q = [{ key: cur.key, firstDir: null }];
      const seen = new Set([cur.key]);
      while (q.length) {
        const node = q.shift();
        const r = rooms.get(node.key);
        if (node.key !== cur.key && predicate(r)) {
          return node.firstDir;
        }
        for (const [dKey, nKey] of Object.entries(r.doors)) {
          if (!seen.has(nKey)) {
            seen.add(nKey);
            q.push({ key: nKey, firstDir: node.firstDir || dKey });
          }
        }
      }
      return null;
    };

    return (
      findPathTo((r) => r.type === "treasure" && !r.chestOpened) ||
      findPathTo((r) => r.type !== "boss" && !r.cleared) ||
      findPathTo((r) => r.type === "boss" && !r.cleared)
    );
  }

  function getProgressCounts() {
    if (!currentDungeon) return { cleared: 0, total: 0 };
    let cleared = 0;
    currentDungeon.rooms.forEach((r) => {
      if (r.cleared) cleared++;
    });
    return { cleared, total: currentDungeon.rooms.size };
  }

  return {
    generate,
    getDungeon,
    getCurrentRoom,
    getPortalPositions,
    moveThroughPortal,
    findNextObjectiveDir,
    getProgressCounts
  };
})();
