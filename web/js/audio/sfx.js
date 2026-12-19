// Dominoes Caliente: synthesised sound effects.
//
// sfx(name, opts) plays one effect through the sfx bus. Nothing is loaded
// from files: clicks are damped sine modes plus filtered noise, horns and
// mallets reuse the music instruments, and the dense effects (tile shuffle,
// crowd cheer, firework crackle) are rendered once per AudioContext into
// buffers by small DSP routines below.
//
// opts: { material?: 'ivory'|'wood'|'stone'|'glass'|'neon', points?: number,
//         pan?: -1..1, volume?: 0..1, final?: boolean (countdown) }

import { ctxOrNull, buses, voice, noiseBuffer, duckMusic } from './engine.js';
import { INSTRUMENTS as I, DRUMS, tone, hiss, metal } from './music.js';

const MAX_ACTIVE = 24; // simultaneous effects
const IMPORTANT = new Set(['win', 'lose', 'levelUp', 'bossAppear', 'domino', 'capicua']);
const MIN_GAP = { hover: 0.045, click: 0.03, select: 0.03, place: 0.02 };

const state = { active: 0, last: new Map(), buffers: null, bufCtx: null };

/** Fake track context for the shared percussion voices. */
const KIT = {
  tune: { conga: 215, bongo: 540, bell: 560, timbal: 400 },
  stepDur: 0.09,
  chordNow: { root: 0, pcs: [0, 4, 7] },
  def: { tonicChord: { root: 0, pcs: [0, 4, 7] } },
};

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

const MATERIALS = {
  ivory: { modes: [2150, 3380, 5250], decay: 0.035, thump: 150, noise: 3500 },
  wood: { modes: [820, 1340, 2300], decay: 0.05, thump: 115, noise: 1800 },
  stone: { modes: [1500, 2650, 4100], decay: 0.02, thump: 105, noise: 2600, grit: true },
  glass: { modes: [3900, 6150, 8350], decay: 0.15, thump: 180, noise: 6000 },
  neon: { modes: [1760, 2640, 3520], decay: 0.05, thump: 140, noise: 4200, synth: true },
};

/** A tile touching the table: resonant modes, contact noise and a table thump. */
function impact(d, t, material, vel, pitch = 1) {
  const m = MATERIALS[material] || MATERIALS.ivory;
  const amps = [0.42, 0.24, 0.12];
  m.modes.forEach((f, i) => {
    const ff = f * pitch * rnd(0.97, 1.03);
    tone(d, t, ff * 1.01, ff, m.decay * (1 - i * 0.25), vel * amps[i], 'sine', 0.005);
  });
  hiss(d, t, 'bandpass', m.noise * pitch, 1.1, 0.004, vel * 0.45);
  tone(d, t, m.thump * 1.3, m.thump, 0.05, vel * 0.55, 'sine', 0.02);
  if (m.grit) hiss(d, t, 'highpass', 2500, 0.7, 0.018, vel * 0.2);
  if (m.synth) {
    const v = voice(d);
    const o = v.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(880 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(1760 * pitch, t + 0.08);
    const lp = v.node(v.ctx.createBiquadFilter());
    lp.type = 'lowpass';
    lp.Q.value = 8;
    lp.frequency.setValueAtTime(800, t);
    lp.frequency.exponentialRampToValueAtTime(5000, t + 0.08);
    o.connect(lp).connect(v.out);
    v.out.gain.setValueAtTime(0, t);
    v.out.gain.linearRampToValueAtTime(vel * 0.07, t + 0.005);
    v.out.gain.setTargetAtTime(0, t + 0.04, 0.03);
    v.src(o, t, t + 0.25);
    v.done();
  }
}

/** Bell / chime: fundamental plus an inharmonic partial. */
function chime(d, t, midi, vel, tau = 0.5) {
  const f = mtof(midi);
  tone(d, t, f, f, tau, vel * 0.3, 'sine', 0.01);
  tone(d, t, f * 2.76, f * 2.76, tau * 0.35, vel * 0.12, 'sine', 0.01);
  tone(d, t, f * 5.4, f * 5.4, tau * 0.15, vel * 0.05, 'sine', 0.01);
}

function blip(d, t, f0, f1, vel, tau = 0.05, type = 'triangle') {
  tone(d, t, f0, f1, tau, vel, type, Math.min(0.06, tau));
}

/** Band-passed noise whose centre sweeps through the given points. */
function sweep(d, t, dur, freqs, vel, q = 1.5) {
  const v = voice(d);
  const s = v.ctx.createBufferSource();
  s.buffer = noiseBuffer();
  const bp = v.node(v.ctx.createBiquadFilter());
  bp.type = 'bandpass';
  bp.Q.value = q;
  bp.frequency.setValueAtTime(freqs[0], t);
  freqs.slice(1).forEach((f, i) => {
    bp.frequency.exponentialRampToValueAtTime(f, t + dur * (i + 1) / (freqs.length - 1));
  });
  s.connect(bp).connect(v.out);
  const g = v.out.gain;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vel, t + dur * 0.45);
  g.linearRampToValueAtTime(0, t + dur);
  v.src(s, t, t + dur + 0.02, Math.random());
  v.done();
}

/** Brass chord stab (top note first). */
function horns(d, t, notes, vel, dur) {
  notes.forEach((m, i) => (m >= 65 ? I.trumpet : I.trombone)(d, t + i * 0.004, m, vel * (i ? 0.75 : 1), dur));
}

function roll(d, t, dur, rate, vel) {
  const n = Math.floor(dur * rate);
  for (let i = 0; i < n; i++) {
    DRUMS.timbales(d, t + i / rate, i % 2 ? 'l' : 'h', vel * (0.5 + 0.5 * i / n), KIT);
  }
}

function playBuffer(d, t, buf, vel, rate = 1) {
  const v = voice(d, vel);
  const s = v.ctx.createBufferSource();
  s.buffer = buf;
  s.playbackRate.value = rate;
  s.connect(v.out);
  v.src(s, t, t + buf.duration / rate + 0.02);
  v.done();
}

// ---------------------------------------------------------------------------
// Pre-rendered buffers (computed once per AudioContext)
// ---------------------------------------------------------------------------

/** RBJ band-pass biquad as a per-sample closure. */
function bandpass(freq, q, rate) {
  const w = 2 * Math.PI * freq / rate;
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const b0 = alpha / a0;
  const a1 = -2 * Math.cos(w) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = b0 * x - b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

function makeBuffer(ctx, seconds, fill) {
  const rate = ctx.sampleRate;
  const buf = ctx.createBuffer(2, Math.floor(rate * seconds), rate);
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  fill(L, R, rate);
  let peak = 0;
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  if (peak > 0) {
    const k = 0.9 / peak;
    for (let i = 0; i < L.length; i++) {
      L[i] *= k;
      R[i] *= k;
    }
  }
  return buf;
}

/** Damped two-mode click added into a stereo buffer. */
function addClick(L, R, rate, at, f, decay, amp, pan) {
  const start = Math.floor(at * rate);
  const n = Math.min(L.length - start, Math.floor(decay * 7 * rate));
  const gl = amp * (1 - pan) ;
  const gr = amp * pan;
  for (let i = 0; i < n; i++) {
    const e = Math.exp(-i / (decay * rate));
    const ph = 2 * Math.PI * i / rate;
    const s = e * (Math.sin(ph * f) + 0.45 * Math.sin(ph * f * 1.57) + (i < 24 ? (Math.random() - 0.5) * 0.8 : 0));
    L[start + i] += s * gl;
    R[start + i] += s * gr;
  }
}

function shuffleBuffer(ctx) {
  return makeBuffer(ctx, 1.4, (L, R, rate) => {
    for (let k = 0; k < 120; k++) {
      const at = ((Math.random() + Math.random() + Math.random()) / 3) * 1.25;
      addClick(L, R, rate, at, rnd(1700, 4300), rnd(0.005, 0.016), rnd(0.12, 0.4), rnd(0.15, 0.85));
    }
    // the soft rumble of tiles sliding over felt
    const lp = bandpass(900, 0.6, rate);
    for (let i = 0; i < L.length; i++) {
      const x = i / L.length;
      const s = lp(Math.random() * 2 - 1) * 0.35 * Math.sin(Math.PI * x);
      L[i] += s;
      R[i] += s * 0.9;
    }
  });
}

function cheerBuffer(ctx) {
  return makeBuffer(ctx, 2.8, (L, R, rate) => {
    // voiced "yeahs": glottal saw through two vowel formants
    for (let v = 0; v < 22; v++) {
      const start = rnd(0, 0.45);
      const dur = rnd(0.9, 2.2);
      const f0 = rnd(150, 360);
      const f1 = bandpass(rnd(550, 800), 6, rate);
      const f2 = bandpass(rnd(1000, 1800), 8, rate);
      const pan = rnd(0.1, 0.9);
      const amp = rnd(0.3, 0.7);
      const i0 = Math.floor(start * rate);
      const n = Math.min(L.length - i0, Math.floor(dur * rate));
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const x = i / n;
        const f = f0 * (1 + 0.25 * Math.sin(Math.PI * Math.min(1, x * 1.6))) * (1 + 0.01 * Math.sin(i / rate * 30));
        ph += f / rate;
        const saw = (ph % 1) * 2 - 1;
        const src = saw * 0.7 + (Math.random() * 2 - 1) * 0.5;
        const env = Math.min(1, x * 8) * Math.pow(1 - x, 1.5);
        const s = (f1(src) + 0.6 * f2(src)) * env * amp;
        L[i0 + i] += s * (1 - pan);
        R[i0 + i] += s * pan;
      }
    }
    // applause
    for (let k = 0; k < 70; k++) {
      const at = rnd(0.15, 2.4);
      const i0 = Math.floor(at * rate);
      const bp = bandpass(rnd(900, 1800), 1.2, rate);
      const pan = rnd(0.1, 0.9);
      const amp = rnd(0.4, 0.9) * (1 - at / 3);
      for (let i = 0; i < 0.03 * rate && i0 + i < L.length; i++) {
        const s = bp(Math.random() * 2 - 1) * Math.exp(-i / (0.006 * rate)) * amp;
        L[i0 + i] += s * (1 - pan);
        R[i0 + i] += s * pan;
      }
    }
    // a whistle
    let ph = 0;
    const w0 = Math.floor(0.5 * rate);
    for (let i = 0; i < 0.7 * rate && w0 + i < L.length; i++) {
      const x = i / (0.7 * rate);
      ph += (1900 + 900 * Math.sin(Math.PI * x)) / rate;
      const s = Math.sin(2 * Math.PI * ph) * 0.12 * Math.sin(Math.PI * x);
      L[w0 + i] += s * 0.4;
      R[w0 + i] += s;
    }
  });
}

function crackleBuffer(ctx) {
  return makeBuffer(ctx, 1.6, (L, R, rate) => {
    for (let k = 0; k < 160; k++) {
      const at = Math.pow(Math.random(), 1.6) * 1.45;
      addClick(L, R, rate, at, rnd(2500, 7000), rnd(0.0015, 0.004), rnd(0.2, 1) * (1 - at / 1.6), rnd(0.05, 0.95));
    }
  });
}

function buffers(ctx) {
  if (state.bufCtx !== ctx) {
    state.bufCtx = ctx;
    state.buffers = { shuffle: shuffleBuffer(ctx), cheer: cheerBuffer(ctx), crackle: crackleBuffer(ctx) };
  }
  return state.buffers;
}

// ---------------------------------------------------------------------------
// The effects. Each returns its length in seconds and gets
// (dest, time, opts, ctx); `big` ones also get more reverb (see VERB).
// ---------------------------------------------------------------------------

const VERB = {
  win: 0.35, levelUp: 0.35, bossAppear: 0.45, domino: 0.3, capicua: 0.35, fireworks: 0.4, cheer: 0.25,
  lose: 0.3, score: 0.2, slam: 0.15, xp: 0.25, stamina: 0.25,
};

const SFX = {
  place(d, t, o) {
    impact(d, t, o.material || 'ivory', rnd(0.75, 0.95), rnd(0.96, 1.04));
    return 0.4;
  },
  slam(d, t, o) {
    impact(d, t, o.material || 'ivory', 1, 0.9);
    tone(d, t, 120, 42, 0.13, 1, 'sine', 0.08);
    hiss(d, t, 'lowpass', 1500, 0.7, 0.07, 0.7);
    [0.03, 0.06, 0.1, 0.15].forEach((dt, i) => impact(d, t + dt + rnd(0, 0.01), 'ivory', 0.25 / (i + 1), rnd(1.1, 1.4)));
    return 0.8;
  },
  shuffle(d, t, o, ctx) {
    playBuffer(d, t, buffers(ctx).shuffle, 0.55, rnd(0.95, 1.05));
    return 1.5;
  },
  draw(d, t) {
    sweep(d, t, 0.14, [900, 3200], 0.35, 1.2);
    impact(d, t + 0.13, 'ivory', 0.45, 1.1);
    return 0.4;
  },
  pass(d, t) {
    [0, 0.17].forEach((dt) => {
      tone(d, t + dt, 210, 180, 0.05, 0.75, 'sine', 0.02);
      hiss(d, t + dt, 'bandpass', 700, 1.4, 0.02, 0.6);
    });
    return 0.5;
  },
  select(d, t) {
    blip(d, t, 880, 1320, 0.32, 0.06);
    tone(d, t, 3000, 3000, 0.005, 0.15);
    return 0.3;
  },
  hover(d, t) {
    tone(d, t, 2400, 2350, 0.012, 0.16);
    return 0.1;
  },
  invalid(d, t) {
    [0, 0.15].forEach((dt, i) => {
      const v = voice(d);
      const o = v.ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = i ? 185 : 220;
      const lp = v.node(v.ctx.createBiquadFilter());
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      o.connect(lp).connect(v.out);
      const g = v.out.gain;
      g.setValueAtTime(0, t + dt);
      g.linearRampToValueAtTime(0.16, t + dt + 0.01);
      g.setValueAtTime(0.16, t + dt + 0.09);
      g.linearRampToValueAtTime(0, t + dt + 0.11);
      v.src(o, t + dt, t + dt + 0.12);
      v.done();
    });
    return 0.4;
  },
  score(d, t, o) {
    const pts = Math.max(0, Number(o.points) || 5);
    const n = Math.min(8, 2 + Math.floor(pts / 5));
    const base = 76 + Math.min(10, Math.floor(pts / 4));
    const steps = [0, 2, 4, 7, 9, 12, 14, 16];
    for (let i = 0; i < n; i++) {
      const tt = t + i * 0.065;
      chime(d, tt, base + steps[i], 0.8, 0.4);
      metal(d, tt, rnd(2300, 2700), 0.08, 0.03, 1.33); // coin glint
    }
    return 0.9 + n * 0.065;
  },
  win(d, t, o, ctx) {
    duckMusic(0.6, 1.6, 1);
    [72, 76, 79].forEach((m, i) => horns(d, t + i * 0.12, [m, m - 12], 0.85, 0.11));
    horns(d, t + 0.36, [84, 79, 76, 72, 60], 1, 1.1);
    roll(d, t, 0.34, 24, 0.7);
    DRUMS.crash(d, t + 0.36, 'x', 1);
    chime(d, t + 0.4, 96, 0.5, 0.8);
    playBuffer(d, t + 0.3, buffers(ctx).cheer, 0.25);
    return 3.2;
  },
  lose(d, t) {
    duckMusic(0.6, 2, 1);
    [58, 57, 56].forEach((m, i) => I.trombone(d, t + i * 0.36, m, 0.8, 0.3));
    I.trombone(d, t + 1.08, 55, 0.85, 1.1);
    return 2.6;
  },
  levelUp(d, t) {
    duckMusic(0.6, 1.4, 1);
    roll(d, t, 0.33, 24, 0.7);
    [0, 0.11, 0.22].forEach((dt) => horns(d, t + dt, [79, 74, 71, 55], 0.8, 0.08));
    horns(d, t + 0.36, [84, 79, 76, 72, 48], 1, 0.9);
    DRUMS.crash(d, t + 0.36, 'x', 1);
    [84, 88, 91, 96].forEach((m, i) => chime(d, t + 0.45 + i * 0.07, m, 0.5, 0.6));
    return 2.4;
  },
  bossAppear(d, t) {
    duckMusic(0.75, 2.2, 1.2);
    tone(d, t, 62, 31, 0.7, 1, 'sine', 0.3);
    hiss(d, t, 'lowpass', 320, 0.7, 0.45, 0.6);
    horns(d, t + 0.04, [55, 54, 49, 43, 42], 0.9, 1.1); // dissonant low cluster
    // reverse-cymbal style riser into a second hit
    const v = voice(d);
    const s = v.ctx.createBufferSource();
    s.buffer = noiseBuffer();
    const hp = v.node(v.ctx.createBiquadFilter());
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(200, t + 0.5);
    hp.frequency.exponentialRampToValueAtTime(6000, t + 2.1);
    s.connect(hp).connect(v.out);
    v.out.gain.setValueAtTime(0, t + 0.5);
    v.out.gain.exponentialRampToValueAtTime(0.01, t + 0.6);
    v.out.gain.exponentialRampToValueAtTime(0.35, t + 2.1);
    v.out.gain.linearRampToValueAtTime(0, t + 2.12);
    v.src(s, t + 0.5, t + 2.15, 0.1);
    v.done();
    DRUMS.taiko(d, t + 2.12, 't', 1, KIT);
    DRUMS.crash(d, t + 2.12, 'x', 1);
    horns(d, t + 2.12, [62, 61, 55, 50, 49], 1, 0.5);
    return 3.6;
  },
  capicua(d, t) {
    const up = [60, 64, 67, 72, 76, 79, 84, 88, 91, 96];
    up.forEach((m, i) => I.marimba(d, t + i * 0.035, m, 0.8 - i * 0.03));
    up.slice().reverse().forEach((m, i) => I.marimba(d, t + 0.38 + i * 0.03, m - 12, 0.6));
    [91, 96, 100].forEach((m, i) => chime(d, t + 0.3 + i * 0.05, m, 0.6, 0.9));
    return 1.8;
  },
  domino(d, t) {
    duckMusic(0.6, 1.4, 1);
    const run = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
    run.forEach((m, i) => I.piano(d, t + i * 0.022, m, 0.7, 0.3));
    roll(d, t + 0.05, 0.25, 28, 0.6);
    DRUMS.conga(d, t + 0.3, 's', 1, KIT);
    horns(d, t + 0.32, [86, 81, 79, 76, 50], 1, 0.12);
    horns(d, t + 0.5, [88, 84, 79, 76, 48], 1, 0.9);
    DRUMS.crash(d, t + 0.5, 'x', 1);
    DRUMS.timbales(d, t + 0.5, 'r', 1, KIT);
    return 2.2;
  },
  click(d, t) {
    hiss(d, t, 'bandpass', 2600, 1.2, 0.004, 0.45);
    tone(d, t, 1500, 1450, 0.01, 0.22);
    return 0.1;
  },
  back(d, t) {
    blip(d, t, 1320, 760, 0.3, 0.05);
    return 0.25;
  },
  countdown(d, t, o) {
    const f = o.final ? 1320 : 880;
    const tau = o.final ? 0.18 : 0.06;
    tone(d, t, f, f, tau, 0.4, 'sine', 0.01);
    tone(d, t, f * 2, f * 2, tau * 0.5, 0.08, 'square', 0.01);
    return 0.2 + tau * 6;
  },
  cheer(d, t, o, ctx) {
    playBuffer(d, t, buffers(ctx).cheer, 0.6, rnd(0.97, 1.03));
    return 3;
  },
  fireworks(d, t, o, ctx) {
    const v = voice(d);
    const w = v.ctx.createOscillator();
    w.frequency.setValueAtTime(700, t);
    w.frequency.exponentialRampToValueAtTime(1900, t + 0.7);
    w.connect(v.out);
    v.out.gain.setValueAtTime(0, t);
    v.out.gain.linearRampToValueAtTime(0.06, t + 0.1);
    v.out.gain.linearRampToValueAtTime(0, t + 0.72);
    v.src(w, t, t + 0.75);
    v.done();
    hiss(d, t, 'bandpass', 3000, 0.8, 0.25, 0.05, 0.3);
    tone(d, t + 0.75, 90, 38, 0.3, 1, 'sine', 0.15);
    hiss(d, t + 0.75, 'lowpass', 1300, 0.7, 0.22, 0.8);
    playBuffer(d, t + 0.85, buffers(ctx).crackle, 0.35);
    return 2.8;
  },
  whoosh(d, t) {
    sweep(d, t, 0.45, [300, 2800, 600], 0.8, 1.3);
    return 0.6;
  },
  stamina(d, t) {
    [0, 0.2].forEach((dt, i) => tone(d, t + dt, 75, 48, 0.08, i ? 0.6 : 0.8, 'sine', 0.05));
    [60, 64, 67, 72].forEach((m, i) => {
      const v = voice(d);
      const o = v.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(mtof(m - 5), t + 0.3);
      o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.7);
      o.connect(v.out);
      v.out.gain.setValueAtTime(0, t + 0.3);
      v.out.gain.linearRampToValueAtTime(0.09, t + 0.6 + i * 0.03);
      v.out.gain.setTargetAtTime(0, t + 0.85, 0.15);
      v.src(o, t + 0.3, t + 1.9);
      v.done();
    });
    return 2;
  },
  xp(d, t) {
    [84, 88, 91, 96].forEach((m, i) => {
      blip(d, t + i * 0.05, mtof(m), mtof(m) * 1.01, 0.18, 0.05, 'square');
      chime(d, t + i * 0.05, m, 0.25, 0.25);
    });
    return 0.7;
  },
};

/** Effect names (for the settings / dev pages). */
export const SFX_NAMES = Object.keys(SFX);

/**
 * Play a sound effect. Silently ignored before the audio is unlocked, for
 * unknown names, when too many effects are already sounding, or when the
 * same effect was just triggered (hover spam etc.).
 */
export function sfx(name, opts = {}) {
  const ctx = ctxOrNull();
  const b = buses();
  const fn = SFX[name];
  if (!ctx || !b || !fn || ctx.state === 'closed') return;
  const now = ctx.currentTime;
  const last = state.last.get(name);
  if (last !== undefined && now - last < (MIN_GAP[name] || 0.025) && now >= last) return;
  if (state.active >= MAX_ACTIVE && !IMPORTANT.has(name)) return;
  state.last.set(name, now);

  const out = ctx.createGain();
  out.gain.value = Math.min(1, Math.max(0, opts.volume === undefined ? 1 : Number(opts.volume) || 0));
  const pan = ctx.createStereoPanner();
  pan.pan.value = Math.min(1, Math.max(-1, Number(opts.pan) || 0));
  const send = ctx.createGain();
  send.gain.value = VERB[name] || 0.08;
  out.connect(pan).connect(b.sfxBus);
  pan.connect(send).connect(b.sfxVerbIn);

  const t = now + 0.005;
  const len = fn(out, t, opts, ctx);

  // A silent clock source tells us (sample-accurately, also offline) when the
  // effect is over so its routing nodes can be released.
  state.active++;
  const clock = ctx.createConstantSource();
  const mute = ctx.createGain();
  mute.gain.value = 0;
  clock.connect(mute).connect(out);
  clock.onended = () => {
    state.active--;
    [clock, mute, out, pan, send].forEach((n) => n.disconnect());
  };
  clock.start(t);
  clock.stop(t + len + 1.5);
}
