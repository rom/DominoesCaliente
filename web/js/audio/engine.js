// Dominoes Caliente: shared audio engine.
//
// One lazily created AudioContext and the mixer every sound goes through:
//
//   tracks ─► musicBus ─► air shelf ─► musicDuck ─┐
//     └─► musicVerbIn ─► convolver ─► musicBus     │
//   sfx ───► sfxBus ──────────────────────────────┼─► master ─► glue comp ─► limiter ─► out
//     └─► sfxVerbIn ─► convolver ─► sfxBus
//
// The context is created on the first user gesture (browsers refuse to start
// audio before one). Until then every public call is a harmless no-op. The
// reverb impulse responses, noise buffers and periodic waves are generated in
// code: the game ships no audio files at all.
//
// For tests and offline rendering an OfflineAudioContext can be injected with
// useContext(); the music scheduler then runs only when pumped explicitly.

const S = {
  ctx: null,
  offline: false,
  nodes: null,
  musicVol: 0.8,
  sfxVol: 0.9,
  muted: false,
  userSuspended: false,
  unlockCbs: [],
  waves: new Map(),
  noise: null,
};

/** Perceptual slider → gain (quadratic feels even across the range). */
const volToGain = (v) => {
  const x = Math.min(1, Math.max(0, Number(v) || 0));
  return x * x;
};

function buildGraph(ctx) {
  const g = (v = 1) => {
    const n = ctx.createGain();
    n.gain.value = v;
    return n;
  };
  const out = g(S.muted ? 0 : 1);
  const master = g(0.78);

  // Gentle glue compressor, then a fast brick-wall-ish limiter for safety.
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -20;
  glue.knee.value = 8;
  glue.ratio.value = 2.5;
  glue.attack.value = 0.012;
  glue.release.value = 0.25;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.1;

  master.connect(glue).connect(limiter).connect(out).connect(ctx.destination);

  const musicBus = g(volToGain(S.musicVol));
  const musicDuck = g(1);
  const air = ctx.createBiquadFilter(); // a little sparkle on the synthesised mix
  air.type = 'highshelf';
  air.frequency.value = 4000;
  air.gain.value = 2.5;
  musicBus.connect(air).connect(musicDuck).connect(master);
  const sfxBus = g(volToGain(S.sfxVol));
  sfxBus.connect(master);

  const ir = makeImpulse(ctx, 1.9, 2.6);
  const musicVerb = ctx.createConvolver();
  musicVerb.buffer = ir;
  const musicVerbIn = g(1);
  musicVerbIn.connect(musicVerb).connect(musicBus);
  const sfxVerb = ctx.createConvolver();
  sfxVerb.buffer = makeImpulse(ctx, 1.3, 3.2);
  const sfxVerbIn = g(1);
  sfxVerbIn.connect(sfxVerb).connect(sfxBus);

  return { out, master, musicBus, musicDuck, sfxBus, musicVerbIn, sfxVerbIn };
}

/**
 * Stereo reverb impulse: decaying noise whose high frequencies die faster
 * (a one-pole low-pass that closes over time), plus a few early reflections.
 */
function makeImpulse(ctx, seconds, decay) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    let seed = 0x9e3779b9 ^ (ch * 0x85ebca6b);
    const rnd = () => {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      return ((seed >>> 0) / 4294967296) * 2 - 1;
    };
    for (let i = 0; i < len; i++) {
      const x = i / len;
      const coef = 0.85 - 0.75 * x; // brightness falls with time
      lp += coef * (rnd() - lp);
      d[i] = lp * Math.pow(1 - x, decay);
    }
    // a handful of early reflections, different per side for width
    const taps = ch ? [0.011, 0.019, 0.031, 0.047] : [0.009, 0.023, 0.029, 0.041];
    taps.forEach((t, k) => {
      const i = Math.floor(t * rate);
      if (i < len) d[i] += (k % 2 ? -0.5 : 0.6) / (1 + k);
    });
    // soft fade-in removes a click at the very start
    for (let i = 0; i < 64 && i < len; i++) d[i] *= i / 64;
  }
  return buf;
}

function adopt(ctx) {
  S.ctx = ctx;
  S.offline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
  S.waves.clear();
  S.noise = null;
  S.nodes = buildGraph(ctx);
  const cbs = S.unlockCbs.splice(0);
  cbs.forEach((cb) => cb());
}

/** Create (once) and resume the AudioContext. Call from a user gesture. */
function unlock() {
  if (!S.ctx) {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return Promise.resolve(false);
    let ctx;
    try {
      ctx = new AC({ latencyHint: 'interactive' });
    } catch {
      return Promise.resolve(false);
    }
    adopt(ctx);
  }
  if (S.offline || S.userSuspended || (typeof document !== 'undefined' && document.hidden)) {
    return Promise.resolve(true);
  }
  return S.ctx.resume().then(() => true, () => false);
}

function setRamp(param, value) {
  const t = S.ctx.currentTime;
  param.cancelScheduledValues(t);
  param.setTargetAtTime(value, t, 0.04);
}

const API = {
  get ctx() { return S.ctx; },
  get master() { return S.nodes && S.nodes.master; },
  get musicBus() { return S.nodes && S.nodes.musicBus; },
  get sfxBus() { return S.nodes && S.nodes.sfxBus; },
  get unlocked() { return !!S.ctx; },
  unlock,
  setMusicVolume(v) {
    S.musicVol = v;
    if (S.nodes) setRamp(S.nodes.musicBus.gain, volToGain(v));
  },
  setSfxVolume(v) {
    S.sfxVol = v;
    if (S.nodes) setRamp(S.nodes.sfxBus.gain, volToGain(v));
  },
  setMuted(m) {
    S.muted = !!m;
    if (S.nodes) setRamp(S.nodes.out.gain, S.muted ? 0 : 1);
  },
  /** Pause all audio (e.g. game paused); survives tab visibility changes. */
  suspend() {
    S.userSuspended = true;
    if (S.ctx && !S.offline) S.ctx.suspend().catch(() => {});
  },
  resume() {
    S.userSuspended = false;
    if (S.ctx && !S.offline && !(typeof document !== 'undefined' && document.hidden)) {
      S.ctx.resume().catch(() => {});
    }
  },
};

/** The public audio facade. */
export function audio() {
  return API;
}

// ---------------------------------------------------------------------------
// Internals shared by music.js and sfx.js
// ---------------------------------------------------------------------------

/** The live context, or null before unlock (callers then do nothing). */
export function ctxOrNull() {
  return S.ctx;
}

export function isOffline() {
  return S.offline;
}

export function buses() {
  return S.nodes;
}

/** Run cb once the context exists (immediately if it already does). */
export function onUnlock(cb) {
  if (S.ctx) cb();
  else S.unlockCbs.push(cb);
}

/** Test hook: route everything into a given (usually Offline) AudioContext. */
export function useContext(ctx) {
  adopt(ctx);
}

/** 2 s of mono white noise, shared by every noise-based voice. */
export function noiseBuffer() {
  if (!S.noise) {
    const ctx = S.ctx;
    const len = ctx.sampleRate * 2;
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let seed = 22222;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      d[i] = (seed / 0x3fffffff) - 1;
    }
    S.noise = b;
  }
  return S.noise;
}

/**
 * Cached PeriodicWave from a harmonic amplitude table (index 1 = fundamental).
 * Used for piano, guitars, reeds and bass timbres at the cost of a single
 * oscillator per voice.
 */
export function periodicWave(name, harmonics) {
  let w = S.waves.get(name);
  if (!w) {
    const n = harmonics.length;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let i = 1; i < n; i++) imag[i] = harmonics[i];
    w = S.ctx.createPeriodicWave(real, imag);
    S.waves.set(name, w);
  }
  return w;
}

/**
 * Temporarily lower the music (for fanfares and big hits). depth is the
 * fraction removed (0..1).
 */
export function duckMusic(depth = 0.5, hold = 0.6, release = 0.8) {
  if (!S.nodes) return;
  const p = S.nodes.musicDuck.gain;
  const t = S.ctx.currentTime;
  p.cancelScheduledValues(t);
  p.setTargetAtTime(1 - depth, t, 0.03);
  p.setTargetAtTime(1, t + hold, release / 3);
}

/**
 * Helper for building one short-lived voice. Sources are started/stopped at
 * the given times and every node is disconnected when the last one ends, so
 * nothing leaks.
 */
export function voice(dest, gain = 0) {
  const ctx = dest.context; // may be a helper OfflineAudioContext (sample cache)
  const out = ctx.createGain();
  out.gain.value = gain;
  out.connect(dest);
  const nodes = [out];
  let last = null;
  let lastStop = -1;
  return {
    ctx,
    out,
    node(n) {
      nodes.push(n);
      return n;
    },
    src(s, start, stop, offset) {
      if (offset === undefined) s.start(start);
      else s.start(start, offset);
      s.stop(stop);
      nodes.push(s);
      if (stop >= lastStop) {
        lastStop = stop;
        last = s;
      }
      return s;
    },
    done() {
      if (last) {
        last.onended = () => {
          for (const n of nodes) n.disconnect();
        };
      }
      return lastStop;
    },
  };
}

// ---------------------------------------------------------------------------
// Browser glue: unlock on the first gesture, pause while the tab is hidden.
// ---------------------------------------------------------------------------

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const events = ['pointerdown', 'keydown', 'touchend'];
  const onGesture = () => {
    unlock().then((ok) => {
      if (ok && S.ctx && S.ctx.state === 'running') {
        events.forEach((e) => window.removeEventListener(e, onGesture, true));
      }
    });
  };
  events.forEach((e) => window.addEventListener(e, onGesture, { capture: true, passive: true }));

  document.addEventListener('visibilitychange', () => {
    if (!S.ctx || S.offline) return;
    if (document.hidden) S.ctx.suspend().catch(() => {});
    else if (!S.userSuspended) S.ctx.resume().catch(() => {});
  });
}
