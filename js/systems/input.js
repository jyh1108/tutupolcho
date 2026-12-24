window.Abyss.Systems.Input = (function () {
  const keys = new Set();
  const joy = { active: false, pointerId: null, dx: 0, dy: 0 };
  const attackJoy = {
    active: false,
    pointerId: null,
    dx: 0,
    dy: 0,
    angle: null,
    hasDirection: false
  };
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
  let attackKnobEl = null;
  let canvasEl = null;
  const MAX_JOY_RADIUS = 32;
  const MAX_ATK_KNOB_RADIUS = 24;
  const ATK_AIM_DEADZONE = 0.16;

  function init(callbacks) {
    Object.assign(actionHandlers, callbacks || {});
    zoneEl = document.getElementById("joystick-zone");
    baseEl = document.getElementById("joystick-base");
    knobEl = document.getElementById("joystick-knob");
    attackBtnEl = document.getElementById("btn-attack");
    attackKnobEl = document.getElementById("attack-knob");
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
      const maxScreenRadius = Math.max(12, rect.width * 0.34);
      let vx = clientX - cx;
      let vy = clientY - cy;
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
      e.stopPropagation();
      window.Abyss.Systems.Audio.init();
      joy.active = true;
      joy.pointerId = e.pointerId;
      attackState.hasMouseAim = false;
      try { zoneEl.setPointerCapture(e.pointerId); } catch (_) {}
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
    // 1. 트윈스틱 공격 조이스틱 (탭 공격 + 드래그 방향 조준으로 뒤로 가며 카이팅 공격)
    if (attackBtnEl) {
      const updateAttackStick = (clientX, clientY) => {
        const rect = attackBtnEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxScreenRadius = Math.max(16, rect.width * 0.44);
        let vx = clientX - cx;
        let vy = clientY - cy;
        const dist = Math.hypot(vx, vy);
        if (dist > maxScreenRadius) {
          vx = (vx / dist) * maxScreenRadius;
          vy = (vy / dist) * maxScreenRadius;
        }
        attackJoy.dx = vx / maxScreenRadius;
        attackJoy.dy = vy / maxScreenRadius;

        if (attackKnobEl) {
          attackKnobEl.style.transform = `translate(${attackJoy.dx * MAX_ATK_KNOB_RADIUS}px, ${attackJoy.dy * MAX_ATK_KNOB_RADIUS}px)`;
        }

        if (Math.hypot(attackJoy.dx, attackJoy.dy) > ATK_AIM_DEADZONE) {
          attackJoy.hasDirection = true;
          attackJoy.angle = Math.atan2(attackJoy.dy, attackJoy.dx);
          attackBtnEl.classList.add("aiming");
        }
      };

      attackBtnEl.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.Abyss.Systems.Audio.init();
        attackState.buttonHeld = true;
        attackState.buttonPointerId = e.pointerId;
        attackState.hasMouseAim = false;
        attackState.queuedTap = true;

        attackJoy.active = true;
        attackJoy.pointerId = e.pointerId;
        attackJoy.dx = 0;
        attackJoy.dy = 0;
        attackJoy.hasDirection = false;
        attackJoy.angle = null;

        attackBtnEl.classList.add("holding");
        attackBtnEl.classList.remove("aiming");
        try { attackBtnEl.setPointerCapture(e.pointerId); } catch (_) {}
        updateAttackStick(e.clientX, e.clientY);
      });

      attackBtnEl.addEventListener("pointermove", (e) => {
        if (!attackJoy.active || e.pointerId !== attackJoy.pointerId) return;
        e.preventDefault();
        updateAttackStick(e.clientX, e.clientY);
      });

      const releaseBtn = (e) => {
        if (attackState.buttonPointerId !== null && e.pointerId !== attackState.buttonPointerId) return;
        attackState.buttonHeld = false;
        attackState.buttonPointerId = null;
        attackJoy.active = false;
        attackJoy.pointerId = null;
        attackJoy.dx = 0;
        attackJoy.dy = 0;
        attackJoy.hasDirection = false;
        attackJoy.angle = null;
        attackBtnEl.classList.remove("holding", "aiming");
        if (attackKnobEl) attackKnobEl.style.transform = "translate(0px, 0px)";
      };
      attackBtnEl.addEventListener("pointerup", releaseBtn);
      attackBtnEl.addEventListener("pointercancel", releaseBtn);
    }

    // 2. PC 마우스 좌클릭 / 드래그 조준 공격 (캔버스 영역)
    if (canvasEl) {
      canvasEl.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        window.Abyss.Systems.Audio.init();
        // 바닥 전리품이나 열린 상자를 직접 탭/클릭한 경우 공격 대신 격자 전리품 창 열기
        if (
          window.Abyss.Systems.Combat &&
          window.Abyss.Systems.Combat.tryTapWorldLoot &&
          window.Abyss.Systems.Combat.tryTapWorldLoot(e.clientX, e.clientY)
        ) {
          e.preventDefault();
          return;
        }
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

    attackJoy.active = false;
    attackJoy.pointerId = null;
    attackJoy.dx = 0;
    attackJoy.dy = 0;
    attackJoy.hasDirection = false;
    attackJoy.angle = null;
    if (attackKnobEl) attackKnobEl.style.transform = "translate(0px, 0px)";

    attackState.buttonHeld = false;
    attackState.buttonPointerId = null;
    attackState.mouseHeld = false;
    attackState.mousePointerId = null;
    attackState.queuedTap = false;
    if (attackBtnEl) attackBtnEl.classList.remove("holding", "aiming");
  }

  function bindSkillButtons() {
    document.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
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

  function getAimStickAngle() {
    return attackJoy.hasDirection ? attackJoy.angle : null;
  }

  function isAimStickActive() {
    return attackJoy.active && attackJoy.hasDirection;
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
    getAimStickAngle,
    isAimStickActive,
    getAimPointerWorld,
    resetJoy
  };
})();
