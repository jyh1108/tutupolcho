window.Abyss.Systems.Input = (function () {
  const keys = new Set();
  const joy = { active: false, pointerId: null, dx: 0, dy: 0 };
  const attackState = {
    buttonHeld: false,
    buttonPointerId: null,
    mouseHeld: false,
    mousePointerId: null,
    mouseClientX: 0,
    mouseClientY: 0,
    hasMouseAim: false,
    queuedTap: false
  };
  const actionHandlers = {};

  let knobEl = null;
  let baseEl = null;
  let zoneEl = null;
  let attackBtnEl = null;
  let canvasEl = null;
  const MAX_JOY_RADIUS = 32;

  function init(callbacks) {
    Object.assign(actionHandlers, callbacks || {});
    zoneEl = document.getElementById("joystick-zone");
    baseEl = document.getElementById("joystick-base");
    knobEl = document.getElementById("joystick-knob");
    attackBtnEl = document.getElementById("btn-attack");
    canvasEl = document.getElementById("game-canvas");

    bindKeyboard();
    bindJoystick();
    bindSkillButtons();
    bindAttackControls();
  }

  function trigger(action) {
    window.Abyss.Systems.Audio.init();
    if (actionHandlers[action]) actionHandlers[action]();
  }

  function bindKeyboard() {
    window.addEventListener("keydown", (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || document.body.classList.contains("in-lobby")) return;
      const code = e.code;
      keys.add(code);
      if (e.repeat) return;

      if (code === "KeyJ" || code === "KeyF") {
        window.Abyss.Systems.Audio.init();
        attackState.hasMouseAim = false;
        attackState.queuedTap = true;
      } else if (code === "KeyQ") trigger("slotQ");
      else if (code === "KeyE") trigger("slotE");
      else if (code === "KeyR") trigger("slotR");
      else if (code === "Space" || code === "ShiftLeft" || code === "ShiftRight") {
        e.preventDefault();
        trigger("dash");
      } else if (code === "Digit1") trigger("potion");
      else if (code === "KeyI" || code === "Tab") {
        e.preventDefault();
        trigger("toggleInventory");
      } else if (code === "KeyK") {
        trigger("toggleSkills");
      } else if (code === "Escape" || code === "KeyP") {
        trigger("togglePause");
      }
    });

    window.addEventListener("keyup", (e) => keys.delete(e.code));
    window.addEventListener("blur", () => {
      keys.clear();
      resetJoy();
    });
  }

  function bindJoystick() {
    if (!zoneEl) return;

    const updateStick = (clientX, clientY) => {
      const rect = baseEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const isRotated = !!(window.Abyss.Config.VIEWPORT && window.Abyss.Config.VIEWPORT.isRotated);
      const maxScreenRadius = Math.max(12, Math.min(rect.width, rect.height) * 0.34);
      const sx = clientX - cx;
      const sy = clientY - cy;
      // 뷰포트가 시계방향 90도 회전된 상태에서는 화면 좌표를 로컬 가로 좌표로 역변환
      let vx = isRotated ? sy : sx;
      let vy = isRotated ? -sx : sy;
      const dist = Math.hypot(vx, vy);
      if (dist > maxScreenRadius) {
        vx = (vx / dist) * maxScreenRadius;
        vy = (vy / dist) * maxScreenRadius;
      }
      joy.dx = vx / maxScreenRadius;
      joy.dy = vy / maxScreenRadius;
      if (knobEl) {
        knobEl.style.transform = `translate(${joy.dx * MAX_JOY_RADIUS}px, ${joy.dy * MAX_JOY_RADIUS}px)`;
      }
    };

    zoneEl.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      window.Abyss.Systems.Audio.init();
      joy.active = true;
      joy.pointerId = e.pointerId;
      attackState.hasMouseAim = false;
      zoneEl.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });

    zoneEl.addEventListener("pointermove", (e) => {
      if (!joy.active || e.pointerId !== joy.pointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });

    const endJoy = (e) => {
      if (!joy.active || e.pointerId !== joy.pointerId) return;
      joy.active = false;
      joy.pointerId = null;
      joy.dx = 0;
      joy.dy = 0;
      if (knobEl) knobEl.style.transform = "translate(0px, 0px)";
    };
    zoneEl.addEventListener("pointerup", endJoy);
    zoneEl.addEventListener("pointercancel", endJoy);
  }

  function bindAttackControls() {
    // 1. 모바일/공용 전용 공격 버튼 (탭 또는 꾹 누르기)
    if (attackBtnEl) {
      attackBtnEl.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        window.Abyss.Systems.Audio.init();
        attackState.buttonHeld = true;
        attackState.buttonPointerId = e.pointerId;
        attackState.hasMouseAim = false;
        attackState.queuedTap = true;
        attackBtnEl.classList.add("holding");
        try { attackBtnEl.setPointerCapture(e.pointerId); } catch (_) {}
      });

      const releaseBtn = (e) => {
        if (attackState.buttonPointerId !== null && e.pointerId !== attackState.buttonPointerId) return;
        attackState.buttonHeld = false;
        attackState.buttonPointerId = null;
        attackBtnEl.classList.remove("holding");
      };
      attackBtnEl.addEventListener("pointerup", releaseBtn);
      attackBtnEl.addEventListener("pointercancel", releaseBtn);
    }

    // 2. PC 마우스 좌클릭 / 드래그 조준 공격 (캔버스 영역)
    if (canvasEl) {
      canvasEl.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        window.Abyss.Systems.Audio.init();
        attackState.mouseHeld = true;
        attackState.mousePointerId = e.pointerId;
        attackState.mouseClientX = e.clientX;
        attackState.mouseClientY = e.clientY;
        attackState.hasMouseAim = true;
        attackState.queuedTap = true;
      });

      window.addEventListener("pointermove", (e) => {
        if (e.pointerType === "mouse") {
          attackState.mouseClientX = e.clientX;
          attackState.mouseClientY = e.clientY;
          if (attackState.mouseHeld) attackState.hasMouseAim = true;
        } else if (attackState.mouseHeld && e.pointerId === attackState.mousePointerId) {
          attackState.mouseClientX = e.clientX;
          attackState.mouseClientY = e.clientY;
        }
      });

      const releaseCanvas = (e) => {
        if (attackState.mousePointerId !== null && e.pointerId !== attackState.mousePointerId) return;
        attackState.mouseHeld = false;
        attackState.mousePointerId = null;
      };
      window.addEventListener("pointerup", releaseCanvas);
      window.addEventListener("pointercancel", releaseCanvas);
    }
  }

  function resetJoy() {
    joy.active = false;
    joy.pointerId = null;
    joy.dx = 0;
    joy.dy = 0;
    if (knobEl) knobEl.style.transform = "translate(0px, 0px)";

    attackState.buttonHeld = false;
    attackState.buttonPointerId = null;
    attackState.mouseHeld = false;
    attackState.mousePointerId = null;
    attackState.queuedTap = false;
    if (attackBtnEl) attackBtnEl.classList.remove("holding");
  }

  function bindSkillButtons() {
    document.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        trigger(btn.dataset.action);
      });
    });
  }

  function getMoveVector() {
    let kx = 0, ky = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) ky -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) ky += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) kx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) kx += 1;

    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      return { x: kx / len, y: ky / len, active: true };
    }
    if (joy.active && (Math.abs(joy.dx) > 0.08 || Math.abs(joy.dy) > 0.08)) {
      return { x: joy.dx, y: joy.dy, active: true };
    }
    return { x: 0, y: 0, active: false };
  }

  function isAttackPressed() {
    const keyHeld = keys.has("KeyJ") || keys.has("KeyF");
    return attackState.buttonHeld || attackState.mouseHeld || keyHeld || attackState.queuedTap;
  }

  function consumeAttackTap() {
    attackState.queuedTap = false;
  }

  function getAimPointerWorld() {
    if (!attackState.hasMouseAim) return null;
    const renderer = window.Abyss.Systems.Renderer;
    if (!renderer || !renderer.screenToWorld) return null;
    return renderer.screenToWorld(attackState.mouseClientX, attackState.mouseClientY);
  }

  return {
    init,
    getMoveVector,
    isAttackPressed,
    consumeAttackTap,
    getAimPointerWorld,
    resetJoy
  };
})();
