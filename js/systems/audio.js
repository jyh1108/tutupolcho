/**
 * Web Audio API 프로시저럴 사운드 엔진 (외부 mp3 없이 즉시 동작)
 */
window.Abyss.Systems.Audio = (function () {
  let ctx = null;
  let enabled = true;
  let lastPlay = {};

  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  }

  function setEnabled(v) {
    enabled = !!v;
  }

  function isEnabled() {
    return enabled;
  }

  function tone(freqStart, freqEnd, duration, type, volume, throttleKey = null, minGap = 45) {
    if (!enabled) return;
    if (throttleKey) {
      const now = performance.now();
      if (now - (lastPlay[throttleKey] || 0) < minGap) return;
      lastPlay[throttleKey] = now;
    }
    init();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  return {
    init,
    setEnabled,
    isEnabled,
    playSlash: () => tone(520, 180, 0.08, "sawtooth", 0.04, "slash", 65),
    playMagic: () => tone(780, 1140, 0.09, "sine", 0.035, "magic", 85),
    playHit: () => tone(210, 80, 0.06, "square", 0.04, "hit", 50),
    playCrit: () => tone(680, 290, 0.12, "sawtooth", 0.07, "crit", 70),
    playDash: () => tone(320, 760, 0.14, "triangle", 0.07),
    playSkill: () => {
      tone(420, 880, 0.22, "sawtooth", 0.08);
      tone(220, 110, 0.25, "triangle", 0.09);
    },
    playUltimate: () => {
      tone(260, 1040, 0.45, "sawtooth", 0.11);
      tone(130, 65, 0.55, "square", 0.09);
    },
    playLaser: () => tone(180, 95, 0.35, "sawtooth", 0.09, "laser", 200),
    playMeteor: () => tone(150, 42, 0.26, "sawtooth", 0.1, "meteor", 100),
    playPortal: () => {
      tone(440, 880, 0.25, "sine", 0.08);
      setTimeout(() => tone(660, 1100, 0.25, "triangle", 0.07), 80);
    },
    playLoot: () => {
      tone(740, 980, 0.12, "sine", 0.07);
      setTimeout(() => tone(980, 1320, 0.16, "sine", 0.07), 75);
    },
    playHeal: () => tone(520, 840, 0.24, "sine", 0.08),
    playVictory: () => {
      [523, 659, 784, 1046].forEach((f, idx) => {
        setTimeout(() => tone(f, f * 1.02, 0.25, "triangle", 0.09), idx * 110);
      });
    },
    playHurt: () => tone(170, 75, 0.12, "sawtooth", 0.08, "hurt", 120)
  };
})();
