window.Abyss = window.Abyss || {};
window.Abyss.Lobby = window.Abyss.Lobby || {};

window.Abyss.Lobby.Sfx = (function () {
  let enabled = true;
  let ctx = null;
  let noiseBuf = null;
  let brownBuf = null;

  // Tavern 3/4 Dark-Fantasy Waltz BGM & Hearth Ambience handles
  let ambActive = false;
  let ambMaster = null;
  let musicBus = null;
  let reverbSend = null;
  let reverbDelay = null;
  let reverbFb = null;
  let reverbFlt = null;
  let fireNode = null;
  let crackleTimer = null;
  let schedTimer = null;
  let nextBeatTime = 0;
  let beatIndex = 0;

  // Musical pitch helper (MIDI note -> Hz)
  function midiHz(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  // =========================================================================
  // 16-BAR DARK-FANTASY WINTER TAVERN WALTZ (3/4 Time, D Minor, 102 BPM)
  // Warm candlelit medieval lute/harp melody + cello Beat-1 bass + rolling
  // acoustic guitar/lute Beats 2-3 chord strums + soft phrase string swells.
  // =========================================================================
  const WALTZ_BPM = 102;
  const BEAT_SEC = 60 / WALTZ_BPM; // ~0.588s per quarter beat

  // 16 bars (48 quarter beats): each bar has bass (beat 1), chord (beats 2 & 3),
  // optional gentle strings pad on phrase starts, and lyrical melody notes [beatOffset, midi, beatsDur, vel]
  const WALTZ_BARS = [
    // --- Section A: Melancholic Candlelit Hearth Waltz (Bars 1-8) ---
    { bass: 38, chord: [50, 53, 57], pad: [50, 57, 62], mel: [[0, 69, 2.0, 0.88], [2, 65, 1.0, 0.76]] },           // 1: Dm (A4 - F4)
    { bass: 45, chord: [50, 53, 57], mel: [[0, 64, 1.0, 0.82], [1, 62, 1.0, 0.78], [2, 65, 1.0, 0.80]] },         // 2: Dm/A (E4 D4 F4)
    { bass: 43, chord: [50, 55, 58], mel: [[0, 67, 2.0, 0.90], [2, 70, 1.0, 0.84]] },                             // 3: Gm (G4 - Bb4)
    { bass: 45, chord: [49, 55, 57], mel: [[0, 69, 2.0, 0.86], [2, 64, 1.0, 0.74]] },                             // 4: A7 (A4 - E4)
    { bass: 46, chord: [50, 53, 58], pad: [46, 53, 58], mel: [[0, 65, 1.5, 0.86], [1.5, 67, 0.5, 0.74], [2, 69, 1.0, 0.84]] }, // 5: Bb (F4. G4 A4)
    { bass: 43, chord: [50, 55, 58], mel: [[0, 70, 1.0, 0.88], [1, 69, 1.0, 0.82], [2, 67, 1.0, 0.78]] },         // 6: Gm (Bb4 A4 G4)
    { bass: 45, chord: [49, 55, 57], mel: [[0, 64, 1.5, 0.82], [1.5, 65, 0.5, 0.72], [2, 67, 1.0, 0.78]] },       // 7: A7 (E4. F4 G4)
    { bass: 38, chord: [50, 53, 57], mel: [[0, 62, 2.8, 0.84]] },                                                 // 8: Dm (D4---)

    // --- Section B: Sweeping Winter Tavern Bridge (Bars 9-16) ---
    { bass: 41, chord: [53, 57, 60], pad: [48, 53, 60], mel: [[0, 72, 2.0, 0.92], [2, 69, 1.0, 0.82]] },          // 9: F (C5 - A4)
    { bass: 48, chord: [52, 55, 60], mel: [[0, 67, 1.0, 0.84], [1, 69, 1.0, 0.80], [2, 67, 1.0, 0.76]] },         // 10: C (G4 A4 G4)
    { bass: 38, chord: [50, 53, 57], mel: [[0, 65, 2.0, 0.86], [2, 69, 1.0, 0.82]] },                             // 11: Dm (F4 - A4)
    { bass: 45, chord: [49, 52, 57], mel: [[0, 64, 2.0, 0.84], [2, 69, 1.0, 0.80]] },                             // 12: A7 (E4 - A4)
    { bass: 46, chord: [50, 53, 58], pad: [46, 53, 62], mel: [[0, 74, 2.0, 0.94], [2, 72, 1.0, 0.86]] },          // 13: Bb (D5 - C5)
    { bass: 43, chord: [50, 55, 58], mel: [[0, 70, 1.0, 0.88], [1, 69, 1.0, 0.84], [2, 67, 1.0, 0.80]] },         // 14: Gm (Bb4 A4 G4)
    { bass: 45, chord: [49, 55, 57], mel: [[0, 69, 1.0, 0.86], [1, 67, 0.5, 0.76], [1.5, 65, 0.5, 0.74], [2, 64, 1.0, 0.80]] }, // 15: A7 (A4 G4 F4 E4)
    { bass: 38, chord: [50, 53, 57], mel: [[0, 62, 2.8, 0.86]] }                                                  // 16: Dm (D4---)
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
        last = (last + 0.028 * w) / 1.028;
        d[i] = last * 2.6;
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
    if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
  }

  function stopAmbience() {
    ambActive = false;
    clearAmbTimers();
    try { if (fireNode) { fireNode.stop(); fireNode.disconnect(); } } catch (_) {}
    try { if (reverbDelay) reverbDelay.disconnect(); } catch (_) {}
    try { if (reverbFb) reverbFb.disconnect(); } catch (_) {}
    try { if (reverbFlt) reverbFlt.disconnect(); } catch (_) {}
    try { if (reverbSend) reverbSend.disconnect(); } catch (_) {}
    try { if (musicBus) musicBus.disconnect(); } catch (_) {}
    try { if (ambMaster) ambMaster.disconnect(); } catch (_) {}
    fireNode = null;
    reverbDelay = null;
    reverbFb = null;
    reverbFlt = null;
    reverbSend = null;
    musicBus = null;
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
          try { ambMaster.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06); } catch (_) {}
        }
        clearAmbTimers();
        if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
      } else if (enabled && ambActive) {
        if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
        if (ambMaster && ctx) {
          try { ambMaster.gain.setTargetAtTime(1.0, ctx.currentTime, 0.22); } catch (_) {}
        }
        if (ctx) nextBeatTime = ctx.currentTime + 0.12;
        startWaltzScheduler();
        scheduleCrackle();
      }
    });
  }

  // Warm bowed cello / double-bass Beat-1 waltz downbeat ("Oom")
  function playCelloBass(c, midi, t, durSec) {
    const freq = midiHz(midi);
    const o1 = c.createOscillator();
    const o2 = c.createOscillator();
    const flt = c.createBiquadFilter();
    const g = c.createGain();

    o1.type = 'triangle';
    o1.frequency.setValueAtTime(freq, t);
    o2.type = 'sine';
    o2.frequency.setValueAtTime(freq * 2, t);

    const o2g = c.createGain();
    o2g.gain.setValueAtTime(0.24, t);

    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(340, t);
    flt.frequency.exponentialRampToValueAtTime(190, t + durSec);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.105, t + 0.042);
    g.gain.exponentialRampToValueAtTime(0.032, t + durSec * 0.62);
    g.gain.exponentialRampToValueAtTime(0.0001, t + durSec);

    o1.connect(flt);
    o2.connect(o2g);
    o2g.connect(flt);
    flt.connect(g);
    g.connect(musicBus);

    o1.onended = () => {
      try { o1.disconnect(); o2.disconnect(); o2g.disconnect(); flt.disconnect(); g.disconnect(); } catch (_) {}
    };
    o1.start(t);
    o2.start(t);
    o1.stop(t + durSec + 0.03);
    o2.stop(t + durSec + 0.03);
  }

  // Warm acoustic nylon-lute chord pluck for Beats 2 & 3 ("Pah - Pah")
  function playLuteChord(c, notes, t, accent) {
    const baseVol = accent ? 0.028 : 0.022;
    for (let i = 0; i < notes.length; i++) {
      const nt = t + i * 0.014; // delicate human micro-strum roll
      const freq = midiHz(notes[i]);
      const o1 = c.createOscillator();
      const o2 = c.createOscillator();
      const flt = c.createBiquadFilter();
      const g = c.createGain();

      o1.type = 'triangle';
      o1.frequency.setValueAtTime(freq, nt);
      o2.type = 'sine';
      o2.frequency.setValueAtTime(freq * 2, nt);
      const o2g = c.createGain();
      o2g.gain.setValueAtTime(0.22, nt);

      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1550, nt);
      flt.frequency.exponentialRampToValueAtTime(380, nt + 0.44);

      g.gain.setValueAtTime(0.0001, nt);
      g.gain.linearRampToValueAtTime(baseVol, nt + 0.011);
      g.gain.exponentialRampToValueAtTime(0.0001, nt + 0.48);

      o1.connect(flt);
      o2.connect(o2g);
      o2g.connect(flt);
      flt.connect(g);
      g.connect(musicBus);

      o1.onended = () => {
        try { o1.disconnect(); o2.disconnect(); o2g.disconnect(); flt.disconnect(); g.disconnect(); } catch (_) {}
      };
      o1.start(nt);
      o2.start(nt);
      o1.stop(nt + 0.52);
      o2.stop(nt + 0.52);
    }
  }

  // Expressive medieval harp/lute lead voice for the waltz melody
  function playWaltzMelody(c, midi, t, durSec, vel) {
    const freq = midiHz(midi);
    const o1 = c.createOscillator();
    const o2 = c.createOscillator();
    const o3 = c.createOscillator();
    const flt = c.createBiquadFilter();
    const g = c.createGain();

    o1.type = 'triangle';
    o1.frequency.setValueAtTime(freq, t);
    o2.type = 'sine';
    o2.frequency.setValueAtTime(freq * 2, t);
    o3.type = 'sine';
    o3.frequency.setValueAtTime(freq * 3, t);

    const o2g = c.createGain();
    o2g.gain.setValueAtTime(0.32, t);
    const o3g = c.createGain();
    o3g.gain.setValueAtTime(0.09, t);

    const decay = Math.max(0.45, Math.min(2.1, durSec * 1.12));
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(Math.min(3400, freq * 4.8), t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(460, freq * 1.35), t + decay);

    const peak = 0.056 * (vel || 0.85);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.015);
    g.gain.exponentialRampToValueAtTime(peak * 0.32, t + Math.min(0.45, decay * 0.45));
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);

    o1.connect(flt);
    o2.connect(o2g);
    o2g.connect(flt);
    o3.connect(o3g);
    o3g.connect(flt);
    flt.connect(g);
    g.connect(musicBus);

    o1.onended = () => {
      try { o1.disconnect(); o2.disconnect(); o3.disconnect(); o2g.disconnect(); o3g.disconnect(); flt.disconnect(); g.disconnect(); } catch (_) {}
    };
    o1.start(t);
    o2.start(t);
    o3.start(t);
    o1.stop(t + decay + 0.04);
    o2.stop(t + decay + 0.04);
    o3.stop(t + decay + 0.04);
  }

  // Gentle warm candlelit chamber strings halo on 4-bar phrase swells
  function playWarmPad(c, notes, t, durSec) {
    for (let i = 0; i < notes.length; i++) {
      const freq = midiHz(notes[i]);
      const o = c.createOscillator();
      const flt = c.createBiquadFilter();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(520, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.012, t + 0.55);
      g.gain.setValueAtTime(0.012, t + durSec * 0.65);
      g.gain.exponentialRampToValueAtTime(0.0001, t + durSec);
      o.connect(flt);
      flt.connect(g);
      g.connect(musicBus);
      o.onended = () => { try { o.disconnect(); flt.disconnect(); g.disconnect(); } catch (_) {} };
      o.start(t);
      o.stop(t + durSec + 0.05);
    }
  }

  // Schedule one quarter-beat of the 3/4 waltz precisely on AudioContext clock
  function scheduleWaltzBeat(c, bIdx, t) {
    const barIdx = Math.floor(bIdx / 3) % WALTZ_BARS.length;
    const beatInBar = bIdx % 3;
    const bar = WALTZ_BARS[barIdx];

    if (beatInBar === 0) {
      // Beat 1: Warm cello downbeat + full bar's melody notes + optional phrase pad
      playCelloBass(c, bar.bass, t, BEAT_SEC * 2.45);
      if (bar.pad) {
        playWarmPad(c, bar.pad, t, BEAT_SEC * 5.6);
      }
      for (let i = 0; i < bar.mel.length; i++) {
        const [offBeats, midi, durBeats, vel] = bar.mel[i];
        playWaltzMelody(c, midi, t + offBeats * BEAT_SEC, durBeats * BEAT_SEC, vel);
      }
    } else if (beatInBar === 1) {
      // Beat 2: First waltz chord pulse ("Pah")
      playLuteChord(c, bar.chord, t, true);
    } else {
      // Beat 3: Second softer waltz chord pulse ("pah")
      playLuteChord(c, bar.chord, t, false);
    }
  }

  function startWaltzScheduler() {
    if (schedTimer) { clearInterval(schedTimer); schedTimer = null; }
    schedTimer = setInterval(() => {
      if (!ambActive || !enabled || !ctx || !musicBus || ctx.state !== 'running') return;
      if (typeof document !== 'undefined' && document.hidden) return;
      const horizon = ctx.currentTime + 0.30;
      if (nextBeatTime < ctx.currentTime - 0.5) {
        nextBeatTime = ctx.currentTime + 0.05;
      }
      while (nextBeatTime < horizon) {
        try {
          scheduleWaltzBeat(ctx, beatIndex, nextBeatTime);
        } catch (_) {}
        beatIndex = (beatIndex + 1) % (WALTZ_BARS.length * 3);
        nextBeatTime += BEAT_SEC;
      }
    }, 115);
  }

  // Ultra-subtle fireplace ember crackle tucked quietly under the waltz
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
        bp.frequency.setValueAtTime(1750 + Math.random() * 1900, now);
        bp.Q.setValueAtTime(4.0 + Math.random() * 3.5, now);
        const g = ctx.createGain();
        const peak = 0.006 + Math.random() * 0.010;
        const dur = 0.012 + Math.random() * 0.018;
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
    }, 520 + Math.random() * 1400);
  }

  function startAmbience() {
    if (!enabled || ambActive) return;
    const c = ensure();
    if (!c) return;
    ambActive = true;

    try {
      ambMaster = c.createGain();
      ambMaster.gain.setValueAtTime(0.0001, c.currentTime);
      ambMaster.gain.linearRampToValueAtTime(1.0, c.currentTime + 0.9);
      ambMaster.connect(c.destination);

      // Music bus with warm stone-tavern acoustic slapback reverb tail
      musicBus = c.createGain();
      musicBus.gain.setValueAtTime(1.0, c.currentTime);
      musicBus.connect(ambMaster);

      reverbSend = c.createGain();
      reverbSend.gain.setValueAtTime(0.24, c.currentTime);
      reverbDelay = c.createDelay(0.5);
      reverbDelay.delayTime.setValueAtTime(0.21, c.currentTime);
      reverbFlt = c.createBiquadFilter();
      reverbFlt.type = 'lowpass';
      reverbFlt.frequency.setValueAtTime(1250, c.currentTime);
      reverbFb = c.createGain();
      reverbFb.gain.setValueAtTime(0.32, c.currentTime);

      musicBus.connect(reverbSend);
      reverbSend.connect(reverbDelay);
      reverbDelay.connect(reverbFlt);
      reverbFlt.connect(ambMaster);
      reverbFlt.connect(reverbFb);
      reverbFb.connect(reverbDelay);

      // Gentle warm hearth bed (very soft so waltz stays crisp & clean)
      fireNode = c.createBufferSource();
      fireNode.buffer = brownBuf;
      fireNode.loop = true;
      const fireFlt = c.createBiquadFilter();
      fireFlt.type = 'lowpass';
      fireFlt.frequency.setValueAtTime(195, c.currentTime);
      const fireGain = c.createGain();
      fireGain.gain.setValueAtTime(0.026, c.currentTime);
      fireNode.connect(fireFlt);
      fireFlt.connect(fireGain);
      fireGain.connect(ambMaster);
      fireNode.start();

      beatIndex = 0;
      nextBeatTime = c.currentTime + 0.14;
      startWaltzScheduler();
      scheduleCrackle();
    } catch (_) {
      stopAmbience();
    }
  }

  function tone(freq, dur, type = 'triangle', vol = 0.045, slideTo = null, delay = 0) {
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
    flt.frequency.setValueAtTime(Math.min(3600, freq * 3.2), now);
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
    // Crisp wooden/brass click
    click() {
      tone(220, 0.045, 'triangle', 0.036, 128);
      noiseBurst(1650, 2.4, 0.018, 0.018);
    },
    // Warm D-minor/A acoustic confirmation chime
    confirm() {
      tone(293.66, 0.14, 'triangle', 0.044, 293.66, 0);
      tone(440.00, 0.20, 'sine', 0.040, 440.00, 0.045);
    },
    // Soft muted wooden cancel
    cancel() {
      tone(210, 0.075, 'triangle', 0.034, 125);
    },
    // Soft parchment & brass tab switch
    tab() {
      noiseBurst(1100, 1.5, 0.036, 0.020);
      tone(260, 0.055, 'triangle', 0.030, 330, 0.01);
    },
    // Ancient parchment war-map unfurling + wooden roller settle
    scrollUnfurl() {
      const c = ensure();
      if (!c || !noiseBuf) return;
      const now = c.currentTime;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(640, now);
      bp.frequency.exponentialRampToValueAtTime(1650, now + 0.14);
      bp.frequency.exponentialRampToValueAtTime(760, now + 0.26);
      bp.Q.setValueAtTime(1.2, now);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.032, now + 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      src.connect(bp);
      bp.connect(g);
      g.connect(c.destination);
      src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
      src.start(now, 0, 0.30);
      tone(165, 0.06, 'triangle', 0.026, 108, 0.16);
    },
    // Soft parchment roll-up on close
    scrollClose() {
      noiseBurst(950, 1.4, 0.10, 0.022, 0);
      tone(190, 0.055, 'triangle', 0.022, 130, 0.03);
    },
    // Warm medieval horn fifth on matchmaking start (zero harsh buzz)
    searchStart() {
      tone(146.83, 0.32, 'triangle', 0.046, 146.83, 0);
      tone(220.00, 0.38, 'triangle', 0.044, 220.00, 0.05);
      tone(293.66, 0.30, 'sine', 0.026, 293.66, 0.10);
    },
    // Cathedral bronze bell triad on match found
    matchFound() {
      tone(293.66, 0.34, 'triangle', 0.058, 293, 0);
      tone(440.00, 0.38, 'triangle', 0.054, 439, 0.085);
      tone(587.33, 0.52, 'sine', 0.062, 586, 0.17);
    },
    // Crisp metallic gold coin clink
    coin() {
      tone(1980, 0.065, 'sine', 0.032, 2040, 0);
      tone(2640, 0.10, 'sine', 0.030, 2720, 0.05);
    }
  };
})();
