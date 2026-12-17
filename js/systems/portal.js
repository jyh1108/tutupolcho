/**
 * 포탈 & 채널링 이동 시스템
 * - 방 이동은 오직 포탈 채널링을 통해서만 가능
 * - 채널링 시간 = BASE_CHANNEL_TIME / player.portalSpeed
 * - 채널링 중 이동하거나 피격되면 즉시 취소됨
 */
window.Abyss.Systems.Portal = (function () {
  const { Utils, Config, Systems } = window.Abyss;

  function getPortalsForRoom(room) {
    const dungeon = Systems.Dungeon.getDungeon();
    if (!room || !dungeon) return [];
    const { CX, CY, PORTAL_DIST, PORTAL_RADIUS } = Config.ARENA;
    const coords = {
      N: { x: CX, y: CY - PORTAL_DIST, dir: "N", label: "북" },
      S: { x: CX, y: CY + PORTAL_DIST, dir: "S", label: "남" },
      W: { x: CX - PORTAL_DIST, y: CY, dir: "W", label: "서" },
      E: { x: CX + PORTAL_DIST, y: CY, dir: "E", label: "동" }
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

  function cancelChanneling(player, reason, onCancelCallback) {
    if (!player || !player.channeling || !player.channeling.active) return false;
    player.channeling.active = false;
    player.channeling.dir = null;
    player.channeling.targetRoomId = null;
    player.channeling.elapsed = 0;
    player.channeling.lastCancelReason = reason || "취소";
    player.channeling.cancelFeedbackTimer = 0.9;
    // 피격이나 이동 직후 즉시 재시작하지 않도록 짧은 재진입 대기
    player.channeling.cooldown = Math.max(player.channeling.cooldown, 0.35);
    if (onCancelCallback) onCancelCallback(reason);
    return true;
  }

  function getEntrySpawnPoint(enteredFromDir) {
    const { CX, CY, PORTAL_DIST } = Config.ARENA;
    const inward = PORTAL_DIST - 64; // 포탈 반경 바깥에 안전하게 도착
    if (enteredFromDir === "N") return { x: CX, y: CY - inward };
    if (enteredFromDir === "S") return { x: CX, y: CY + inward };
    if (enteredFromDir === "W") return { x: CX - inward, y: CY };
    if (enteredFromDir === "E") return { x: CX + inward, y: CY };
    return { x: CX, y: CY + 100 };
  }

  /**
   * 플레이어의 포탈 채널링 업데이트
   * @returns {object|null} 채널링 완료 시 { fromRoomId, toRoomId, dir, enteredFrom }
   */
  function updatePlayerPortal(player, room, dt, isMoving, hooks = {}) {
    if (!player || !room) return null;
    if (!player.channeling) player.channeling = createChannelState();

    const ch = player.channeling;
    if (ch.cooldown > 0) ch.cooldown = Math.max(0, ch.cooldown - dt);
    if (ch.cancelFeedbackTimer > 0) ch.cancelFeedbackTimer = Math.max(0, ch.cancelFeedbackTimer - dt);

    const portals = getPortalsForRoom(room);
    const touching = portals.find(
      (p) => Utils.dist(player.x, player.y, p.x, p.y) <= p.radius + player.radius * 0.55
    );

    if (ch.active) {
      // 채널링 중 이동하거나 포탈 범위를 벗어나거나 대시 중이면 즉시 취소
      if (isMoving || player.dashTimer > 0 || !touching || touching.dir !== ch.dir) {
        cancelChanneling(player, "이동", hooks.onCancel);
        return null;
      }

      ch.elapsed += dt;
      if (ch.elapsed >= ch.duration) {
        const fromRoomId = player.roomId;
        const toRoomId = ch.targetRoomId;
        const dir = ch.dir;
        const enteredFrom = Systems.Dungeon.getOppositeDir(dir);

        // 채널링 상태 초기화 및 이동 완료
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

    // 채널링 시작 조건: 쿨타임이 끝났고, 포탈 위에 있으며, 멈춰 있을 때 시작
    if (touching && ch.cooldown <= 0 && !isMoving && player.dashTimer <= 0) {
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
