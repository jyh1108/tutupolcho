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
    const targetCount = stageData.roomCount || 5;
    const rooms = new Map();
    const makeKey = (x, y) => `${x},${y}`;

    const startRoom = {
      x: 0, y: 0, key: "0,0",
      type: "start", cleared: false, visited: true, chestOpened: false, doors: {}, dist: 0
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
          x: nx, y: ny, key: nKey,
          type: "combat", cleared: false, visited: false, chestOpened: false, doors: {}, dist: base.dist + 1
        };
        rooms.set(nKey, room);
        coords.push(room);
      }
    }

    rooms.forEach((room) => {
      DIRS.forEach((d) => {
        const neighbor = rooms.get(makeKey(room.x + d.dx, room.y + d.dy));
        if (neighbor) room.doors[d.key] = neighbor.key;
      });
    });

    const queue = [startRoom];
    const seen = new Set([startRoom.key]);
    while (queue.length) {
      const cur = queue.shift();
      Object.values(cur.doors).forEach((nk) => {
        if (!seen.has(nk)) {
          seen.add(nk);
          const nr = rooms.get(nk);
          nr.dist = cur.dist + 1;
          queue.push(nr);
        }
      });
    }

    const nonStart = Array.from(rooms.values()).filter((r) => r.key !== startRoom.key);
    nonStart.sort((a, b) => b.dist - a.dist);
    const bossRoom = nonStart[0];
    bossRoom.type = "boss";

    const treasureCandidates = nonStart.slice(1);
    if (treasureCandidates.length > 0) {
      const deadEnd = treasureCandidates.find((r) => Object.keys(r.doors).length === 1);
      (deadEnd || treasureCandidates[0]).type = "treasure";
    }

    currentDungeon = { stage: stageData, rooms, currentKey: startRoom.key, bossKey: bossRoom.key };
    return currentDungeon;
  }

  function getDungeon() { return currentDungeon; }
  function getCurrentRoom() { return currentDungeon ? currentDungeon.rooms.get(currentDungeon.currentKey) : null; }

  function getPortalPositions(room) {
    const { CX, CY, PORTAL_DIST } = Config.ARENA;
    const map = {
      N: { x: CX, y: CY - PORTAL_DIST, dir: "N" },
      S: { x: CX, y: CY + PORTAL_DIST, dir: "S" },
      W: { x: CX - PORTAL_DIST, y: CY, dir: "W" },
      E: { x: CX + PORTAL_DIST, y: CY, dir: "E" }
    };
    return Object.entries(room.doors).map(([dirKey, targetKey]) => {
      const targetRoom = currentDungeon.rooms.get(targetKey);
      return {
        ...map[dirKey],
        targetKey,
        targetType: targetRoom.type,
        targetCleared: targetRoom.cleared
      };
    });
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

  function getProgressCounts() {
    if (!currentDungeon) return { cleared: 0, total: 0 };
    let cleared = 0;
    currentDungeon.rooms.forEach((r) => { if (r.cleared) cleared++; });
    return { cleared, total: currentDungeon.rooms.size };
  }

  return { generate, getDungeon, getCurrentRoom, getPortalPositions, moveThroughPortal, getProgressCounts };
})();
