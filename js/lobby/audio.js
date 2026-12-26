window.Abyss = window.Abyss || {};
window.Abyss.Lobby = window.Abyss.Lobby || {};

window.Abyss.Lobby.Sfx = (function () {
  let enabled = true;
  let ctx = null;

  function suspend() {
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) suspend();
    });
  }

  function ensure() {
    if (!enabled || (typeof document !== 'undefined' && document.hidden)) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, dur, type = 'triangle', vol = 0.06, slideTo = null) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.onended = () => {
      try { osc.disconnect(); gain.disconnect(); } catch (_) {}
    };
    osc.start(now);
    osc.stop(now + dur);
  }

  return {
    get enabled() { return enabled; },
    set enabled(v) { enabled = !!v; if (!enabled) suspend(); },
    suspend,
    click() { tone(520, 0.055, 'square', 0.035, 360); },
    confirm() {
      tone(440, 0.07, 'triangle', 0.06, 660);
      setTimeout(() => tone(660, 0.11, 'triangle', 0.06, 880), 65);
    },
    cancel() { tone(360, 0.08, 'sawtooth', 0.04, 210); },
    tab() { tone(620, 0.05, 'triangle', 0.045, 740); },
    searchStart() {
      tone(380, 0.08, 'square', 0.04, 520);
      setTimeout(() => tone(520, 0.09, 'square', 0.04, 760), 80);
    },
    matchFound() {
      tone(523, 0.09, 'triangle', 0.07, 659);
      setTimeout(() => tone(659, 0.09, 'triangle', 0.07, 784), 85);
      setTimeout(() => tone(784, 0.16, 'triangle', 0.08, 1046), 170);
    },
    coin() {
      tone(880, 0.06, 'sine', 0.055, 1175);
      setTimeout(() => tone(1175, 0.12, 'sine', 0.05, 1568), 60);
    }
  };
})();
