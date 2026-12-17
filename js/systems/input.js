window.Abyss.Systems.Input = (function () {
  const keys = new Set();
  const joy = { active: false, pointerId: null, dx: 0, dy: 0 };
  const actionHandlers = {};

  let knobEl = null;
  let baseEl = null;
  let zoneEl = null;
  const MAX_JOY_RADIUS = 38;

  function init(callbacks) {
    Object.assign(actionHandlers, callbacks || {});
    zoneEl = document.getElementById("joystick-zone");
    baseEl = document.getElementById("joystick-base");
    knobEl = document.getElementById("joystick-knob");

    bindKeyboard();
    bindJoystick();
    bindSkillButtons();
  }

  function trigger(action) {
    window.Abyss.Systems.Audio.init();
    if (actionHandlers[action]) actionHandlers[action]();
  }

  function bindKeyboard() {
    window.addEventListener("keydown", (e) => {
      if (e.repeat) return;
      const code = e.code;
      keys.add(code);

      if (code === "KeyQ") trigger("slotQ");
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
    window.addEventListener("blur", () => { keys.clear(); resetJoy(); });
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
      window.Abyss.Systems.Audio.init();
      joy.active = true;
      joy.pointerId = e.pointerId;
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
      resetJoy();
    };
    zoneEl.addEventListener("pointerup", endJoy);
    zoneEl.addEventListener("pointercancel", endJoy);
  }

  function resetJoy() {
    joy.active = false;
    joy.pointerId = null;
    joy.dx = 0;
    joy.dy = 0;
    if (knobEl) knobEl.style.transform = "translate(0px, 0px)";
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

  return { init, getMoveVector, resetJoy };
})();
