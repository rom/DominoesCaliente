// Dominoes Caliente: procedural Latin music.
//
// Every track is synthesised live with the Web Audio API. A track is built
// deterministically from (level, scene) or a named theme: the scene chooses
// the musical style (son montuno, danzón, bossa, cha-cha-chá, bolero, latin
// jazz, salsa, mambo, latin house, rumba flamenca, bachata, cumbia, merengue,
// reggaeton), and a seed derived from the level chooses key, tempo, clave
// direction, chord progressions, pattern variants, drum tuning and the lead
// instrument. Bosses (10, 20, 30) get a minor-key "descarga" with brass and
// taiko; the megaboss (40) an epic version with choir and timpani.
//
// Time grid: one step is a 16th note, a bar is 16 steps and the clave cycle
// is 32 steps (two bars). Patterns are written as strings, one character per
// step ('.' = rest, upper case = accent) and always in 3-2 clave; tracks in
// 2-3 rotate clave-bound patterns by one bar.
//
// Form: intro → A → B → A → C (mambo / break) → B → (loop to A). On every pass
// the lead melody is re-generated, percussion patterns alternate and the
// intensity setting adds or removes layers, so the loop does not get stale.
//
// Scheduling: a lookahead scheduler (setTimeout every 25 ms, events placed up
// to 100 ms ahead in AudioContext time), seamless loops and 1.5 s
// equal-power crossfades between tracks.

import {
  ctxOrNull, isOffline, buses, onUnlock, noiseBuffer, periodicWave, voice,
} from './engine.js';
import { sceneForLevel } from '../engine/campaign.js';

const LOOKAHEAD = 0.1; // seconds of audio scheduled ahead
const TICK_MS = 25;
const CROSSFADE = 1.5;

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mod12 = (x) => ((x % 12) + 12) % 12;

/** mulberry32: small, fast, deterministic PRNG. */
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

/** Pattern literal: spaces and bars are only for readability. */
function pat(s) {
  const p = s.replace(/[\s|]/g, '');
  if (p.length !== 16 && p.length !== 32) throw new Error(`pattern length ${p.length}: ${s}`);
  return p;
}

/** Attack to peak, then exponential decay with time constant tau. */
function pluck(param, t, peak, attack, tau) {
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.setTargetAtTime(0, t + attack, tau);
}

/** Attack, decay to sustain, release at t+dur. Returns the stop time. */
function adsr(param, t, peak, attack, decayTau, sustain, dur, release) {
  const hold = Math.max(dur, attack + 0.005);
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.setTargetAtTime(peak * sustain, t + attack, decayTau);
  param.setTargetAtTime(0, t + hold, release);
  return t + hold + release * 6;
}

/**
 * Filter sweep from its current value to `to` over `sec`. A finite ramp (not
 * setTargetAtTime) so the filter turns static, and cheap, when it ends.
 */
function sweepTo(param, t, to, sec) {
  param.setValueAtTime(param.value, t);
  param.exponentialRampToValueAtTime(to, t + sec);
}

function osc(v, type, freq, detune = 0) {
  const o = v.ctx.createOscillator();
  if (typeof type === 'string') o.type = type;
  else o.setPeriodicWave(type);
  o.frequency.value = freq;
  o.detune.value = detune;
  return o;
}

function filter(v, type, freq, q = 0.7) {
  const f = v.node(v.ctx.createBiquadFilter());
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

function gainNode(v, value) {
  const g = v.node(v.ctx.createGain());
  g.gain.value = value;
  return g;
}

function noiseSrc(v) {
  const s = v.ctx.createBufferSource();
  s.buffer = noiseBuffer();
  return s;
}

const noiseOffset = () => Math.random() * 1.6;

/** Delayed vibrato on one or more oscillators (cents). */
function vibrato(v, oscs, t, end, rate, cents, delay) {
  const lfo = osc(v, 'sine', rate);
  const amt = gainNode(v, 0);
  amt.gain.setValueAtTime(0, t);
  amt.gain.setValueAtTime(0, t + delay);
  amt.gain.linearRampToValueAtTime(cents, t + delay + 0.25);
  lfo.connect(amt);
  oscs.forEach((o) => amt.connect(o.detune));
  v.src(lfo, t, end);
}

// Harmonic tables for PeriodicWave timbres (index 1 = fundamental).
const harm = (n, f) => Array.from({ length: n + 1 }, (_, i) => (i ? f(i) : 0));
const WAVES = {
  pianoBody: harm(10, (n) => Math.pow(n, -2.2)),
  pianoBright: harm(18, (n) => (n < 2 ? 0 : Math.pow(n, -1.1) * (n % 7 === 0 ? 0.3 : 1))),
  nylon: harm(14, (n) => Math.abs(Math.sin(n * Math.PI * 0.18)) / Math.pow(n, 1.1)),
  steel: harm(20, (n) => Math.abs(Math.sin(n * Math.PI * 0.12)) / n),
  reed: harm(16, (n) => (n % 2 ? 1 : 0.55) / n),
  bass: harm(8, (n) => [0, 1, 0.55, 0.3, 0.16, 0.08, 0.05, 0.03, 0.02][n]),
};
const wave = (name) => periodicWave(name, WAVES[name]);

let shaperCurve = null;
function softClipCurve() {
  if (!shaperCurve) {
    shaperCurve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 511.5) - 1;
      shaperCurve[i] = Math.tanh(2.2 * x) / Math.tanh(2.2);
    }
  }
  return shaperCurve;
}

// ---------------------------------------------------------------------------
// Percussion voices. Signature: (dest, time, stroke, velocity, track)
// stroke is the lower-cased pattern character.
// ---------------------------------------------------------------------------

/** Pitched membrane/wood hit with a short downward pitch glide. */
function tone(dest, t, f0, f1, tau, vel, type = 'sine', glide = 0.03) {
  const v = voice(dest);
  const o = osc(v, type, f0);
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + glide);
  o.connect(v.out);
  pluck(v.out.gain, t, vel, 0.002, tau);
  v.src(o, t, t + 0.002 + tau * 7);
  v.done();
}

/** Filtered noise burst. */
function hiss(dest, t, type, freq, q, tau, vel, attack = 0.001) {
  const v = voice(dest);
  const s = noiseSrc(v);
  s.connect(filter(v, type, freq, q)).connect(v.out);
  pluck(v.out.gain, t, vel, attack, tau);
  v.src(s, t, t + attack + tau * 7, noiseOffset());
  v.done();
}

/** Amplitude-modulated band-passed noise: güiro / güira / guacharaca scrape. */
function scrape(dest, t, dur, freq, rate, vel) {
  const v = voice(dest);
  const s = noiseSrc(v);
  const bp = filter(v, 'bandpass', freq, 1.4);
  const am = gainNode(v, 0.5);
  const lfo = osc(v, 'square', rate);
  const lfoAmt = gainNode(v, 0.5);
  lfo.connect(lfoAmt).connect(am.gain);
  s.connect(bp).connect(am).connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vel, t + Math.min(0.02, dur * 0.3));
  g.setValueAtTime(vel, t + dur * 0.7);
  g.linearRampToValueAtTime(0, t + dur);
  v.src(s, t, t + dur + 0.01, noiseOffset());
  v.src(lfo, t, t + dur + 0.01);
  v.done();
}

/** Hand clap: three quick noise bursts and a short tail. */
function clap(dest, t, vel, muted = false) {
  const v = voice(dest);
  const s = noiseSrc(v);
  s.connect(filter(v, muted ? 'lowpass' : 'bandpass', muted ? 900 : 1300, muted ? 0.7 : 0.9))
    .connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  for (let k = 0; k < 3; k++) {
    const tk = t + k * 0.009;
    g.setValueAtTime(vel, tk + 0.001);
    g.setTargetAtTime(vel * 0.1, tk + 0.001, 0.003);
  }
  g.setTargetAtTime(0, t + 0.03, muted ? 0.025 : 0.06);
  v.src(s, t, t + 0.45, noiseOffset());
  v.done();
}

/** Metallic bell: two detuned square waves through a band-pass (808-style). */
function metal(dest, t, f, vel, tau, ratio = 1.48) {
  const v = voice(dest);
  const bp = filter(v, 'bandpass', f * 2.1, 1.2);
  const hp = filter(v, 'highpass', 380);
  const oscs = [osc(v, 'square', f), osc(v, 'square', f * ratio)];
  oscs.forEach((o) => o.connect(bp));
  bp.connect(hp).connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vel, t + 0.001);
  g.setTargetAtTime(vel * 0.3, t + 0.001, 0.012);
  g.setTargetAtTime(0, t + 0.025, tau);
  const end = t + 0.03 + tau * 7;
  oscs.forEach((o) => v.src(o, t, end));
  v.done();
}

export const DRUMS = {
  conga(d, t, c, vel, tr) {
    const f = tr.tune.conga;
    if (c === 'o') { // open tone
      tone(d, t, f * 1.12, f, 0.075, vel);
      tone(d, t, f * 1.55, f * 1.5, 0.03, vel * 0.18, 'triangle');
      hiss(d, t, 'bandpass', 1800, 1.2, 0.006, vel * 0.3);
    } else if (c === 'b') { // tumba (low drum) open tone
      tone(d, t, f * 0.84, f * 0.75, 0.09, vel);
      hiss(d, t, 'bandpass', 1300, 1.2, 0.006, vel * 0.25);
    } else if (c === 's') { // slap
      hiss(d, t, 'bandpass', 2600, 1.1, 0.03, vel * 0.85);
      tone(d, t, f * 1.9, f * 1.65, 0.02, vel * 0.4);
    } else if (c === 'h') { // heel / bass muff
      tone(d, t, f * 0.7, f * 0.62, 0.035, vel * 0.45);
    } else { // 't' toe: a soft touch
      hiss(d, t, 'bandpass', 1500, 0.8, 0.01, vel * 0.22);
      tone(d, t, f * 1.05, f, 0.012, vel * 0.15);
    }
  },
  bongo(d, t, c, vel, tr) {
    const f = tr.tune.bongo;
    if (c === 'h') { // macho (small drum)
      tone(d, t, f * 1.1, f, 0.045, vel * 0.8);
      hiss(d, t, 'bandpass', 3200, 1.5, 0.005, vel * 0.35);
    } else if (c === 'o') { // hembra open
      tone(d, t, f * 0.72, f * 0.66, 0.065, vel);
      hiss(d, t, 'bandpass', 2400, 1.5, 0.005, vel * 0.3);
    } else { // 'l' thumb on the hembra
      tone(d, t, f * 0.7, f * 0.66, 0.03, vel * 0.5);
    }
  },
  /** Hand-held cowbell (campana / cencerro): 'o' open mouth, 'c' closed neck. */
  bell(d, t, c, vel, tr) {
    const f = tr.tune.bell * (c === 'c' ? 1.07 : 1);
    metal(d, t, f, vel * 0.55, c === 'c' ? 0.025 : 0.1);
  },
  clave(d, t, c, vel) {
    tone(d, t, 2500, 2480, 0.028, vel * 0.7, 'sine', 0.01);
    tone(d, t, 5100, 5000, 0.008, vel * 0.12, 'sine', 0.01);
  },
  guiro(d, t, c, vel, tr) {
    if (c === 'l') scrape(d, t, Math.min(0.24, tr.stepDur * 3.2), 3600, 34, vel * 0.5);
    else scrape(d, t, Math.min(0.07, tr.stepDur * 0.9), 3900, 46, vel * 0.4);
  },
  /** Merengue/bachata metal güira: brighter, faster ridges. */
  guira(d, t, c, vel, tr) {
    if (c === 'l') scrape(d, t, Math.min(0.2, tr.stepDur * 2.4), 7000, 60, vel * 0.32);
    else hiss(d, t, 'highpass', 6500, 0.7, 0.022, vel * 0.35, 0.004);
  },
  maracas(d, t, c, vel) {
    hiss(d, t, 'highpass', 4800, 0.8, 0.028, vel * 0.32, 0.007);
  },
  shaker(d, t, c, vel) {
    hiss(d, t, 'bandpass', 6500, 0.9, 0.02, vel * 0.3, 0.006);
  },
  timbales(d, t, c, vel, tr) {
    const f = tr.tune.timbal;
    if (c === 'h' || c === 'l' || c === 'r') {
      const ff = c === 'l' ? f * 0.75 : f;
      tone(d, t, ff * 1.06, ff, 0.13, vel * 0.7);
      tone(d, t, ff * 2.3, ff * 2.25, 0.07, vel * 0.18, 'triangle');
      hiss(d, t, 'bandpass', 3000, 0.8, c === 'r' ? 0.05 : 0.01, vel * (c === 'r' ? 0.9 : 0.3));
    } else if (c === 'b') { // mambo bell on the timbal stand
      metal(d, t, tr.tune.bell * 1.32, vel * 0.5, 0.06, 1.5);
    } else { // 'c' cáscara: stick on the shell
      hiss(d, t, 'bandpass', 3400, 2.5, 0.016, vel * 0.55);
      tone(d, t, 1400, 1300, 0.012, vel * 0.2);
    }
  },
  kick(d, t, c, vel) {
    tone(d, t, 150, 47, 0.12, vel * 1.1, 'sine', 0.07);
    hiss(d, t, 'lowpass', 3000, 0.7, 0.004, vel * 0.3);
  },
  snare(d, t, c, vel) {
    hiss(d, t, 'bandpass', 1900, 0.7, c === 's' ? 0.055 : 0.03, vel * 0.7);
    tone(d, t, 230, 180, 0.04, vel * 0.35, 'triangle');
  },
  rim(d, t, c, vel) {
    tone(d, t, 1750, 1700, 0.012, vel * 0.45, 'triangle', 0.01);
    hiss(d, t, 'bandpass', 2800, 1.5, 0.008, vel * 0.35);
  },
  clap(d, t, c, vel) {
    clap(d, t, vel * 0.7);
  },
  palmas(d, t, c, vel) {
    clap(d, t, vel * 0.65, c === 'm');
  },
  hat(d, t, c, vel) {
    hiss(d, t, 'highpass', 7500, 0.7, c === 'o' ? 0.11 : 0.014, vel * 0.3, 0.002);
  },
  cajon(d, t, c, vel) {
    if (c === 'b') {
      tone(d, t, 115, 72, 0.08, vel, 'sine', 0.04);
      hiss(d, t, 'lowpass', 500, 0.7, 0.02, vel * 0.3);
    } else {
      const g = c === 'g' ? 0.35 : 1;
      hiss(d, t, 'bandpass', 2300, 0.8, 0.045, vel * 0.6 * g);
      hiss(d, t, 'highpass', 4500, 0.7, 0.07, vel * 0.18 * g, 0.004);
    }
  },
  tambora(d, t, c, vel) {
    if (c === 'b') tone(d, t, 165, 118, 0.08, vel, 'sine', 0.03);
    else if (c === 's') {
      hiss(d, t, 'bandpass', 1600, 1, 0.03, vel * 0.6);
      tone(d, t, 260, 230, 0.03, vel * 0.3);
    } else { // 'r' stick on the rim
      tone(d, t, 900, 880, 0.014, vel * 0.3, 'triangle', 0.01);
      hiss(d, t, 'bandpass', 3500, 1.4, 0.012, vel * 0.35);
    }
  },
  taiko(d, t, c, vel) {
    const big = c === 't' && vel > 0.85;
    tone(d, t, big ? 100 : 130, big ? 52 : 70, big ? 0.24 : 0.14, vel, 'sine', 0.07);
    hiss(d, t, 'lowpass', 700, 0.8, 0.05, vel * 0.35);
  },
  /** Timpani tuned to the current chord root ('t') or its fifth ('f'). */
  timpani(d, t, c, vel, tr) {
    const ch = tr.chordNow || tr.def.tonicChord;
    let m = 41 + mod12(ch.root - 5);
    if (c === 'f') m = 41 + mod12(ch.root + 7 - 5);
    const f = mtof(m);
    tone(d, t, f * 1.02, f, 0.45, vel * 0.8, 'sine', 0.05);
    tone(d, t, f * 1.5, f * 1.5, 0.25, vel * 0.25, 'sine', 0.05);
    tone(d, t, f * 1.99, f * 1.98, 0.16, vel * 0.12, 'sine', 0.05);
    hiss(d, t, 'lowpass', 900, 0.7, 0.02, vel * 0.25);
  },
  crash(d, t, c, vel) {
    hiss(d, t, 'highpass', 4200, 0.6, 0.45, vel * 0.22, 0.003);
    hiss(d, t, 'bandpass', 8500, 1.2, 0.25, vel * 0.15, 0.003);
  },
};


// ---------------------------------------------------------------------------
// Percussion sample cache
// ---------------------------------------------------------------------------
//
// Synthesising every drum stroke live costs a handful of nodes per hit. When
// music starts, each stroke above is rendered once (two variants) into a
// buffer with an OfflineAudioContext; afterwards a hit is a single buffer
// source, re-tuned with playbackRate. Until the cache is ready the live
// voices are used.

const KIT_TUNE = { conga: 220, bongo: 540, bell: 580, timbal: 400 };
const KIT_TRACK = {
  tune: KIT_TUNE, stepDur: 0.075, chordNow: { root: 5, pcs: [5, 9, 0] }, def: {},
};
const KIT_STROKES = {
  conga: 'obsht', bongo: 'hol', bell: 'oc', clave: 'x', guiro: 'ls', guira: 'ls', maracas: 'm',
  shaker: 's', timbales: 'hlrbc', kick: 'k', snare: 'sx', rim: 'x', clap: 'x', palmas: 'xm',
  hat: 'co', cajon: 'bsg', tambora: 'bsr', taiko: 'tT', timpani: 't', crash: 'x',
};
const KIT_LONG = new Set(['timpani', 'crash', 'taiko']);
const KIT_VARIANTS = 2;
const TIMPANI_BASE = 41; // KIT_TRACK's chord root F → F2
const kit = { rate: 0, buffers: null, promise: null };

/** Render the percussion kit for the context's sample rate (once). */
function ensureKit(ctx) {
  if (kit.rate === ctx.sampleRate && kit.promise) return kit.promise;
  const OAC = globalThis.OfflineAudioContext;
  if (!OAC) return Promise.resolve();
  kit.rate = ctx.sampleRate;
  kit.buffers = null;
  const slots = [];
  let at = 0.005;
  for (const [inst, strokes] of Object.entries(KIT_STROKES)) {
    for (const c of strokes) {
      const long = KIT_LONG.has(inst);
      for (let k = 0; k < (long ? 1 : KIT_VARIANTS); k++) { // ~8 MB in total
        const len = long ? 2 : 0.45;
        slots.push({ inst, c, at, len });
        at += len;
      }
    }
  }
  const off = new OAC(1, Math.ceil(at * ctx.sampleRate), ctx.sampleRate);
  const dest = off.createGain();
  dest.connect(off.destination);
  for (const sl of slots) {
    // taiko: upper case is the big accented drum (velocity > 0.85 in DRUMS.taiko)
    const vel = sl.inst === 'taiko' && sl.c === 't' ? 0.8 : 1;
    DRUMS[sl.inst](dest, sl.at, sl.c === 'T' ? 't' : sl.c, vel, KIT_TRACK);
  }
  kit.promise = off.startRendering().then((rendered) => {
    const data = rendered.getChannelData(0);
    const map = new Map();
    for (const sl of slots) {
      const i0 = Math.floor(sl.at * ctx.sampleRate);
      const n = Math.floor(sl.len * ctx.sampleRate) - 8;
      const b = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = b.getChannelData(0);
      d.set(data.subarray(i0, i0 + n));
      const fade = Math.min(n, 512); // tidy tail
      for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
      const key = `${sl.inst}:${sl.c}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(b);
    }
    if (kit.rate === ctx.sampleRate) kit.buffers = map;
  }, () => {});
  return kit.promise;
}

/** Sample playback rate that re-tunes a cached stroke for this track. */
function kitRate(inst, c, tr) {
  switch (inst) {
    case 'conga': return tr.tune.conga / KIT_TUNE.conga;
    case 'bongo': return tr.tune.bongo / KIT_TUNE.bongo;
    case 'bell': return tr.tune.bell / KIT_TUNE.bell;
    case 'timbales':
      if (c === 'b') return tr.tune.bell / KIT_TUNE.bell;
      return c === 'c' ? 1 : tr.tune.timbal / KIT_TUNE.timbal;
    case 'timpani': {
      const pc = c === 'f' ? tr.chordNow.root + 7 : tr.chordNow.root;
      return Math.pow(2, (41 + mod12(pc - 5) - TIMPANI_BASE) / 12);
    }
    default: return 1;
  }
}

/** Play a percussion stroke from the cache; false if it is not cached yet. */
function playKit(dest, t, inst, c, vel, tr) {
  if (!kit.buffers) return false;
  let key = `${inst}:${c === 'f' && inst === 'timpani' ? 't' : c}`;
  let gain = vel;
  if (inst === 'taiko') {
    key = vel > 0.85 ? 'taiko:T' : 'taiko:t';
    gain = vel > 0.85 ? vel : vel / 0.8;
  }
  const variants = kit.buffers.get(key);
  if (!variants) return false;
  const ctx = dest.context;
  const src = ctx.createBufferSource();
  src.buffer = variants[Math.floor(Math.random() * variants.length)];
  src.playbackRate.value = kitRate(inst, c, tr) * (1 + (Math.random() - 0.5) * 0.02);
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g).connect(dest);
  src.onended = () => {
    src.disconnect();
    g.disconnect();
  };
  src.start(t);
  return true;
}

// ---------------------------------------------------------------------------
// Pitched instruments. Signature: (dest, time, midi, velocity, durSec)
// ---------------------------------------------------------------------------

export const INSTRUMENTS = {
  /** Piano: a mellow body plus upper partials that die away faster (no filter). */
  piano(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const body = osc(v, wave('pianoBody'), f, -2.5);
    const hi = osc(v, wave('pianoBright'), f, 3);
    const hg = gainNode(v, 0);
    pluck(hg.gain, t, 0.5 + 0.7 * vel, 0.002, 0.08 + 0.18 * vel);
    body.connect(v.out);
    hi.connect(hg).connect(v.out);
    const tau = clamp(1.6 - (m - 40) * 0.025, 0.35, 1.6);
    const g = v.out.gain;
    pluck(g, t, vel * 0.25, 0.003, tau);
    g.setTargetAtTime(0, t + dur, 0.07); // damper
    const end = t + Math.min(dur + 0.45, 0.003 + tau * 6);
    v.src(body, t, end);
    v.src(hi, t, end);
    v.done();
  },
  rhodes(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const car = osc(v, 'sine', f);
    const mod = osc(v, 'sine', f);
    const idx = gainNode(v, 0);
    pluck(idx.gain, t, f * (1.2 + vel * 1.6), 0.002, 0.18);
    mod.connect(idx).connect(car.frequency);
    car.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.38, 0.004, 0.9, 0.35, dur, 0.12);
    v.src(car, t, end);
    v.src(mod, t, end);
    v.done();
  },
  vibes(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const trem = gainNode(v, 0.8);
    const lfo = osc(v, 'sine', 5.2);
    const lfoAmt = gainNode(v, 0.2);
    lfo.connect(lfoAmt).connect(trem.gain);
    const a = osc(v, 'sine', f);
    const b = osc(v, 'sine', f * 4);
    const bg = gainNode(v, 0);
    pluck(bg.gain, t, 0.22, 0.001, 0.12);
    a.connect(trem);
    b.connect(bg).connect(trem);
    trem.connect(v.out);
    const g = v.out.gain;
    pluck(g, t, vel * 0.4, 0.002, 1.1);
    g.setTargetAtTime(0, t + Math.max(dur, 0.25), 0.25);
    const end = t + Math.max(dur, 0.25) + 1.5;
    [a, b, lfo].forEach((o) => v.src(o, t, end));
    v.done();
  },
  marimba(d, t, m, vel) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'sine', f);
    const b = osc(v, 'sine', f * 3.93);
    const bg = gainNode(v, 0);
    pluck(bg.gain, t, 0.28, 0.001, 0.035);
    a.connect(v.out);
    b.connect(bg).connect(v.out);
    const tau = clamp(0.5 - (m - 48) * 0.008, 0.12, 0.5);
    pluck(v.out.gain, t, vel * 0.5, 0.002, tau);
    const end = t + tau * 7;
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
    hiss(d, t, 'lowpass', 2500, 0.7, 0.004, vel * 0.08);
  },
  nylon(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', Math.min(9000, f * 14), 0.6);
    sweepTo(lp.frequency, t, Math.max(700, f * 3), 0.35);
    const o = osc(v, wave('nylon'), f, (Math.random() - 0.5) * 6);
    o.connect(lp).connect(v.out);
    const tau = clamp(1.1 - (m - 45) * 0.012, 0.35, 1.1);
    const g = v.out.gain;
    pluck(g, t, vel * 0.42, 0.002, tau);
    g.setTargetAtTime(0, t + dur, 0.09);
    v.src(o, t, t + Math.min(dur + 0.6, tau * 6));
    v.done();
  },
  tres(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', Math.min(10000, f * 16), 0.8);
    sweepTo(lp.frequency, t, Math.max(1500, f * 4), 0.3);
    const a = osc(v, wave('steel'), f, -4);
    const b = osc(v, wave('steel'), f * 2, 5); // octave course
    const bg = gainNode(v, 0.45);
    a.connect(lp);
    b.connect(bg).connect(lp);
    lp.connect(v.out);
    const g = v.out.gain;
    pluck(g, t, vel * 0.3, 0.002, 0.45);
    g.setTargetAtTime(0, t + dur, 0.08);
    const end = t + Math.min(dur + 0.5, 2.7);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  /** Baby bass / upright: round pluck with a quick filter close. */
  bass(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 1800, 0.9);
    sweepTo(lp.frequency, t, 650, 0.25);
    const o = osc(v, wave('bass'), f);
    o.connect(lp).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.34, 0.006, 0.5, 0.5, dur, 0.05);
    v.src(o, t, end);
    v.done();
  },
  /** 808-style sub with soft saturation so it still reads on small speakers. */
  sub(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const o = osc(v, 'sine', f);
    o.frequency.setValueAtTime(f * 1.5, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.04);
    const ws = v.node(v.ctx.createWaveShaper());
    ws.curve = softClipCurve();
    const pre = gainNode(v, 1.6);
    o.connect(pre).connect(ws).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.22, 0.004, 0.4, 0.6, dur, 0.06);
    v.src(o, t, end);
    v.done();
  },
  synthbass(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 2400, 5);
    sweepTo(lp.frequency, t, 380, 0.18);
    const o = osc(v, 'sawtooth', f);
    const s = osc(v, 'sine', f / 2);
    const sg = gainNode(v, 0.6);
    o.connect(lp).connect(v.out);
    s.connect(sg).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.45, 0.004, 0.2, 0.6, dur, 0.04);
    v.src(o, t, end);
    v.src(s, t, end);
    v.done();
  },
  trumpet(d, t, m, vel, dur) {
    brass(d, t, m, vel, dur, 1);
  },
  trombone(d, t, m, vel, dur) {
    brass(d, t, m, vel, dur, 0.55);
  },
  sax(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 600, 1.5);
    sweepTo(lp.frequency, t, 900 + 1600 * vel, 0.08);
    const a = osc(v, 'sawtooth', f, -5);
    const b = osc(v, 'square', f, 6);
    const bg = gainNode(v, 0.4);
    a.connect(lp);
    b.connect(bg).connect(lp);
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.2, 0.03, 0.3, 0.8, dur, 0.07);
    if (dur > 0.35) vibrato(v, [a, b], t, end, 5.3, 14, 0.18);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  flute(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const a = osc(v, 'sine', f);
    const b = osc(v, 'triangle', f);
    const bg = gainNode(v, 0.15);
    a.connect(v.out);
    b.connect(bg).connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.3, 0.05, 0.3, 0.85, dur, 0.08);
    vibrato(v, [a, b], t, end, 5, 9, 0.2);
    v.src(a, t, end);
    v.src(b, t, end);
    // breath noise
    const n = noiseSrc(v);
    const bp = filter(v, 'bandpass', f * 2, 3);
    const ng = gainNode(v, 0);
    pluck(ng.gain, t, 0.05 * vel, 0.03, 0.12);
    n.connect(bp).connect(ng).connect(v.out);
    v.src(n, t, end, noiseOffset());
    v.done();
  },
  violin(d, t, m, vel, dur) {
    strings(d, t, m, vel, dur, 0.07, 3200);
  },
  /** Soft string-section pad (slow attack). */
  strings(d, t, m, vel, dur) {
    strings(d, t, m, vel * 0.7, dur, 0.35, 2200);
  },
  accordion(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 3600, 0.6);
    const a = osc(v, wave('reed'), f);
    const b = osc(v, wave('reed'), f, 13); // musette detune
    a.connect(lp);
    b.connect(lp);
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.17, 0.025, 0.4, 0.8, dur, 0.06);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  pluck(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 6500, 3);
    sweepTo(lp.frequency, t, Math.max(500, f * 1.5), 0.25);
    const a = osc(v, 'sawtooth', f, -7);
    const b = osc(v, 'square', f, 7);
    const bg = gainNode(v, 0.5);
    a.connect(lp);
    b.connect(bg).connect(lp);
    lp.connect(v.out);
    const g = v.out.gain;
    pluck(g, t, vel * 0.34, 0.002, 0.28);
    g.setTargetAtTime(0, t + dur, 0.06);
    const end = t + Math.min(dur + 0.4, 1.8);
    v.src(a, t, end);
    v.src(b, t, end);
    v.done();
  },
  pad(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const lp = filter(v, 'lowpass', 1300, 0.6);
    const oscs = [-12, 0, 11].map((c) => osc(v, 'sawtooth', f, c));
    oscs.forEach((o) => o.connect(lp));
    lp.connect(v.out);
    const end = adsr(v.out.gain, t, vel * 0.09, 0.45, 1, 1, dur, 0.5);
    oscs.forEach((o) => v.src(o, t, end));
    v.done();
  },
  /** "Aah" choir: saws through three vowel formants. */
  choir(d, t, m, vel, dur) {
    const v = voice(d);
    const f = mtof(m);
    const oscs = [osc(v, 'sawtooth', f, -8), osc(v, 'sawtooth', f, 9)];
    const mix = gainNode(v, 1);
    oscs.forEach((o) => o.connect(mix));
    [[750, 6, 1], [1150, 7, 0.5], [2850, 9, 0.22]].forEach(([fr, q, g]) => {
      mix.connect(filter(v, 'bandpass', fr, q)).connect(gainNode(v, g)).connect(v.out);
    });
    const end = adsr(v.out.gain, t, vel * 0.5, 0.35, 1, 1, dur, 0.45);
    vibrato(v, oscs, t, end, 4.8, 12, 0.3);
    oscs.forEach((o) => v.src(o, t, end));
    v.done();
  },
};

/** Brass voice: two detuned saws, a "bwah" filter envelope and a lip scoop. */
/**
 * Brass voice: sawtooth through a low-pass with a lip "scoop" into the pitch.
 * Long notes get a second detuned saw, a "bwah" filter envelope and vibrato;
 * short section stabs use a static filter, which is far cheaper.
 */
function brass(d, t, m, vel, dur, bright) {
  const v = voice(d);
  const f = mtof(m);
  const long = dur > 0.3;
  const peak = (900 + 3200 * vel) * bright;
  const lp = filter(v, 'lowpass', peak * 0.7, 1.1);
  if (long) {
    // finite ramps: once they end the filter is static (cheap) again
    const fp = lp.frequency;
    fp.setValueAtTime(350, t);
    fp.linearRampToValueAtTime(peak, t + 0.035);
    fp.exponentialRampToValueAtTime(peak * 0.6, t + 0.3);
    fp.setValueAtTime(peak * 0.6, t + dur);
    fp.exponentialRampToValueAtTime(350, t + dur + 0.12);
  }
  const oscs = long ? [osc(v, 'sawtooth', f, -7), osc(v, 'sawtooth', f, 7)] : [osc(v, 'sawtooth', f)];
  oscs.forEach((o) => {
    o.detune.setValueAtTime(o.detune.value - 45, t);
    o.detune.linearRampToValueAtTime(o.detune.value, t + 0.045);
    o.connect(lp);
  });
  lp.connect(v.out);
  const end = adsr(v.out.gain, t, vel * (long ? 0.2 : 0.3), 0.018, 0.2, 0.75, dur, 0.06);
  if (dur > 0.4) vibrato(v, oscs, t, end, 5.6, 13, 0.22);
  oscs.forEach((o) => v.src(o, t, end));
  v.done();
}

function strings(d, t, m, vel, dur, attack, cutoff) {
  const v = voice(d);
  const f = mtof(m);
  const lp = filter(v, 'lowpass', cutoff, 0.5);
  const a = osc(v, 'sawtooth', f, -6);
  const b = osc(v, 'sawtooth', f, 7);
  a.connect(lp);
  b.connect(lp);
  lp.connect(v.out);
  const end = adsr(v.out.gain, t, vel * 0.12, attack, 0.5, 0.9, dur, 0.22);
  vibrato(v, [a, b], t, end, 5.5, 12, 0.15);
  v.src(a, t, end);
  v.src(b, t, end);
  v.done();
}

// ---------------------------------------------------------------------------
// Harmony
// ---------------------------------------------------------------------------

const ROMAN = { I: 0, II: 2, III: 4, IV: 5, V: 7, VI: 9, VII: 11 };
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  phrygianDom: [0, 1, 4, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
};

/**
 * Parse a roman-numeral chord relative to a tonic pitch class.
 * Upper case = major, lower case = minor; suffixes: 7, maj7, 6, 9, b9, sus4,
 * ° (diminished) and ø (half-diminished). Accidental prefix b/# moves the root.
 */
function parseChord(sym, tonic) {
  const m = /^(b|#)?(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(.*)$/.exec(sym);
  if (!m) throw new Error(`bad chord ${sym}`);
  const [, acc, rn, suf] = m;
  const root = mod12(tonic + ROMAN[rn.toUpperCase()] + (acc === 'b' ? -1 : acc === '#' ? 1 : 0));
  const minor = rn === rn.toLowerCase();
  let iv;
  if (suf.startsWith('°')) iv = suf.includes('7') ? [0, 3, 6, 9] : [0, 3, 6];
  else if (suf.startsWith('ø')) iv = [0, 3, 6, 10];
  else {
    iv = [0, minor ? 3 : 4, 7];
    if (suf.includes('sus4')) iv[1] = 5;
    if (suf.includes('maj7')) iv.push(11);
    else if (suf.includes('7')) iv.push(10);
    else if (suf.includes('6')) iv.push(9);
    if (suf.includes('b9')) iv.push(13);
    else if (suf.includes('9')) {
      if (iv.length === 3) iv.push(10);
      iv.push(14);
    }
  }
  return { sym, root, iv, pcs: iv.map((x) => mod12(root + x)) };
}

/** Parse a progression: one entry per bar, "A B" = two chords in that bar. */
function parseProg(bars, tonic) {
  const halves = [];
  for (const bar of bars) {
    const cs = bar.split(' ').map((s) => parseChord(s, tonic));
    halves.push(cs[0], cs[1] || cs[0]);
  }
  return halves;
}

/** Chord tones to voice, most important first (3rd, 7th, root, 9th, 5th). */
function voiceTones(ch, n) {
  const order = [1, 3, 0, 4, 2];
  const tones = order.filter((i) => i < ch.iv.length).slice(0, n).map((i) => ch.pcs[i]);
  return tones.length < n && !tones.includes(ch.pcs[2]) ? tones.concat(ch.pcs[2]) : tones;
}

/** Close voicing within [lo, hi] that moves least from the previous one. */
function voicing(ch, lo, hi, n, prev) {
  const pcs = voiceTones(ch, n).sort((a, b) => mod12(a - ch.root) - mod12(b - ch.root));
  let best = null;
  let bestCost = Infinity;
  for (let r = 0; r < pcs.length; r++) {
    for (const lift of [0, 12]) {
      const notes = [lo + mod12(pcs[r] - lo) + lift];
      for (let k = 1; k < pcs.length; k++) {
        const pc = pcs[(r + k) % pcs.length];
        const x = notes[k - 1] + 1;
        notes.push(x + mod12(pc - x));
      }
      if (notes[notes.length - 1] > hi) continue;
      const centre = notes.reduce((a, b) => a + b, 0) / notes.length;
      let cost = Math.abs(centre - (lo + hi) / 2) * 0.6;
      if (prev && prev.length === notes.length) {
        cost = notes.reduce((s, x, i) => s + Math.abs(x - prev[i]), 0);
      }
      if (cost < bestCost) {
        bestCost = cost;
        best = notes;
      }
    }
  }
  return best || pcs.map((pc) => lo + mod12(pc - lo));
}

/** Nearest midi note with a pitch class in pcs (ties go up). */
function nearestIn(m, pcs) {
  for (let d = 0; d < 7; d++) {
    if (pcs.includes(mod12(m + d))) return m + d;
    if (pcs.includes(mod12(m - d))) return m - d;
  }
  return m;
}

/** Scale adapted to a chord: scale notes a semitone off a chord tone yield. */
function chordScale(scale, ch) {
  const out = new Set();
  for (const pc of scale) {
    if (ch.pcs.includes(pc)) out.add(pc);
    else if (ch.pcs.includes(mod12(pc + 1)) && !scale.includes(mod12(pc + 1))) out.add(mod12(pc + 1));
    else if (ch.pcs.includes(mod12(pc - 1)) && !scale.includes(mod12(pc - 1))) out.add(mod12(pc - 1));
    else out.add(pc);
  }
  ch.pcs.forEach((pc) => out.add(pc));
  return [...out].sort((a, b) => a - b);
}

/** Move n scale steps (within pcs) from midi m. */
function scaleStep(m, n, pcs) {
  let x = m;
  const dir = Math.sign(n);
  for (let k = 0; k < Math.abs(n); k++) {
    x += dir;
    while (!pcs.includes(mod12(x))) x += dir;
  }
  return x;
}

/** Bring m into [lo, hi] by moving within pcs (never off the scale). */
function fitRange(m, pcs, lo, hi) {
  let x = m;
  while (x > hi) x = scaleStep(x, -1, pcs);
  while (x < lo) x = scaleStep(x, 1, pcs);
  return x;
}

const bassRoot = (pc) => 31 + mod12(pc - 31); // G1..F#2

// ---------------------------------------------------------------------------
// Patterns (3-2 clave, 16th-note steps)
// ---------------------------------------------------------------------------

const P = {
  claveSon: pat('X... ..X. .... X... | .... X... X... ....'),
  claveRumba: pat('X... ..X. .... ..X. | .... X... X... ....'),
  claveBossa: pat('X... ..X. .... X... | .... X... ..X. ....'),
  cascara: pat('C... c.c. ..c. ..c. | C... c... c.c. ..c.'),
  mamboBell: pat('B... b.B. b.b. B.b. | b.b. B.b. B.b. b.b.'),
  tumbao: pat('h.t. S.t. h.t. O.o. | h.t. S.t. h.t. O.b.'),
  tumbao2: pat('h.t. S.t. h.t. o.O. | h.t. S.t. h.b. b.o.'),
  congaFill: pat('h.t. s.t. o.oo SsO.'),
  martillo: pat('H.l. h.l. h.l. O.l.'),
  martillo2: pat('H.lh h.l. h.lh O.l.'),
  bongoBell: pat('O... o.c. O... o.c.'),
  chachaBell: pat('O... c... O... c...'),
  guiroSon: pat('L... s.s. L... s.s.'),
  guiroCumbia: pat('L.ss L.ss L.ss L.ss'),
  maracas: pat('M.m. M.m. M.m. M.m.'),
  maracas16: pat('Mmmm Mmmm Mmmm Mmmm'),
  timbalFill: pat('c.c. c.c. hhll hhlR'),
  bassTumbao: pat('.... ..n. .... N...'),
  bassTumbao2: pat('R... ..n. .... N...'),
  montuno: pat('o.c. ..o. ..c. ..o. | ..c. ..o. c... o.c.'),
  montuno2: pat('.oc. o.c. .o.c .o.c | .o.c .o.c o.c. o.c.'),
  tresGuajeo: pat('3.1. .2.3 ..1. 2.3. | .1.3 ..2. 3.1. .2.3'),
};

// ---------------------------------------------------------------------------
// Lead rhythms (32 steps): 'x' onset, '-' hold, '.' rest
// ---------------------------------------------------------------------------

const LEAD_RHYTHMS = [
  pat('x-.x --x- ..x- x-.. | ..x- x-.x --x- ....'),
  pat('..x- x-x- x--- .... | ..x- x-x- x.x- --..'),
  pat('x--x --x- x-.. ..x. | x-x- ..x- x--- ....'),
  pat('.... x-x. x-x- x--- | .x-x .x-- x-.. ....'),
  pat('x-x- x--x --.. x-.x | ---- x-x- x--- --..'),
];
const LEAD_SLOW = [
  pat('x--- --x- x--- ---- | x--- x-x- x--- ----'),
  pat('..x- x--- --x- x--- | ---- ..x- x-x- x---'),
  pat('x--x --x- ---- x-x- | x--- ---- ..x- ----'),
];
const CADENCE = [
  pat('x-.x --x- x--- ---- | x--- ---- ---- ....'),
  pat('..x- x-x- x--- --.. | x--- ---- ---- ....'),
];

// Horn riffs (32 steps): 'X' stab, 'L' long note, '-' hold.
const RIFFS = [
  pat('X... ..X. .... X... | .... X... X... ....'),
  pat('..X. .X.. X... L--- | ..X. .X.. X... L---'),
  pat('X..X ..X. ..L- --.. | X..X ..X. ..L- --..'),
  pat('L--- ..X. ..X. X... | L--- ..X. X.X. ....'),
  pat('.... ..X. X.X. ..L- | ---- X... X... ....'),
];
const BOSS_RIFFS = [
  pat('X.X. ..X. ..X. X... | X.X. ..X. L--- ----'),
  pat('L--- ---- X.X. X... | L--- ---- X.XX .X..'),
  pat('X... X... X..X ..X. | X... X... L--- --..'),
];
const FANFARE = pat('X.X. X... L--- ---- | X.X. X... L--- ----');

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
//
// part fields: kind ('drum'|'bass'|'montuno'|'arp'|'comp'|'strum'|'stab'|
// 'pad'|'lead'), inst, pats (variants, alternated per pass), fill (16-step
// pattern used in the last bar of a section), in (section types: i A B C),
// min (intensity needed), vol, pan, clave (rotate for 2-3), lo/hi (range),
// once (only the first bar of a section), voices (pad chord size).

const part = (kind, inst, o = {}) => ({ kind, inst, in: 'iABC', min: 0, vol: 0.5, pan: 0, ...o });

const CLAVE = part('drum', 'clave', { pats: [P.claveSon], clave: true, in: 'ABC', vol: 0.38, pan: 0.35 });
const CONGA = part('drum', 'conga', {
  pats: [P.tumbao, P.tumbao2], clave: true, fill: P.congaFill, vol: 0.62, pan: 0.28,
});
const BONGO = part('drum', 'bongo', { pats: [P.martillo, P.martillo2], in: 'iA', vol: 0.45, pan: -0.3 });
const BONGO_BELL = part('drum', 'bell', { pats: [P.bongoBell], in: 'BC', min: 0.3, vol: 0.4, pan: -0.25 });
const GUIRO = part('drum', 'guiro', { pats: [P.guiroSon], in: 'AB', vol: 0.52, pan: 0.45 });
const TIMB_CASCARA = part('drum', 'timbales', {
  pats: [P.cascara], clave: true, fill: P.timbalFill, in: 'AB', min: 0.25, vol: 0.38, pan: -0.15,
});
const TIMB_BELL = part('drum', 'timbales', {
  pats: [P.mamboBell], clave: true, fill: P.timbalFill, in: 'C', vol: 0.4, pan: -0.15,
});
const CRASH = part('drum', 'crash', { pats: [pat('X... .... .... ....')], once: true, in: 'BC', vol: 0.4 });
const BASS_TUMBAO = part('bass', 'bass', { pats: [P.bassTumbao, P.bassTumbao2], vol: 0.75 });
const MONTUNO = part('montuno', 'piano', { pats: [P.montuno, P.montuno2], clave: true, lo: 60, hi: 79, vol: 0.55, pan: -0.12 });
const BRASS = part('stab', 'brass', { riffs: RIFFS, in: 'BC', min: 0.35, lo: 70, hi: 82, vol: 0.55 });
const LEAD = part('lead', null, { in: 'A', vol: 0.55, pan: 0.08 });

const M = {
  sonA: [['I', 'IV', 'V7', 'IV'], ['I', 'V7', 'V7', 'I'], ['I', 'ii7', 'V7', 'I'], ['ii7', 'V7', 'I', 'I']],
  sonB: [['IV', 'I', 'V7', 'I'], ['vi', 'ii7', 'V7', 'I'], ['I', 'I7', 'IV', 'iv']],
  minA: [['i', 'iv', 'V7', 'i'], ['i', 'V7', 'V7', 'i'], ['i', 'bVI', 'V7', 'i'], ['i', 'iv', 'bVII', 'bIII']],
  minB: [['iv', 'i', 'V7', 'i'], ['bVI', 'bVII', 'V7', 'i'], ['iv', 'bVII', 'bIII', 'V7']],
};

const STYLES = {
  son_montuno: {
    trim: -1,
    name: { en: 'Son montuno', sv: 'Son montuno' },
    bpm: [108, 124], mode: 'either', clave: 'either', verb: 0.2,
    prog: { major: { A: M.sonA, B: M.sonB }, minor: { A: M.minA, B: M.minB } },
    leads: ['trumpet', 'tres', 'flute'],
    parts: [CLAVE, CONGA, BONGO, BONGO_BELL, GUIRO,
      part('drum', 'maracas', { pats: [P.maracas], in: 'iAB', vol: 0.45, pan: -0.45 }),
      BASS_TUMBAO,
      part('arp', 'tres', { pats: [P.tresGuajeo], clave: true, lo: 60, hi: 76, ring: 2, vol: 0.6, pan: 0.2 }),
      { ...MONTUNO, in: 'ABC', min: 0.45, vol: 0.45 },
      { ...BRASS, inst: 'trumpet' }, LEAD, CRASH],
  },
  danzon: {
    trim: 1,
    name: { en: 'Danzón', sv: 'Danzón' },
    bpm: [100, 114], mode: 'either', clave: 'either', verb: 0.24,
    prog: {
      major: { A: [['I', 'V7', 'V7', 'I'], ['I', 'IV', 'I V7', 'I']], B: [['vi', 'ii', 'V7', 'I'], ['IV', 'iv', 'I', 'V7']] },
      minor: { A: [['i', 'V7', 'V7', 'i'], ['i', 'iv', 'V7', 'i']], B: [['bVI', 'iv', 'V7', 'i'], ['iv', 'i', 'bII', 'V7']] },
    },
    leads: ['flute', 'violin'],
    parts: [
      part('drum', 'timbales', { pats: [pat('H.hh .hh. c.c. c.c. | l.c. c.c. l.c. c.c.')], in: 'iAB', vol: 0.4, pan: -0.15 }),
      GUIRO, { ...CONGA, in: 'C' }, { ...CLAVE, in: 'C' },
      part('bass', 'bass', { pats: [pat('R... .... F... ....'), pat('R... ..R. F... ....')], in: 'iAB', vol: 0.75 }),
      { ...BASS_TUMBAO, in: 'C' },
      { ...MONTUNO, in: 'iBC' },
      part('pad', 'strings', { in: 'AB', min: 0.2, lo: 60, hi: 76, vol: 0.5 }),
      { ...LEAD, in: 'AB' },
      part('stab', 'violin', { riffs: RIFFS, in: 'C', lo: 72, hi: 86, vol: 0.45 }),
      CRASH],
  },
  bossa: {
    trim: -3,
    name: { en: 'Bossa nova', sv: 'Bossa nova' },
    bpm: [126, 140], mode: 'major', clave: '3-2', verb: 0.22,
    prog: {
      major: {
        A: [['Imaj7', 'II7', 'ii7', 'V7'], ['Imaj7', 'vi7', 'ii7', 'V7'], ['Imaj7', 'IVmaj7', 'iii7 VI7', 'ii7 V7']],
        B: [['IVmaj7', 'iv6', 'iii7', 'VI7'], ['ii7', 'V7', 'Imaj7', 'Imaj7']],
      },
    },
    leads: ['flute', 'vibes', 'sax'],
    parts: [
      part('drum', 'rim', { pats: [P.claveBossa], clave: true, in: 'ABC', vol: 0.38, pan: -0.2 }),
      part('drum', 'kick', { pats: [pat('K... ..k. K... ..k.')], in: 'ABC', vol: 0.45 }),
      part('drum', 'shaker', { pats: [pat('Ssss Ssss Ssss Ssss')], vol: 0.45, pan: 0.35 }),
      part('drum', 'conga', { pats: [pat('h... ..o. h... o.o.')], in: 'BC', min: 0.4, vol: 0.4, pan: 0.3 }),
      part('bass', 'bass', { pats: [pat('R... ..R. F... ..F.')], vol: 0.7 }),
      part('comp', 'nylon', { pats: [pat('B..c ..c. F..c ..c. | B..c ..c. F.c. .c..')], clave: true, lo: 55, hi: 72, vol: 0.65, pan: 0.15 }),
      part('pad', 'rhodes', { in: 'BC', min: 0.3, lo: 60, hi: 76, vol: 0.4 }),
      { ...LEAD, in: 'AC' }],
  },
  cha_cha: {
    trim: -0.5,
    name: { en: 'Cha-cha-chá', sv: 'Cha-cha-chá' },
    bpm: [112, 124], mode: 'either', clave: '3-2', verb: 0.2,
    prog: {
      major: { A: [['I', 'vi', 'ii7', 'V7'], ['I', 'IV', 'V7', 'IV'], ['I', 'I', 'ii7', 'V7']], B: [['IV', 'V7', 'iii', 'vi'], ['ii7', 'V7', 'I', 'VI7']] },
      minor: { A: M.minA, B: M.minB },
    },
    leads: ['flute', 'violin', 'piano'],
    parts: [
      part('drum', 'bell', { pats: [P.chachaBell], in: 'ABC', vol: 0.42, pan: -0.3 }),
      part('drum', 'guiro', { pats: [P.guiroSon], vol: 0.55, pan: 0.45 }),
      part('drum', 'conga', { pats: [pat('h.t. s.t. h.t. O.O.')], fill: P.congaFill, vol: 0.55, pan: 0.28 }),
      part('drum', 'timbales', { pats: [pat('.... .... .... h.h.'), pat('.... .... .... h.l.')], fill: P.timbalFill, in: 'ABC', min: 0.2, vol: 0.4 }),
      part('bass', 'bass', { pats: [pat('R... .... F... ..N.')], vol: 0.75 }),
      part('montuno', 'piano', { pats: [pat('o... c.o. o... c.o. | o... c.o. o.c. o.c.')], lo: 62, hi: 79, vol: 0.5 }),
      part('pad', 'strings', { in: 'B', min: 0.25, lo: 62, hi: 79, vol: 0.45 }),
      { ...LEAD, in: 'AC' }, CRASH],
  },
  bolero: {
    trim: -0.5,
    name: { en: 'Bolero', sv: 'Bolero' },
    bpm: [70, 84], mode: 'either', clave: '2-3', verb: 0.28,
    slowLead: true,
    prog: {
      major: { A: [['Imaj7', 'vi7', 'ii7', 'V7'], ['Imaj7', 'I7', 'IVmaj7', 'iv6'], ['iii7', 'VI7', 'ii7', 'V7']], B: [['IVmaj7', 'iv6', 'iii7', 'VI7'], ['ii7', 'V7', 'Imaj7', 'vi7']] },
      minor: { A: [['i', 'iv7', 'bVII7', 'bIIImaj7'], ['i', 'iv', 'V7', 'i']], B: [['bVImaj7', 'iiø7', 'V7', 'i'], ['iv7', 'V7', 'i', 'i']] },
    },
    leads: ['nylon', 'violin', 'flute'],
    parts: [
      part('drum', 'bongo', { pats: [pat('h.l. h.lh h.l. o.l.')], vol: 0.55, pan: -0.3 }),
      part('drum', 'maracas', { pats: [pat('Mmm. Mmm. Mmm. Mmm.')], vol: 0.45, pan: 0.4 }),
      { ...CLAVE, min: 0.5, vol: 0.2 },
      part('bass', 'bass', { pats: [pat('R... .... F... ....'), pat('R... ..R. F... ..A.')], vol: 0.7 }),
      part('arp', 'nylon', { pats: [pat('b.2. 3.4. f.2. 3.4.')], lo: 55, hi: 74, ring: 4, vol: 0.45, pan: 0.15 }),
      part('pad', 'strings', { in: 'BC', min: 0.3, lo: 60, hi: 76, vol: 0.45 }),
      { ...LEAD, in: 'AC' }],
  },
  latin_jazz: {
    trim: -0.5,
    name: { en: 'Latin jazz', sv: 'Latinjazz' },
    bpm: [134, 172], mode: 'either', clave: 'either', verb: 0.2,
    prog: {
      major: { A: [['ii7', 'V7', 'Imaj7', 'VI7'], ['Imaj7', 'vi7', 'ii7', 'V7'], ['iii7', 'VI7', 'ii7', 'V7']], B: [['IVmaj7', 'iv7', 'iii7', 'VI7'], ['ii7', 'V7', 'Imaj7', 'IVmaj7']] },
      minor: { A: [['i7', 'iv7', 'i7', 'V7b9'], ['i7', 'IV7', 'i7', 'IV7'], ['iiø7', 'V7b9', 'i7', 'i7']], B: [['i7', 'bVI7', 'iiø7', 'V7b9'], ['iv7', 'bVII7', 'bIIImaj7', 'bVImaj7']] },
    },
    leads: ['vibes', 'flute', 'sax', 'trumpet'],
    parts: [
      part('drum', 'timbales', { pats: [P.cascara], clave: true, fill: P.timbalFill, vol: 0.38, pan: -0.15 }),
      CONGA, { ...CLAVE, min: 0.4, vol: 0.24 },
      part('drum', 'hat', { pats: [pat('.... c... .... c...')], in: 'AB', vol: 0.3, pan: 0.3 }),
      BASS_TUMBAO,
      part('montuno', 'rhodes', { pats: [P.montuno], clave: true, in: 'iAC', lo: 60, hi: 77, vol: 0.55 }),
      part('comp', 'piano', { pats: [pat('C... ..c. ..c. ...c | ..C. .... c..c ....')], clave: true, in: 'B', lo: 58, hi: 75, vol: 0.5 }),
      { ...BRASS, inst: 'sax', in: 'C', lo: 66, hi: 79 }, LEAD, CRASH],
  },
  salsa: {
    trim: -2,
    name: { en: 'Salsa dura', sv: 'Salsa dura' },
    bpm: [176, 196], mode: 'minor', clave: 'either', verb: 0.16,
    prog: { minor: { A: M.minA, B: M.minB }, major: { A: M.sonA, B: M.sonB } },
    leads: ['trombone', 'trumpet'],
    parts: [CLAVE, CONGA, BONGO, BONGO_BELL, GUIRO, TIMB_CASCARA, TIMB_BELL, BASS_TUMBAO, MONTUNO,
      { ...BRASS, inst: 'brass', in: 'iBC', min: 0.2 }, LEAD, CRASH],
  },
  mambo: {
    trim: -2,
    name: { en: 'Mambo', sv: 'Mambo' },
    bpm: [180, 198], mode: 'either', clave: 'either', verb: 0.18,
    prog: { major: { A: M.sonA, B: M.sonB }, minor: { A: M.minA, B: M.minB } },
    leads: ['trumpet', 'sax'],
    parts: [CLAVE, CONGA, BONGO, BONGO_BELL, TIMB_CASCARA, TIMB_BELL,
      { ...TIMB_BELL, in: 'B', min: 0.55 }, BASS_TUMBAO, MONTUNO,
      { ...BRASS, inst: 'brass', in: 'ABC', min: 0 },
      part('stab', 'sax', { riffs: RIFFS, in: 'BC', min: 0.5, lo: 62, hi: 74, vol: 0.4 }),
      { ...LEAD, in: 'A', min: 0.2 }, CRASH],
  },
  latin_house: {
    trim: -1.5,
    name: { en: 'Latin house', sv: 'Latin house' },
    bpm: [122, 126], mode: 'minor', clave: '2-3', verb: 0.16,
    prog: {
      minor: { A: [['i7', 'i7', 'iv7', 'iv7'], ['i7', 'bVImaj7', 'bVII', 'i7'], ['i9', 'iv7', 'bVII', 'bIIImaj7']], B: [['bVImaj7', 'bVII', 'i7', 'i7'], ['iv7', 'bVII', 'bIIImaj7', 'V7']] },
    },
    leads: ['pluck', 'marimba', 'piano'],
    parts: [
      part('drum', 'kick', { pats: [pat('K... K... K... K...')], in: 'ABC', vol: 0.6 }),
      part('drum', 'clap', { pats: [pat('.... X... .... X...')], in: 'ABC', vol: 0.4 }),
      part('drum', 'hat', { pats: [pat('..o. ..o. ..o. ..o.'), pat('c.oc c.oc c.oc c.oc')], vol: 0.4, pan: 0.2 }),
      part('drum', 'shaker', { pats: [pat('sSss sSss sSss sSss')], min: 0.3, vol: 0.3, pan: -0.35 }),
      part('drum', 'conga', { pats: [pat('h.t. o..o .s.o o.t. | h.t. o..o .s.. o.o.')], vol: 0.5, pan: 0.3 }),
      part('drum', 'bongo', { pats: [P.martillo], in: 'BC', min: 0.4, vol: 0.35, pan: -0.3 }),
      { ...CLAVE, in: 'BC', min: 0.5, vol: 0.25 },
      part('drum', 'snare', { pats: [pat('.... .... .... ....')], fill: pat('.... .... s.ss SsSS'), in: 'AB', vol: 0.4 }),
      part('bass', 'synthbass', { pats: [pat('..R. ..R. ..R. ..RF'), pat('..R. .R.R ..R. ..O.')], vol: 0.62 }),
      part('montuno', 'piano', { pats: [P.montuno], clave: true, in: 'ABC', lo: 60, hi: 79, vol: 0.5 }),
      part('pad', 'pad', { in: 'iAB', lo: 55, hi: 74, vol: 0.55 }),
      { ...LEAD, in: 'B' }, { ...BRASS, inst: 'brass', in: 'C', min: 0.2 }, CRASH],
  },
  rumba_flamenca: {
    trim: 0,
    name: { en: 'Rumba flamenca', sv: 'Rumba flamenca' },
    bpm: [104, 120], mode: 'minor', clave: '3-2', verb: 0.2, scale: 'phrygianDom',
    prog: {
      minor: { A: [['i', 'bVII', 'bVI', 'V'], ['i', 'bVII', 'bVI', 'V7']], B: [['iv', 'i', 'V7', 'i'], ['bVI', 'bVII', 'i', 'i'], ['iv', 'bIII', 'bII', 'V']] },
    },
    leads: ['nylon', 'violin', 'flute'],
    parts: [
      part('strum', 'nylon', { pats: [pat('D..U x.D. .UD. x.U.'), pat('D..U x.DU .UD. x.UU')], lo: 52, hi: 71, vol: 0.36 }),
      part('drum', 'cajon', { pats: [pat('b... s..g ..s. s.g.'), pat('b..g s..g .bs. s.gs')], fill: pat('b..s ..s. sss. ssbS'), vol: 0.85 }),
      part('drum', 'palmas', { pats: [pat('.... X..m .m.. X...'), pat('.m.. X..m .m.m X...')], in: 'ABC', vol: 0.6, pan: -0.3 }),
      part('bass', 'bass', { pats: [pat('R... ..R. F... ..F.')], in: 'ABC', vol: 0.65 }),
      { ...LEAD, inst: null, in: 'AC' }],
  },
  bachata: {
    trim: -0.5,
    name: { en: 'Bachata', sv: 'Bachata' },
    bpm: [124, 134], mode: 'minor', clave: '3-2', verb: 0.2,
    prog: {
      minor: { A: [['i', 'iv', 'V7', 'i'], ['i', 'bVI', 'iv', 'V7']], B: [['iv', 'bVII', 'bIII', 'V7'], ['bVI', 'bVII', 'i', 'V7']] },
    },
    leads: ['tres', 'nylon'],
    parts: [
      part('drum', 'bongo', { pats: [pat('h.l. h.lh h.l. o.lh')], vol: 0.45, pan: -0.3 }),
      part('drum', 'guira', { pats: [pat('L.s. s.ss L.s. s.ss')], vol: 0.4, pan: 0.4 }),
      part('drum', 'kick', { pats: [pat('K... .... K... ....')], in: 'BC', vol: 0.4 }),
      part('bass', 'bass', { pats: [pat('R... ..R. F... F.R.')], vol: 0.7 }),
      part('arp', 'tres', { pats: [pat('1323 4323 1323 4323')], lo: 62, hi: 79, ring: 2, vol: 0.45, pan: 0.2 }),
      part('comp', 'nylon', { pats: [pat('..c. ..c. ..c. .cc.')], lo: 55, hi: 70, dur: 1, vol: 0.45, pan: -0.15 }),
      { ...LEAD, in: 'AC' }],
  },
  cumbia: {
    trim: 0,
    name: { en: 'Cumbia', sv: 'Cumbia' },
    bpm: [88, 98], mode: 'either', clave: '3-2', verb: 0.2,
    prog: {
      major: { A: [['I', 'V7', 'V7', 'I'], ['I', 'IV', 'V7', 'I']], B: [['IV', 'I', 'V7', 'I'], ['ii', 'V7', 'I', 'I']] },
      minor: { A: [['i', 'iv', 'V7', 'i'], ['i', 'bVII', 'bVI', 'V7'], ['i', 'i', 'iv', 'V7']], B: [['iv', 'i', 'V7', 'i'], ['bVI', 'bVII', 'i', 'i']] },
    },
    leads: ['accordion', 'marimba', 'flute'],
    parts: [
      part('drum', 'guiro', { pats: [P.guiroCumbia], vol: 0.55, pan: 0.4 }),
      part('drum', 'kick', { pats: [pat('K... .... K... ....')], in: 'ABC', vol: 0.55 }),
      part('drum', 'conga', { pats: [pat('h.o. h.o. h.o. s.o.'), pat('h.o. h.oo h.o. s.O.')], fill: P.congaFill, vol: 0.5, pan: 0.25 }),
      part('drum', 'bell', { pats: [pat('.... c... .... c...')], in: 'BC', min: 0.45, vol: 0.3, pan: -0.3 }),
      part('bass', 'bass', { pats: [pat('R... .... F... ..F.'), pat('R... ..R. F... F...')], vol: 0.75 }),
      part('comp', 'piano', { pats: [pat('..c. ..c. ..c. ..c.')], lo: 60, hi: 76, dur: 1, vol: 0.45, pan: -0.15 }),
      { ...LEAD, in: 'AC' },
      part('stab', 'accordion', { riffs: RIFFS, in: 'B', min: 0.3, lo: 67, hi: 81, vol: 0.5 })],
  },
  merengue: {
    trim: -0.5,
    name: { en: 'Merengue', sv: 'Merengue' },
    bpm: [132, 150], mode: 'major', clave: '3-2', verb: 0.16,
    prog: { major: { A: [['I', 'V7', 'V7', 'I'], ['I', 'IV', 'V7', 'I'], ['ii7', 'V7', 'I', 'I']], B: [['IV', 'I', 'V7', 'I'], ['vi', 'ii', 'V7', 'I']] } },
    leads: ['accordion', 'sax'],
    parts: [
      part('drum', 'tambora', { pats: [pat('b..r r.rb ..r. rrs.'), pat('b..r r.rb .rr. rsb.')], vol: 0.6, pan: 0.15 }),
      part('drum', 'guira', { pats: [pat('L.s. s.ss L.s. s.ss')], vol: 0.42, pan: 0.4 }),
      part('drum', 'conga', { pats: [pat('h.o. h.o. h.o. s.o.')], in: 'BC', min: 0.3, vol: 0.4, pan: -0.25 }),
      part('bass', 'bass', { pats: [pat('R..R ..F. R..R ..F.')], vol: 0.7 }),
      part('montuno', 'piano', { pats: [P.montuno2], lo: 62, hi: 79, vol: 0.42 }),
      { ...LEAD, in: 'AC' },
      { ...BRASS, inst: 'sax', in: 'BC', min: 0.2, lo: 64, hi: 77 }, CRASH],
  },
  reggaeton: {
    trim: -0.3,
    name: { en: 'Reggaeton-lite', sv: 'Lätt reggaeton' },
    bpm: [90, 98], mode: 'minor', clave: '3-2', verb: 0.2,
    prog: { minor: { A: [['i', 'bVI', 'bIII', 'bVII'], ['i', 'iv', 'bVI', 'V']], B: [['bVI', 'bVII', 'i', 'i'], ['iv', 'bVI', 'bVII', 'V7']] } },
    leads: ['marimba', 'pluck', 'nylon'],
    parts: [
      part('drum', 'kick', { pats: [pat('K... K... K... K...')], in: 'ABC', vol: 0.75 }),
      part('drum', 'snare', { pats: [pat('...S ..S. ...S ..S.')], fill: pat('...S ..S. s.ss ssSS'), in: 'ABC', vol: 0.48 }),
      part('drum', 'hat', { pats: [pat('c.c. c.c. c.c. c.c.'), pat('cccc c.cc c.cc c.co')], vol: 0.36, pan: 0.25 }),
      part('drum', 'shaker', { pats: [pat('s.s. sSs. s.s. sSs.')], in: 'B', min: 0.4, vol: 0.3, pan: -0.3 }),
      part('bass', 'sub', { pats: [pat('R... ..R. R... ..R.')], in: 'ABC', vol: 0.7 }),
      part('arp', 'pluck', { pats: [pat('1.3. 2.3. 1.3. 2.4.')], lo: 60, hi: 76, ring: 2, vol: 0.45, pan: -0.15 }),
      part('pad', 'pad', { lo: 55, hi: 72, vol: 0.55 }),
      { ...LEAD, in: 'AC' }],
  },
  boss: {
    trim: -3,
    name: { en: 'Boss descarga', sv: 'Bossdescarga' },
    bpm: [148, 166], mode: 'minor', clave: 'either', verb: 0.22, scale: 'harmonic',
    prog: {
      minor: { A: [['i', 'i', 'bVI', 'V7'], ['i', 'bII', 'i', 'V7'], ['i', 'iv', 'V7', 'i']], B: [['bVI', 'bVII', 'i', 'i'], ['iv', 'V7', 'i', 'bII'], ['bVI', 'iv', 'V7', 'V7']] },
    },
    leads: ['trumpet', 'violin'],
    parts: [
      part('drum', 'taiko', { pats: [pat('T... ..t. T... t.t.')], fill: pat('T..t ..T. TtTt TTTT'), vol: 0.5 }),
      { ...CONGA, pats: [pat('h.t. S.t. h.S. O.O. | h.t. S.t. S.S. O.b.')] },
      { ...TIMB_BELL, in: 'ABC' }, { ...CLAVE, min: 0.4 },
      part('drum', 'timpani', { pats: [pat('t... .... .... .... | f... .... t... ....')], in: 'BC', min: 0.3, vol: 0.4 }),
      part('bass', 'bass', { pats: [pat('R.R. O.R. R.R. A.R.'), pat('R..R ..R. R..R ..A.')], vol: 0.75 }),
      { ...MONTUNO, lo: 55, hi: 72, in: 'ABC' },
      part('pad', 'strings', { in: 'AB', lo: 55, hi: 74, vol: 0.5 }),
      { ...BRASS, inst: 'brass', riffs: BOSS_RIFFS, in: 'iBC', min: 0.1, lo: 65, hi: 79 },
      LEAD, CRASH],
  },
  mega: {
    trim: -4,
    name: { en: 'Megaboss finale', sv: 'Megabossfinal' },
    bpm: [160, 172], mode: 'minor', clave: '3-2', verb: 0.3, scale: 'harmonic',
    prog: {
      minor: { A: [['i', 'bVI', 'bIII', 'bVII'], ['i', 'bVI', 'iv', 'V7']], B: [['bVI', 'bVII', 'i', 'i'], ['iv', 'bII', 'V7', 'V7']] },
    },
    leads: ['trumpet'],
    parts: [
      part('drum', 'taiko', { pats: [pat('T..t ..t. T..t t.t.')], fill: pat('T..t ..T. TtTt TTTT'), vol: 0.5 }),
      part('drum', 'timpani', { pats: [pat('t... .... f... .... | t... .... t.t. f...')], vol: 0.38 }),
      { ...CONGA, pats: [pat('h.t. S.t. h.S. O.O. | h.t. S.t. S.S. O.b.')] },
      { ...TIMB_BELL, in: 'ABC' }, CLAVE,
      part('bass', 'bass', { pats: [pat('R.R. O.R. R.R. A.R.')], vol: 0.75 }),
      { ...MONTUNO, lo: 55, hi: 72, in: 'ABC' },
      part('pad', 'choir', { lo: 55, hi: 74, voices: 3, vol: 0.7 }),
      part('pad', 'strings', { in: 'BC', lo: 62, hi: 81, vol: 0.4 }),
      { ...BRASS, inst: 'brass', riffs: BOSS_RIFFS, in: 'iABC', min: 0, lo: 67, hi: 81 },
      { ...LEAD, in: 'AC' }, CRASH],
  },
};

/** Musical styles for each venue. */
const SCENE_STYLES = {
  havana_garden: ['son_montuno', 'danzon', 'son_montuno'],
  florida_garden: ['bossa', 'cha_cha'],
  latino_cafe: ['bolero', 'latin_jazz'],
  club: ['salsa', 'mambo', 'latin_house'],
  pub: ['rumba_flamenca', 'bachata'],
  small_city: ['cumbia', 'merengue'],
  big_city_night: ['latin_jazz', 'reggaeton'],
};
const SCENE_VERB = {
  havana_garden: 0.2, florida_garden: 0.22, latino_cafe: 0.14, club: 0.12,
  pub: 0.15, small_city: 0.2, big_city_night: 0.28,
};

const LEAD_RANGE = {
  trumpet: [67, 84], trombone: [55, 72], sax: [60, 77], flute: [72, 91], violin: [67, 88],
  marimba: [64, 84], vibes: [62, 84], nylon: [60, 79], tres: [62, 81], accordion: [64, 84],
  pluck: [62, 82], piano: [65, 86], rhodes: [62, 80],
};

const THEMES = {
  menu: { style: 'cha_cha', seed: 7, key: 5, minor: false, bpm: 118, title: 'Bienvenidos al Caliente' },
  demo: { style: 'son_montuno', seed: 21, key: 2, minor: true, bpm: 116, title: 'Fichas en movimiento' },
  victory: { style: 'mambo', seed: 99, key: 0, minor: false, bpm: 188, title: '¡Victoria!', fanfare: true },
  defeat: { style: 'bolero', seed: 13, key: 9, minor: true, bpm: 70, title: 'Bolero de la derrota' },
  credits: { style: 'danzon', seed: 31, key: 10, minor: false, bpm: 108, title: 'Gracias, amigos' },
};

/** Informative list of the named tracks (plus 'level1'..'level40'). */
export const TRACKS = ['menu', 'demo', 'victory', 'defeat', 'credits', 'boss10', 'boss20', 'boss30', 'mega40',
  ...Array.from({ length: 40 }, (_, i) => `level${i + 1}`)];

const TITLE_A = ['Noche', 'Luna', 'Brisa', 'Fuego', 'Corazón', 'Sabor', 'Ritmo', 'Sueño', 'Ficha', 'Guajira',
  'Palmera', 'Estrella', 'Tumbao', 'Café', 'Calle', 'Doble seis', 'Capicúa', 'Malecón', 'Mamá Inés', 'Azúcar'];
const TITLE_B = ['de La Habana', 'del Malecón', 'caliente', 'del Prado', 'en Miami', 'de mi barrio',
  'del Caribe', 'de los domingos', 'bajo las palmas', 'de la Calle Ocho', 'de neón', 'tropical', 'en clave',
  'de Santiago', 'del puerto', 'en la plaza'];

const BOSS_TITLES = { 10: 'Ojos de tiburón', 20: 'Otra vez, otra vez', 30: 'Humo y espejos', 40: 'Infierno caliente' };

const KEY_EN = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const KEY_SV = ['C', 'Dess', 'D', 'Ess', 'E', 'F', 'Fiss', 'G', 'Ass', 'A', 'B', 'H'];

// ---------------------------------------------------------------------------
// Track definition (pure data, deterministic)
// ---------------------------------------------------------------------------

function describeSpec(spec) {
  if (spec.theme) return { id: `theme:${spec.theme}`, theme: spec.theme };
  const level = clamp(Math.round(spec.level || 1), 1, 40);
  const scene = spec.scene || sceneForLevel(level);
  return { id: `level:${level}:${scene}`, level, scene };
}

function buildDef(spec) {
  const d = describeSpec(spec);
  let styleId;
  let seed;
  let fixed = {};
  let title;
  if (d.theme) {
    fixed = THEMES[d.theme] || THEMES.menu;
    styleId = fixed.style;
    seed = fixed.seed;
    title = fixed.title;
  } else {
    seed = hashStr(`caliente:${d.level}:${d.scene}`);
    if (d.level === 40) styleId = 'mega';
    else if (d.level % 10 === 0) styleId = 'boss';
    else {
      const pool = SCENE_STYLES[d.scene] || SCENE_STYLES.havana_garden;
      // neighbouring levels rotate through the pool so consecutive levels differ
      styleId = pool[d.level % pool.length];
    }
    // (7n mod 20, 5n mod 16) never repeats for n = 1..40: every level has its own title
    title = BOSS_TITLES[d.level] || `${TITLE_A[(d.level * 7) % TITLE_A.length]} ${TITLE_B[(d.level * 5) % TITLE_B.length]}`;
  }
  const st = STYLES[styleId];
  const rng = rngFrom(seed);
  const modes = Object.keys(st.prog);
  let minor = st.mode === 'minor' || (st.mode === 'either' && rng() < 0.5);
  if (fixed.minor !== undefined) minor = fixed.minor;
  if (!st.prog[minor ? 'minor' : 'major']) minor = modes[0] === 'minor';
  const tonic = fixed.key !== undefined ? fixed.key : Math.floor(rng() * 12);
  let bpm = fixed.bpm || Math.round(st.bpm[0] + (st.bpm[1] - st.bpm[0]) * rng());
  if (d.level && styleId === 'boss') bpm += Math.round(d.level / 5); // each boss a little hotter
  const clave = st.clave === 'either' ? (rng() < 0.5 ? '3-2' : '2-3') : st.clave;
  const progs = st.prog[minor ? 'minor' : 'major'];
  const progA = parseProg(pick(rng, progs.A), tonic);
  const progB = parseProg(pick(rng, progs.B), tonic);
  const progC = rng() < 0.5 ? progA : parseProg(pick(rng, progs.A), tonic);
  const scaleName = st.scale || (minor ? 'minor' : 'major');
  const intro = st.slowLead ? 2 : 4;
  const form = [
    { type: 'i', bars: intro, chords: progA },
    { type: 'A', bars: 8, chords: progA },
    { type: 'B', bars: 8, chords: progB },
    { type: 'A', bars: 8, chords: progA },
    { type: 'C', bars: styleId === 'mega' ? 8 : 4, chords: progC },
    { type: 'B', bars: 8, chords: progB },
  ];
  if (fixed.fanfare) form[0] = { type: 'i', bars: 2, chords: parseProg(['I', 'V7'], tonic) };
  const leadInst = pick(rng, st.leads);
  const trim = Math.pow(10, (st.trim || 0) / 20); // per-style loudness match
  const parts = st.parts.map((p, i) => {
    const q = { ...p, idx: i, vol: p.vol * trim };
    if (q.kind === 'lead') q.inst = leadInst;
    if (q.kind === 'stab') q.riffChoice = Math.floor(rng() * 1000);
    return q;
  });
  if (fixed.fanfare) {
    parts.push(part('stab', 'brass', { riffs: [FANFARE], riffChoice: 0, in: 'i', lo: 72, hi: 84, vol: 0.6, idx: parts.length }));
  }
  const styleName = st.name;
  return {
    id: d.id, styleId, seed, tonic, minor, bpm, clave, form, parts,
    scale: SCALES[scaleName].map((x) => mod12(x + tonic)), // pitch classes
    tonicChord: parseChord(minor ? 'i' : 'I', tonic),
    verb: d.scene ? (SCENE_VERB[d.scene] + st.verb) / 2 : st.verb,
    level: d.level || null,
    scene: d.scene || null,
    tune: {
      conga: 190 + rng() * 60,
      bongo: 480 + rng() * 120,
      bell: 520 + rng() * 120,
      timbal: 360 + rng() * 80,
    },
    info: {
      title: d.theme ? { en: title, sv: title } : { en: `${title} – ${styleName.en}`, sv: `${title} – ${styleName.sv}` },
      style: styleId,
      styleName,
      bpm,
      key: `${KEY_EN[tonic]} ${minor ? 'minor' : 'major'}`,
      keyName: {
        en: `${KEY_EN[tonic]} ${minor ? 'minor' : 'major'}`,
        sv: `${minor ? KEY_SV[tonic].toLowerCase() : KEY_SV[tonic]}-${minor ? 'moll' : 'dur'}`,
      },
      clave,
      leadInstrument: leadInst,
    },
  };
}

// ---------------------------------------------------------------------------
// Melody generation
// ---------------------------------------------------------------------------

/** Notes for a lead part over one section: [{step, midi, len, vel}]. */
function genLead(def, sec, range, rng) {
  const [lo, hi] = range;
  const st = STYLES[def.styleId];
  const pool = st.slowLead ? LEAD_SLOW : LEAD_RHYTHMS;
  const motifA = pick(rng, pool);
  const motifB = pick(rng, pool);
  const cad = pick(rng, CADENCE);
  const plan = sec.bars >= 8 ? [motifA, motifA, motifB, cad] : [motifA, cad];
  const notes = [];
  let m = nearestIn(Math.round((lo + hi) / 2 + (rng() - 0.5) * 4), def.tonicChord.pcs);
  let dir = rng() < 0.5 ? 1 : -1;
  let firstMoves = null;
  plan.forEach((rhythm, phrase) => {
    const base = phrase * 32;
    const moves = [];
    let k = 0;
    for (let s = 0; s < 32; s++) {
      if (rhythm[s] !== 'x') continue;
      let len = 1;
      while (s + len < 32 && rhythm[s + len] === '-') len++;
      const abs = base + s;
      const ch = sec.chords[(abs >> 3) % sec.chords.length];
      const pcs = chordScale(def.scale, ch);
      const strong = s % 8 === 0 || len >= 4;
      const last = phrase === plan.length - 1 && !rhythm.slice(s + 1).includes('x');
      let step;
      if (phrase === 1 && firstMoves && k < firstMoves.length) step = firstMoves[k]; // sequence
      else {
        if (rng() < 0.2 || m > hi - 3 || m < lo + 3) dir = m > (lo + hi) / 2 ? -1 : 1;
        step = dir * (rng() < 0.7 ? 1 : 2);
        if (rng() < 0.12) step = 0;
      }
      moves.push(step);
      m = fitRange(scaleStep(m, step, pcs), pcs, lo, hi);
      if (strong) m = fitRange(nearestIn(m, ch.pcs), ch.pcs, lo, hi);
      if (last) m = fitRange(nearestIn(m, [ch.root]), [ch.root], lo, hi);
      notes.push({ step: abs, midi: m, len, vel: strong ? 0.95 : 0.8 });
      k++;
    }
    if (phrase === 0) firstMoves = moves;
  });
  return notes;
}

/** Horn riff over one section: [{step, notes[], len}]. */
function genRiff(sec, riff, lo, hi, rng) {
  const hits = [];
  let top = Math.round((lo + hi) / 2);
  for (let s = 0; s < sec.bars * 16; s++) {
    const c = riff[s % riff.length];
    if (c !== 'X' && c !== 'L') continue;
    let len = c === 'X' ? 1.5 : 1;
    if (c === 'L') while (s + len < sec.bars * 16 && riff[(s + len) % riff.length] === '-') len++;
    // anticipated hits on the last eighth of a half-bar take the next chord
    const ah = (s % 8) >= 6 ? s + 2 : s;
    const ch = sec.chords[(ah >> 3) % sec.chords.length];
    top = fitRange(nearestIn(top + Math.round((rng() - 0.5) * 5), ch.pcs), ch.pcs, lo, hi);
    const v = [top];
    let x = top;
    for (let k = 0; k < 2; k++) { // two chord tones below the lead trumpet
      x -= 1;
      while (!ch.pcs.includes(mod12(x))) x -= 1;
      v.push(x);
    }
    v.push(top - 12); // trombone doubles the melody an octave down
    hits.push({ step: s, notes: v, len });
  }
  return hits;
}

// ---------------------------------------------------------------------------
// Track runtime
// ---------------------------------------------------------------------------

class Track {
  constructor(def, start) {
    const ctx = ctxOrNull();
    const b = buses();
    this.ctx = ctx;
    this.def = def;
    this.tune = def.tune;
    this.stepDur = 60 / def.bpm / 4;
    this.t0 = start;
    this.nextTime = start;
    this.si = 0; // section index
    this.ss = 0; // step within section
    this.pass = 0;
    this.stopAt = Infinity;
    this.rng = rngFrom(def.seed ^ 0xabcdef);
    this.chordNow = def.tonicChord;
    this.intensity = 0.5;

    this.fade = ctx.createGain();
    this.fade.gain.value = 0;
    this.fade.connect(b.musicBus);
    const send = ctx.createGain();
    send.gain.value = def.verb;
    const hp = ctx.createBiquadFilter(); // keep bass and kick out of the reverb
    hp.type = 'highpass';
    hp.frequency.value = 320;
    this.fade.connect(hp).connect(send).connect(b.musicVerbIn);
    this.graph = [this.fade, hp, send];

    this.parts = def.parts.map((p) => {
      const g = ctx.createGain();
      g.gain.value = p.vol;
      const pan = ctx.createStereoPanner();
      pan.pan.value = p.pan || 0;
      g.connect(pan).connect(this.fade);
      this.graph.push(g, pan);
      return { ...p, bus: g, prev: null, top: null, cache: new Map() };
    });
  }

  fadeTo(target, sec) {
    const ctx = ctxOrNull();
    const p = this.fade.gain;
    const now = ctx.currentTime;
    const from = p.value;
    p.cancelScheduledValues(now);
    const n = 32;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1);
      // equal-power: sin for fade-in, cos for fade-out
      const shape = target > from ? Math.sin(x * Math.PI / 2) : 1 - Math.cos(x * Math.PI / 2);
      curve[i] = from + (target - from) * shape;
    }
    p.setValueAtTime(from, now);
    p.setValueCurveAtTime(curve, now + 0.001, sec);
  }

  /** Section at offset k from the current one (wrapping into the loop). */
  nextSi(si) {
    return si + 1 < this.def.form.length ? si + 1 : 1;
  }

  /** Chord at `ahead` steps from the current position. */
  chordAhead(ahead) {
    let si = this.si;
    let s = this.ss + ahead;
    while (s >= this.def.form[si].bars * 16) {
      s -= this.def.form[si].bars * 16;
      si = this.nextSi(si);
    }
    const ch = this.def.form[si].chords;
    return ch[(s >> 3) % ch.length];
  }

  scheduleUntil(limit) {
    const ctx = ctxOrNull();
    // If the timer was starved (e.g. background tab), jump forward on the grid
    // instead of firing a burst of late notes.
    if (this.nextTime < ctx.currentTime - 0.05) {
      const missed = Math.ceil((ctx.currentTime - this.nextTime) / this.stepDur);
      for (let i = 0; i < missed; i++) this.advance();
    }
    while (this.nextTime < limit && this.nextTime < this.stopAt) {
      this.playStep(this.nextTime);
      this.advance();
    }
  }

  advance() {
    this.nextTime += this.stepDur;
    this.ss++;
    if (this.ss >= this.def.form[this.si].bars * 16) {
      this.ss = 0;
      const nsi = this.nextSi(this.si);
      if (nsi <= this.si) this.pass++;
      this.si = nsi;
    }
  }

  playStep(time) {
    const sec = this.def.form[this.si];
    const s = this.ss;
    const lastBar = (s >> 4) === sec.bars - 1;
    this.chordNow = sec.chords[(s >> 3) % sec.chords.length];
    for (const p of this.parts) {
      if (!p.in.includes(sec.type) || this.intensity < p.min) continue;
      if (p.once && s >= 16) continue;
      switch (p.kind) {
        case 'drum': this.drum(p, s, lastBar, time); break;
        case 'bass': this.bass(p, s, time); break;
        case 'montuno': this.montuno(p, s, time); break;
        case 'arp': this.arp(p, s, time); break;
        case 'comp': this.comp(p, s, time); break;
        case 'strum': this.strum(p, s, time); break;
        case 'pad': this.pad(p, sec, s, time); break;
        case 'stab': this.stab(p, sec, s, time); break;
        case 'lead': this.lead(p, sec, s, time); break;
        default: break;
      }
    }
  }

  /** Pattern character for step s, honouring variants and 2-3 rotation. */
  charAt(p, s, lastBar) {
    if (lastBar && p.fill) return p.fill[s % 16];
    const pats = p.pats;
    const pt = pats[(this.pass + this.si) % pats.length];
    let i = s;
    if (p.clave && this.def.clave === '2-3') i += 16;
    return pt[i % pt.length];
  }

  /** Humanised time and velocity. */
  human(t, accent) {
    const ctx = ctxOrNull();
    const jitter = (this.rng() + this.rng() - 1) * 0.005;
    const vel = (accent ? 1 : 0.72) * (0.92 + this.rng() * 0.14);
    return [Math.max(ctx.currentTime, t + jitter), vel];
  }

  drum(p, s, lastBar, time) {
    const c = this.charAt(p, s, lastBar);
    if (c === '.') return;
    const lc = c.toLowerCase();
    const [t, vel] = this.human(time, c !== lc);
    if (!playKit(p.bus, t, p.inst, lc, vel, this)) DRUMS[p.inst](p.bus, t, lc, vel, this);
  }

  /** Steps until the next onset in the part's pattern (for legato lengths). */
  gap(p, s, max = 16) {
    const pt = p.pats[(this.pass + this.si) % p.pats.length];
    let n = 1;
    while (n < max && pt[(s + n) % pt.length] === '.') n++;
    return n;
  }

  bass(p, s, time) {
    const c = this.charAt(p, s, false);
    if (c === '.') return;
    const now = this.chordAhead(0);
    const toBar = 16 - (s % 16);
    const next = this.chordAhead(toBar);
    let m;
    switch (c) {
      case 'N': m = bassRoot(next.root); break;
      case 'n': m = bassRoot(next.pcs[2]); break;
      case 'F': m = bassRoot(now.pcs[2]); break;
      case 'O': m = bassRoot(now.root) + 12; break;
      case 'A': m = bassRoot(next.root) - 1; break;
      default: m = bassRoot(now.root);
    }
    const [t, vel] = this.human(time, c === 'N' || c === 'R');
    const dur = this.gap(p, s) * this.stepDur * 0.92;
    INSTRUMENTS[p.inst](p.bus, t, m, vel, Math.min(dur, 1.6));
  }

  /** Chord for a comping hit: hits on the last eighth of a half-bar anticipate. */
  compChord(s) {
    return this.chordAhead((s % 8) >= 6 ? 8 - (s % 8) : 0);
  }

  montuno(p, s, time) {
    const c = this.charAt(p, s, false);
    if (c === '.') return;
    const ch = this.compChord(s);
    const [t, vel] = this.human(time, s % 16 === 0 || c === 'O');
    const dur = this.stepDur * 1.6;
    if (p.top === null) p.top = nearestIn(p.hi - 5, ch.pcs);
    if (c.toLowerCase() === 'o') {
      // octave-doubled guajeo line walking through the chord tones
      let x = p.top + (this.rng() < 0.5 ? 2 : -2);
      if (x > p.hi) x = p.hi - 3;
      if (x < p.lo + 12) x = p.lo + 15;
      p.top = nearestIn(x, ch.pcs);
      INSTRUMENTS[p.inst](p.bus, t, p.top, vel, dur);
      INSTRUMENTS[p.inst](p.bus, t, p.top - 12, vel * 0.9, dur);
    } else {
      const inner = [];
      for (let x = p.top - 11; x < p.top && inner.length < 2; x++) {
        if (ch.pcs.includes(mod12(x)) && x - p.top + 12 > 2) inner.push(x);
      }
      inner.forEach((x) => INSTRUMENTS[p.inst](p.bus, t, x, vel * 0.8, dur));
    }
  }

  arp(p, s, time) {
    const c = this.charAt(p, s, false);
    if (c === '.') return;
    const ch = this.compChord(s);
    const v = voicing(ch, p.lo, p.hi, 4, p.prev);
    p.prev = v;
    let m;
    if (c === 'b') m = bassRoot(ch.root) + 12;
    else if (c === 'f') m = bassRoot(ch.pcs[2]) + 12;
    else m = v[(Number(c) - 1) % v.length];
    const [t, vel] = this.human(time, s % 8 === 0);
    INSTRUMENTS[p.inst](p.bus, t, m, vel, (p.ring || 2) * this.stepDur);
  }

  comp(p, s, time) {
    const c = this.charAt(p, s, false);
    if (c === '.') return;
    const ch = this.compChord(s);
    const [t, vel] = this.human(time, c === 'C' || c === 'B' || c === 'F');
    const dur = (p.dur || this.gap(p, s, 8)) * this.stepDur * 0.9;
    const lc = c.toLowerCase();
    if (lc === 'b' || lc === 'f') {
      const bm = bassRoot(lc === 'b' ? ch.root : ch.pcs[2]) + 12;
      INSTRUMENTS[p.inst](p.bus, t, bm, vel, dur * 1.5);
      if (c === lc) return; // bass note only
    }
    const v = voicing(ch, p.lo, p.hi, 4, p.prev);
    p.prev = v;
    v.forEach((m, i) => INSTRUMENTS[p.inst](p.bus, t + i * 0.006, m, vel * 0.75, dur));
  }

  /** Flamenco-style rasgueado: D down, U up, x muted chuck. */
  strum(p, s, time) {
    const c = this.charAt(p, s, false);
    if (c === '.') return;
    const ch = this.compChord(s);
    const v = [bassRoot(ch.root) + 12, ...voicing(ch, p.lo + 5, p.hi, 4, p.prev)];
    p.prev = v.slice(1);
    const [t, vel] = this.human(time, c === 'D');
    if (c === 'x') {
      hiss(p.bus, t, 'bandpass', 1800, 0.9, 0.018, vel * 0.5);
      v.slice(1, 4).forEach((m, i) => INSTRUMENTS[p.inst](p.bus, t + i * 0.004, m, vel * 0.35, 0.03));
      return;
    }
    const order = c === 'D' ? v : v.slice(1).reverse();
    const dur = this.stepDur * (c === 'D' ? 3 : 1.6);
    order.forEach((m, i) => INSTRUMENTS[p.inst](p.bus, t + i * 0.011, m, vel * (c === 'D' ? 0.8 : 0.55), dur));
  }

  pad(p, sec, s, time) {
    if (s % 8 !== 0) return;
    const ch = this.chordAhead(0);
    const prevCh = s ? sec.chords[((s >> 3) - 1) % sec.chords.length] : null;
    if (prevCh && prevCh.sym === ch.sym && s % 32 !== 0) return; // re-voice only on changes
    let len = 8;
    while (len < 32 && this.chordAhead(len).sym === ch.sym && s + len < sec.bars * 16) len += 8;
    const v = voicing(ch, p.lo, p.hi, p.voices || 4, p.prev);
    p.prev = v;
    v.forEach((m) => INSTRUMENTS[p.inst](p.bus, time, m, 0.8, len * this.stepDur));
  }

  /** Cached per-section generated material (lead lines, riffs). */
  material(p, sec, make) {
    const key = `${this.si}:${this.pass % 3}`;
    let m = p.cache.get(key);
    if (!m) {
      m = make(rngFrom(this.def.seed ^ (this.si * 7919) ^ (this.pass % 3) * 104729 ^ p.idx));
      p.cache.set(key, m);
    }
    return m;
  }

  stab(p, sec, s, time) {
    const hits = this.material(p, sec, (rng) => {
      const riffs = p.riffs;
      const riff = riffs[(p.riffChoice + this.si + this.pass) % riffs.length];
      return genRiff(sec, riff, p.lo, p.hi, rng);
    });
    for (const h of hits) {
      if (h.step !== s) continue;
      const [t, vel] = this.human(time, true);
      const dur = h.len * this.stepDur * 0.9;
      h.notes.forEach((m, i) => {
        const inst = p.inst === 'brass' ? (m >= 65 ? 'trumpet' : 'trombone') : p.inst;
        INSTRUMENTS[inst](p.bus, t + i * 0.003, m, vel * (i ? 0.7 : 0.9), dur);
      });
    }
  }

  lead(p, sec, s, time) {
    // Lead rests on every third pass of A sections: call and response with horns.
    if (sec.type === 'A' && this.pass % 3 === 2) return;
    const notes = this.material(p, sec, (rng) => genLead(this.def, sec, LEAD_RANGE[p.inst] || [64, 84], rng));
    for (const n of notes) {
      if (n.step !== s) continue;
      const [t, vel] = this.human(time, n.vel > 0.9);
      INSTRUMENTS[p.inst](p.bus, t, n.midi, vel * n.vel, n.len * this.stepDur * 0.92);
    }
  }

  dispose() {
    this.graph.forEach((n) => n.disconnect());
    this.parts.forEach((p) => {
      p.bus.disconnect();
    });
  }
}

// ---------------------------------------------------------------------------
// Player / scheduler
// ---------------------------------------------------------------------------

const PLAYER = {
  tracks: [],
  current: null,
  intensity: 0.5,
  timer: null,
  pending: null,
  waiting: false,
};

function tick() {
  PLAYER.timer = null;
  const ctx = ctxOrNull();
  if (!ctx) return;
  pump(ctx.currentTime + LOOKAHEAD);
  if (PLAYER.tracks.length && !isOffline()) PLAYER.timer = setTimeout(tick, TICK_MS);
}

function pump(limit) {
  const ctx = ctxOrNull();
  if (PLAYER.current && PLAYER.current.ctx !== ctx) PLAYER.current = null; // context was replaced
  // free tracks whose fade-out (and reverb tail) is over
  PLAYER.tracks = PLAYER.tracks.filter((tr) => {
    if (tr.ctx !== ctx || tr.stopAt + 3 < ctx.currentTime) {
      tr.dispose();
      return false;
    }
    return true;
  });
  for (const tr of PLAYER.tracks) {
    tr.intensity = PLAYER.intensity;
    tr.scheduleUntil(limit);
  }
}

function ensureTimer() {
  if (!PLAYER.timer && !isOffline()) PLAYER.timer = setTimeout(tick, TICK_MS);
}

function stopTrack(tr, sec) {
  const ctx = ctxOrNull();
  if (!tr || tr.stopAt !== Infinity) return;
  tr.fadeTo(0, Math.max(0.05, sec));
  tr.stopAt = ctx.currentTime + Math.max(0.05, sec);
}

/**
 * Start the music for a level/scene or a theme, crossfading from whatever is
 * playing. Calling again with the same spec keeps the current track running.
 * Before the audio is unlocked the request is remembered and starts on unlock.
 */
export function playMusic(spec = {}) {
  const ctx = ctxOrNull();
  if (!ctx) {
    PLAYER.pending = spec;
    if (!PLAYER.waiting) {
      PLAYER.waiting = true;
      onUnlock(() => {
        PLAYER.waiting = false;
        if (PLAYER.pending) playMusic(PLAYER.pending);
      });
    }
    return;
  }
  PLAYER.pending = null;
  if (PLAYER.current && PLAYER.current.ctx !== ctx) PLAYER.current = null;
  const { id } = describeSpec(spec);
  if (PLAYER.current && PLAYER.current.def.id === id && PLAYER.current.stopAt === Infinity) return;
  ensureKit(ctx);
  const def = buildDef(spec);
  const hadMusic = !!PLAYER.current;
  stopTrack(PLAYER.current, CROSSFADE);
  const tr = new Track(def, ctx.currentTime + 0.05);
  tr.fadeTo(1, hadMusic ? CROSSFADE : 0.4);
  PLAYER.current = tr;
  PLAYER.tracks.push(tr);
  pump(ctx.currentTime + LOOKAHEAD);
  ensureTimer();
}

/** Fade the music out. */
export function stopMusic(fadeSec = 1) {
  PLAYER.pending = null;
  if (!ctxOrNull()) return;
  stopTrack(PLAYER.current, fadeSec);
  PLAYER.current = null;
}

/** 0..1: higher intensity adds percussion and horn layers (tense rounds). */
export function setIntensity(x) {
  PLAYER.intensity = clamp(Number(x) || 0, 0, 1);
}

/** 0..1 pulse on every beat (stronger on the downbeat) for visuals. */
export function getBeat() {
  const ctx = ctxOrNull();
  const tr = PLAYER.current;
  if (!ctx || !tr) return 0;
  const t = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
  if (t < tr.t0) return 0;
  const beatDur = tr.stepDur * 4;
  const beats = (t - tr.t0) / beatDur;
  const phase = beats - Math.floor(beats);
  const down = Math.floor(beats) % 4 === 0 ? 1 : 0.7;
  return down * Math.exp(-phase * 5);
}

/** Description of the playing track, or null. */
export function currentTrackInfo() {
  const tr = PLAYER.current || (PLAYER.pending && { def: buildDef(PLAYER.pending) });
  return tr ? { ...tr.def.info } : null;
}

/**
 * Testing / offline rendering: schedule everything up to context time
 * `until` synchronously (the timer does not run for OfflineAudioContext).
 */
export function scheduleMusicUntil(until) {
  if (ctxOrNull()) pump(until);
}

/** Resolves when the percussion sample cache is ready (tests, offline renders). */
export function musicReady() {
  const ctx = ctxOrNull();
  return ctx ? ensureKit(ctx) : Promise.resolve();
}

/** Track metadata without playing it (for level select screens, tests). */
export function describeTrack(spec) {
  return { ...buildDef(spec).info };
}

// Synth voices shared with the sound effects.
export { tone, hiss, scrape, metal };
