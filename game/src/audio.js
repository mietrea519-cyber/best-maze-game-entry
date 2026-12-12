// Emberdeep — all sound is synthesized with WebAudio: soft stone footsteps,
// brass keys, creaking doors, ember chimes and a low cave drone. No files.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let ambientNodes = null;

  /** Browsers need a user gesture first; call from click/key handlers. */
  function ensureStarted() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startCaveDrone();
  }

  function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, { gain = 0.15, freq = 800, delay = 0 } = {}) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(master);
    src.start(t0);
  }

  function startCaveDrone() {
    const g = ctx.createGain();
    g.gain.value = 0.035;
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 55;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 55 * 1.5 + 0.4;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.015;
    lfo.connect(lfoGain).connect(g.gain);
    o1.connect(g); o2.connect(g); g.connect(master);
    o1.start(); o2.start(); lfo.start();
    ambientNodes = { g, o1, o2, lfo };
  }

  return {
    ensureStarted,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    playStep() { noiseBurst(0.07, { gain: 0.05, freq: 500 }); },
    playBump() { tone(90, 0.12, { type: 'triangle', gain: 0.16, slideTo: 60 }); },
    playLocked() {
      tone(1400, 0.08, { type: 'square', gain: 0.05 });
      tone(950, 0.12, { type: 'square', gain: 0.05, delay: 0.07 });
    },
    playKey() {
      tone(1568, 0.16, { gain: 0.14 });
      tone(2093, 0.24, { gain: 0.14, delay: 0.09 });
    },
    playDoor() {
      noiseBurst(0.5, { gain: 0.12, freq: 320 });
      tone(98, 0.55, { type: 'sawtooth', gain: 0.05, slideTo: 73 });
      tone(1319, 0.2, { gain: 0.08, delay: 0.32 });
    },
    playEmber(combo = 0) {
      const base = 880 * Math.pow(2, Math.min(combo, 8) / 12);
      tone(base, 0.22, { gain: 0.13 });
      tone(base * 2, 0.3, { gain: 0.07, delay: 0.05 });
    },
    playOil() { tone(520, 0.3, { type: 'triangle', gain: 0.14, slideTo: 780 }); },
    playTrap() {
      noiseBurst(0.25, { gain: 0.22, freq: 1800 });
      tone(220, 0.3, { type: 'sawtooth', gain: 0.12, slideTo: 110 });
    },
    playCompass() { tone(1175, 0.35, { gain: 0.1, slideTo: 1568 }); },
    playClick() { tone(660, 0.07, { type: 'triangle', gain: 0.1 }); },
    playWin() {
      [523, 659, 784, 1047].forEach((f, i) =>
        tone(f, 0.42, { type: 'triangle', gain: 0.16, delay: i * 0.13 }));
      tone(1568, 0.7, { gain: 0.1, delay: 0.55 });
    },
    playLose() {
      [392, 330, 262, 196].forEach((f, i) =>
        tone(f, 0.5, { type: 'triangle', gain: 0.15, delay: i * 0.18 }));
    },
  };
}
