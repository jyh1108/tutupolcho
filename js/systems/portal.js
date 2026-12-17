/**
 * 포탈 & 채널링 이동 시스템 (v3.2)
 * - 방 이동은 오직 포탈 구역 내부에서 채널링을 완료해야 가능
 * - 채널링 시간 = BASE_CHANNEL_TIME / player.portalSpeed
 * - 포탈 구역 안에서 이동하거나 맞아도 끊기지 않지만, 포탈 구역 밖으로 나가면 즉시 취소됨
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
    player.channeling.cooldown = Math.max(player.channeling.cooldown, 0.25);
    if (onCancelCallback) onCancelCallback(reason);
    return true;
  }

  function getEntrySpawnPoint(enteredFromDir) {
    const { CX, CY, PORTAL_DIST, PORTAL_RADIUS } = Config.ARENA;
    // 도착 포탈 구역 바깥쪽 안전 지점에 스폰
    const inward = PORTAL_DIST - (PORTAL_RADIUS + 56);
    if (enteredFromDir === "N") return { x: CX, y: CY - inward };
    if (enteredFromDir === "S") return { x: CX, y: CY + inward };
    if (enteredFromDir === "W") return { x: CX - inward, y: CY };
    if (enteredFromDir === "E") return { x: CX + inward, y: CY };
    return { x: CX, y: CY + 120 };
  }

  /**
   * 플레이어의 포탈 채널링 업데이트
   * - 포탈 구역(원 반경 p.radius) 안에 들어가면 채널링 시작
   * - 구역 안에서 이동하거나 맞아도 유지되지만, 구역 밖으로 벗어나면 즉시 취소되어 포탈을 탈 수 없음
   */
  function updatePlayerPortal(player, room, dt, isMoving, hooks = {}) {
    if (!player || !room) return null;
    if (!player.channeling) player.channeling = createChannelState();

    const ch = player.channeling;
    if (ch.cooldown > 0) ch.cooldown = Math.max(0, ch.cooldown - dt);
    if (ch.cancelFeedbackTimer > 0) ch.cancelFeedbackTimer = Math.max(0, ch.cancelFeedbackTimer - dt);

    const portals = getPortalsForRoom(room);
    // 정확히 화면에 보이는 포탈 구역 원(p.radius) 내부에 있는지 판정
    const insidePortal = portals.find(
      (p) => Utils.dist(player.x, player.y, p.x, p.y) <= p.radius
    );

    if (ch.active) {
      // 1. 포탈 구역 밖으로 나가면 무조건 즉시 취소!
      if (Config.PORTAL.CANCEL_ON_LEAVE && (!insidePortal || insidePortal.dir !== ch.dir)) {
        cancelChanneling(player, "구역 이탈", hooks.onCancel, true);
        return null;
      }

      // 2. 옵션 플래그가 켜진 경우에만 이동 취소
      if (Config.PORTAL.CANCEL_ON_MOVE && (isMoving || player.dashTimer > 0)) {
        cancelChanneling(player, "이동", hooks.onCancel, true);
        return null;
      }

      ch.elapsed += dt;
      if (ch.elapsed >= ch.duration) {
        // 완료 직전 최종 확인: 여전히 포탈 구역 안에 있어야 이동 허용
        if (Config.PORTAL.CANCEL_ON_LEAVE && (!insidePortal || insidePortal.dir !== ch.dir)) {
          cancelChanneling(player, "구역 이탈", hooks.onCancel, true);
          return null;
        }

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

    // 포탈 구역 안으로 들어오면 채널링 시작
    if (insidePortal && ch.cooldown <= 0) {
      ch.active = true;
      ch.dir = insidePortal.dir;
      ch.targetRoomId = insidePortal.targetRoomId;
      ch.portalX = insidePortal.x;
      ch.portalY = insidePortal.y;
      ch.elapsed = 0;
      ch.duration = getChannelDuration(player);
      if (hooks.onStart) hooks.onStart(insidePortal, ch.duration);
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
