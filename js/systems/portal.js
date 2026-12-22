/**
 * 포탈 & 채널링 이동 시스템 (v3.1)
 * - 방 이동은 오직 포탈 채널링을 통해서만 가능
 * - 채널링 시간 = BASE_CHANNEL_TIME / player.portalSpeed
 * - 이동하거나 피격되어도 포탈 채널링은 끊기지 않음 (Config.PORTAL 플래그로 제어 가능)
 */
window.Abyss.Systems.Portal = (function () {
  const { Utils, Config, Systems } = window.Abyss;

  function getPortalsForRoom(room) {
    const dungeon = Systems.Dungeon.getDungeon();
    if (!room || !dungeon) return [];
    const { CX, CY, PORTAL_X, PORTAL_Y, PORTAL_DIST, PORTAL_RADIUS } = Config.ARENA;
    const px = PORTAL_X || PORTAL_DIST;
    const py = PORTAL_Y || PORTAL_DIST;
    const coords = {
      N: { x: CX, y: CY - py, dir: "N", label: "북" },
      S: { x: CX, y: CY + py, dir: "S", label: "남" },
      W: { x: CX - px, y: CY, dir: "W", label: "서" },
      E: { x: CX + px, y: CY, dir: "E", label: "동" }
    };

    return Object.entries(room.doors).map(([dirKey, targetRoomId]) => {
      const targetRoom = dungeon.rooms.get(targetRoomId);
      return {
        ...coords[dirKey],
        radius: PORTAL_RADIUS,
        targetRoomId,
        targetType: targetRoom ? targetRoom.type : "normal",
        targetVisited: targetRoom ? targetRoom.visited : false,
        targetCleared: targetRoom ? targetRoom.cleared : false
      };
    });
  }

  function getChannelDuration(player) {
    const pSpeed = Math.max(0.25, (player && player.portalSpeed) ? player.portalSpeed : 1.0);
    const raw = Config.PORTAL.BASE_CHANNEL_TIME / pSpeed;
    return Utils.clamp(raw, Config.PORTAL.MIN_CHANNEL_TIME, Config.PORTAL.MAX_CHANNEL_TIME);
  }

  function createChannelState() {
    return {
      active: false,
      dir: null,
      targetRoomId: null,
      portalX: 0,
      portalY: 0,
      elapsed: 0,
      duration: Config.PORTAL.BASE_CHANNEL_TIME,
      cooldown: 0,
      lastCancelReason: null,
      cancelFeedbackTimer: 0
    };
  }

  function cancelChanneling(player, reason, onCancelCallback, force = false) {
    if (!player || !player.channeling || !player.channeling.active) return false;
    if (!force) {
      if (reason === "피격" && !Config.PORTAL.CANCEL_ON_HIT) return false;
      if ((reason === "이동" || reason === "대시") && !Config.PORTAL.CANCEL_ON_MOVE) return false;
    }
    player.channeling.active = false;
    player.channeling.dir = null;
    player.channeling.targetRoomId = null;
    player.channeling.elapsed = 0;
    player.channeling.lastCancelReason = reason || "취소";
    player.channeling.cancelFeedbackTimer = 0.9;
    player.channeling.cooldown = Math.max(player.channeling.cooldown, 0.35);
    if (onCancelCallback) onCancelCallback(reason);
    return true;
  }

  function getEntrySpawnPoint(enteredFromDir) {
    const { CX, CY, PORTAL_X, PORTAL_Y, PORTAL_DIST } = Config.ARENA;
    const px = (PORTAL_X || PORTAL_DIST) - 102;
    const py = (PORTAL_Y || PORTAL_DIST) - 98;
    if (enteredFromDir === "N") return { x: CX, y: CY - py };
    if (enteredFromDir === "S") return { x: CX, y: CY + py };
    if (enteredFromDir === "W") return { x: CX - px, y: CY };
    if (enteredFromDir === "E") return { x: CX + px, y: CY };
    return { x: CX, y: CY + 110 };
  }

  /**
   * 플레이어의 포탈 채널링 업데이트
   * - 포탈에 닿으면 즉시 채널링 시작 (이동 중에도 시작 가능)
   * - 채널링 중 이동하거나 맞아도 끊기지 않고 완료 시 옆 방으로 이동
   */
  function updatePlayerPortal(player, room, dt, isMoving, hooks = {}) {
    if (!player || !room) return null;
    if (!player.channeling) player.channeling = createChannelState();

    const ch = player.channeling;
    if (ch.cooldown > 0) ch.cooldown = Math.max(0, ch.cooldown - dt);
    if (ch.cancelFeedbackTimer > 0) ch.cancelFeedbackTimer = Math.max(0, ch.cancelFeedbackTimer - dt);

    const portals = getPortalsForRoom(room);
    const touching = portals.find(
      (p) => Utils.dist(player.x, player.y, p.x, p.y) <= p.radius + player.radius * 0.45
    );

    if (ch.active) {
      if (Config.PORTAL.CANCEL_ON_MOVE && (isMoving || player.dashTimer > 0)) {
        cancelChanneling(player, "이동", hooks.onCancel, true);
        return null;
      }
      if (Config.PORTAL.CANCEL_ON_LEAVE && (!touching || touching.dir !== ch.dir)) {
        cancelChanneling(player, "이탈", hooks.onCancel, true);
        return null;
      }

      // 다른 방향 포탈을 밟으면 목적지 전환
      if (touching && touching.dir !== ch.dir && ch.cooldown <= 0) {
        ch.dir = touching.dir;
        ch.targetRoomId = touching.targetRoomId;
        ch.portalX = touching.x;
        ch.portalY = touching.y;
        ch.elapsed = 0;
        ch.duration = getChannelDuration(player);
        if (hooks.onStart) hooks.onStart(touching, ch.duration);
        return null;
      }

      ch.elapsed += dt;
      if (ch.elapsed >= ch.duration) {
        const fromRoomId = player.roomId;
        const toRoomId = ch.targetRoomId;
        const dir = ch.dir;
        const enteredFrom = Systems.Dungeon.getOppositeDir(dir);

        ch.active = false;
        ch.dir = null;
        ch.targetRoomId = null;
        ch.elapsed = 0;
        ch.cooldown = Config.PORTAL.REENTRY_LOCK;

        const spawn = getEntrySpawnPoint(enteredFrom);
        player.roomId = toRoomId;
        player.x = spawn.x;
        player.y = spawn.y;

        if (player.isLocal) {
          Systems.Dungeon.setCurrentRoomId(toRoomId);
        }
        return { fromRoomId, toRoomId, dir, enteredFrom };
      }
      return null;
    }

    // 채널링 시작: 포탈에 닿으면 바로 채널링 개시 (이동 중에도 끊기지 않음)
    if (touching && ch.cooldown <= 0) {
      ch.active = true;
      ch.dir = touching.dir;
      ch.targetRoomId = touching.targetRoomId;
      ch.portalX = touching.x;
      ch.portalY = touching.y;
      ch.elapsed = 0;
      ch.duration = getChannelDuration(player);
      if (hooks.onStart) hooks.onStart(touching, ch.duration);
    }

    return null;
  }

  return {
    getPortalsForRoom,
    getChannelDuration,
    createChannelState,
    cancelChanneling,
    getEntrySpawnPoint,
    updatePlayerPortal
  };
})();
