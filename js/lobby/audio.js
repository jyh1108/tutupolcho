window.Abyss = window.Abyss || {};
window.Abyss.Lobby = window.Abyss.Lobby || {};

window.Abyss.Lobby.Sfx = (function () {
  let enabled = true;
  let ctx = null;
  let noiseBuf = null;
  let brownBuf = null;

  // Tavern ambience & dark-fantasy BGM handles
  let ambActive = false;
  let ambMaster = null;
  let fireNode = null;
  let droneOsc1 = null;
  let droneOsc2 = null;
  let crackleTimer = null;
  let melodyTimer = null;
  let melodyStep = 0;

  // Haunting D-Dorian medieval tavern harp/lute motif (Hz)
  const MOTIF = [
    146.83, 220.00, 261.63, 293.66, 261.63, 220.00, 174.61, 196.00,
    146.83, 220.00, 329.63, 293.66, 261.63, 220.00, 164.81, 146.83
  ];

  function ensureBuffers(c) {
    if (!noiseBuf) {
      const len = Math.floor(c.sampleRate * 0.45);
      noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (!brownBuf) {
      const len = Math.floor(c.sampleRate * 3.0);
      brownBuf = c.createBuffer(1, len, c.sampleRate);
      const d = brownBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.03 * w) / 1.03;
        d[i] = last * 3.2;
      }
    }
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
    ensureBuffers(ctx);
    return ctx;
  }

  function clearAmbTimers() {
    if (crackleTimer) { clearTimeout(crackleTimer); crackleTimer = null; }
    if (melodyTimer) { clearTimeout(melodyTimer); melodyTimer = null; }
  }

  function stopAmbience() {
    ambActive = false;
    clearAmbTimers();
    try { if (fireNode) { fireNode.stop(); fireNode.disconnect(); } } catch (_) {}
    try { if (droneOsc1) { droneOsc1.stop(); droneOsc1.disconnect(); } } catch (_) {}
    try { if (droneOsc2) { droneOsc2.stop(); droneOsc2.disconnect(); } } catch (_) {}
    try { if (ambMaster) ambMaster.disconnect(); } catch (_) {}
    fireNode = null;
    droneOsc1 = null;
    droneOsc2 = null;
    ambMaster = null;
  }

  function suspend() {
    stopAmbience();
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (ambMaster && ctx) {
          try { ambMaster.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08); } catch (_) {}
        }
        clearAmbTimers();
        if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
      } else if (enabled && ambActive) {
        if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
        if (ambMaster && ctx) {
          try { ambMaster.gain.setTargetAtTime(1.0, ctx.currentTime, 0.25); } catch (_) {}
        }
        scheduleCrackle();
        scheduleMelody();
      }
    });
  }

  // Subtle randomized hearth wood-ember crackle
  function scheduleCrackle() {
    if (!ambActive || !enabled || (typeof document !== 'undefined' && document.hidden)) return;
    crackleTimer = setTimeout(() => {
      if (!ambActive || !enabled || !ctx || !ambMaster || ctx.state !== 'running') {
        scheduleCrackle();
        return;
      }
      try {
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1600 + Math.random() * 2400, now);
        bp.Q.setValueAtTime(3.5 + Math.random() * 4, now);
        const g = ctx.createGain();
        const peak = 0.012 + Math.random() * 0.022;
        const dur = 0.014 + Math.random() * 0.022;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        src.connect(bp);
        bp.connect(g);
        g.connect(ambMaster);
        src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
        src.start(now, Math.random() * 0.25, dur + 0.01);
      } catch (_) {}
      scheduleCrackle();
    }, 340 + Math.random() * 1150);
  }

  // Sparse haunting medieval harp / lute pluck in D Dorian
  function scheduleMelody() {
    if (!ambActive || !enabled || (typeof document !== 'undefined' && document.hidden)) return;
    melodyTimer = setTimeout(() => {
      if (!ambActive || !enabled || !ctx || !ambMaster || ctx.state !== 'running') {
        scheduleMelody();
        return;
      }
      try {
        const now = ctx.currentTime;
        const freq = MOTIF[melodyStep % MOTIF.length];
        melodyStep += 1;

        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        over.type = 'sine';
        over.frequency.setValueAtTime(freq * 2, now);

        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(1500, now);
        flt.frequency.exponentialRampToValueAtTime(420, now + 1.85);

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.026, now + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.15);

        const overGain = ctx.createGain();
        overGain.gain.setValueAtTime(0.28, now);

        osc.connect(flt);
        over.connect(overGain);
        overGain.connect(flt);
        flt.connect(g);
        g.connect(ambMaster);

        osc.onended = () => {
          try { osc.disconnect(); over.disconnect(); overGain.disconnect(); flt.disconnect(); g.disconnect(); } catch (_) {}
        };
        osc.start(now);
        over.start(now);
        osc.stop(now + 2.2);
        over.stop(now + 2.2);
      } catch (_) {}
      const pause = (melodyStep % 4 === 0) ? (2200 + Math.random() * 1400) : (1050 + Math.random() * 750);
      scheduleMelody();
    }, 1250 + Math.random() * 850);
  }

  function startAmbience() {
    if (!enabled || ambActive) return;
    const c = ensure();
    if (!c) return;
    ambActive = true;

    try {
      ambMaster = c.createGain();
      ambMaster.gain.setValueAtTime(0.0001, c.currentTime);
      ambMaster.gain.linearRampToValueAtTime(1.0, c.currentTime + 1.2);
      ambMaster.connect(c.destination);

      // 1. Warm stone hearth fireplace rumble (filtered looping brown noise)
      fireNode = c.createBufferSource();
      fireNode.buffer = brownBuf;
      fireNode.loop = true;
      const fireFlt = c.createBiquadFilter();
      fireFlt.type = 'lowpass';
      fireFlt.frequency.setValueAtTime(240, c.currentTime);
      const fireGain = c.createGain();
      fireGain.gain.setValueAtTime(0.068, c.currentTime);
      fireNode.connect(fireFlt);
      fireFlt.connect(fireGain);
      fireGain.connect(ambMaster);
      fireNode.start();

      // 2. Deep medieval dark-fantasy cello fifth drone (D2 + A2)
      const droneFlt = c.createBiquadFilter();
      droneFlt.type = 'lowpass';
      droneFlt.frequency.setValueAtTime(220, c.currentTime);
      const droneGain = c.createGain();
      droneGain.gain.setValueAtTime(0.017, c.currentTime);

      droneOsc1 = c.createOscillator();
      droneOsc1.type = 'sawtooth';
      droneOsc1.frequency.setValueAtTime(73.42, c.currentTime); // D2
      droneOsc2 = c.createOscillator();
      droneOsc2.type = 'triangle';
      droneOsc2.frequency.setValueAtTime(110.0, c.currentTime); // A2

      droneOsc1.connect(droneFlt);
      droneOsc2.connect(droneFlt);
      droneFlt.connect(droneGain);
      droneGain.connect(ambMaster);
      droneOsc1.start();
      droneOsc2.start();

      scheduleCrackle();
      scheduleMelody();
    } catch (_) {
      stopAmbience();
    }
  }

  function tone(freq, dur, type = 'triangle', vol = 0.055, slideTo = null, delay = 0) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const flt = c.createBiquadFilter();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(Math.min(4800, freq * 3.8), now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.008, dur * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(flt);
    flt.connect(gain);
    gain.connect(c.destination);
    osc.onended = () => {
      try { osc.disconnect(); flt.disconnect(); gain.disconnect(); } catch (_) {}
    };
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  function noiseBurst(freq, q, dur, vol, delay = 0) {
    const c = ensure();
    if (!c || !noiseBuf) return;
    const now = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, now);
    bp.Q.setValueAtTime(q, now);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(c.destination);
    src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
    src.start(now, 0, dur + 0.01);
  }

  return {
    get enabled() { return enabled; },
    set enabled(v) {
      enabled = !!v;
      if (!enabled) suspend();
    },
    suspend,
    startAmbience,
    stopAmbience,
    // Heavy forged black-iron latch click
    click() {
      tone(155, 0.055, 'triangle', 0.055, 76);
      noiseBurst(1950, 2.8, 0.024, 0.032);
    },
    // Burnished bronze seal confirmation chord
    confirm() {
      tone(293.66, 0.16, 'triangle', 0.06, 293.66, 0);
      tone(440.00, 0.22, 'sine', 0.055, 440.00, 0.045);
      noiseBurst(2400, 4.0, 0.03, 0.02, 0);
    },
    // Muted iron bolt slide cancel
    cancel() {
      tone(190, 0.09, 'triangle', 0.048, 105);
      noiseBurst(900, 2.0, 0.04, 0.02);
    },
    // Parchment & wrought-iron tab switch
    tab() {
      noiseBurst(1150, 1.4, 0.045, 0.032);
      tone(235, 0.065, 'triangle', 0.042, 310, 0.01);
    },
    // Ancient parchment war-map unfurling + carved wooden roller settle
    scrollUnfurl() {
      const c = ensure();
      if (!c || !noiseBuf) return;
      const now = c.currentTime;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620, now);
      bp.frequency.exponentialRampToValueAtTime(1850, now + 0.16);
      bp.frequency.exponentialRampToValueAtTime(780, now + 0.30);
      bp.Q.setValueAtTime(1.1, now);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.048, now + 0.055);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      src.connect(bp);
      bp.connect(g);
      g.connect(c.destination);
      src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
      src.start(now, 0, 0.34);
      // Warm wooden scroll roller thud at unfurl arrival
      tone(148, 0.07, 'triangle', 0.038, 92, 0.18);
      tone(296, 0.055, 'sine', 0.018, 220, 0.19);
    },
    // Soft parchment roll-up sound on close
    scrollClose() {
      noiseBurst(980, 1.3, 0.12, 0.034, 0);
      tone(180, 0.065, 'triangle', 0.03, 118, 0.04);
    },
    // Deep medieval war-horn / bronze gong for matchmaking start
    searchStart() {
      tone(146.83, 0.36, 'sawtooth', 0.042, 146.83, 0);
      tone(220.00, 0.42, 'triangle', 0.052, 220.00, 0.05);
      noiseBurst(1400, 3.2, 0.05, 0.025, 0);
    },
    // Cathedral bronze bell triad on match found!
    matchFound() {
      tone(293.66, 0.35, 'triangle', 0.075, 292, 0);
      tone(440.00, 0.38, 'triangle', 0.07, 438, 0.09);
      tone(587.33, 0.55, 'sine', 0.08, 585, 0.18);
      tone(880.00, 0.45, 'sine', 0.032, 876, 0.19);
    },
    // Crisp metallic gold coin clink
    coin() {
      tone(1980, 0.07, 'sine', 0.042, 2040, 0);
      tone(2640, 0.11, 'sine', 0.04, 2720, 0.055);
      tone(3520, 0.14, 'sine', 0.026, 3560, 0.105);
    }
  };
})();
