// The living actor: a skeleton of SVG groups driven every frame.
//
// One shared requestAnimationFrame ticker updates every actor (and is
// stopped while the page is hidden). Each frame an actor blends its mood
// parameters, runs idle behaviour (breathing, blinks, saccades, head sway),
// evaluates the current gesture's keyframes, solves the two-bone arm IK,
// and writes only the SVG attributes whose values changed.

import { clamp, lerp, ease, wobble, approach, f } from './util.js';
import { eyeGeom, lidPath, lashPath, lowerLidPath, lowerLidEdge, browPath, mouthShapes, HX } from './face.js';
import { GESTURES } from './gestures.js';

// ---- moods -----------------------------------------------------------------

const BASE = { bInL: 0, bOutL: 0, bInR: 0, bOutR: 0, lid: 0, sq: 0.05, smL: 0.12, smR: 0.12, mo: 0, mw: 1, tilt: 0, nod: 0, sweat: 0, blush: 0, gx: 0, gy: 0, glow: 0 };
const M = (o) => ({ ...BASE, ...o });
export const MOODS = {
  neutral: M({}),
  happy: M({ bInL: 2, bOutL: 2.5, bInR: 2, bOutR: 2.5, sq: 0.38, lid: 0.04, smL: 0.9, smR: 0.9, mo: 0.2, mw: 1.04, tilt: 3, blush: 0.3 }),
  sad: M({ bInL: 5.5, bOutL: -2.5, bInR: 5.5, bOutR: -2.5, lid: -0.12, sq: 0.12, smL: -0.6, smR: -0.6, mw: 0.9, tilt: -4, nod: 4, gy: 0.3 }),
  angry: M({ bInL: -5.5, bOutL: 2, bInR: -5.5, bOutR: 2, lid: -0.06, sq: 0.4, smL: -0.5, smR: -0.5, mo: 0.06, mw: 0.92, nod: 2, blush: 0.2, glow: 1 }),
  thinking: M({ bInL: 4, bOutL: 6, bInR: -2.5, bOutR: -1, lid: -0.1, sq: 0.22, smL: -0.08, smR: 0.22, mw: 0.82, tilt: -5, gx: 0.5, gy: -0.55 }),
  smug: M({ bInL: 1, bOutL: 4.5, bInR: -1.5, bOutR: 0.5, lid: -0.3, sq: 0.3, smL: 0.08, smR: 0.78, tilt: 5, nod: -2, glow: 0.6 }),
  surprised: M({ bInL: 7.5, bOutL: 6.5, bInR: 7.5, bOutR: 6.5, lid: 0.2, sq: 0, smL: 0, smR: 0, mo: 0.55, mw: 0.72, nod: -3 }),
  nervous: M({ bInL: 5, bOutL: 0, bInR: 5, bOutR: 0, lid: 0.06, sq: 0.1, smL: -0.15, smR: 0.3, mo: 0.08, mw: 1.12, tilt: -2, sweat: 1, gx: -0.3 }),
};
const MOOD_KEYS = Object.keys(BASE);

// visemes: [open, width]
const VISEME = { a: [0.62, 1.02], e: [0.38, 1.15], i: [0.24, 1.2], o: [0.55, 0.74], u: [0.32, 0.66], m: [0, 0.95], f: [0.1, 1.05], c: [0.2, 1] };
function visemeFor(ch) {
  const c = ch.toLowerCase();
  if ('aáàâä'.includes(c)) return VISEME.a;
  if ('eéèë'.includes(c)) return VISEME.e;
  if ('iíy'.includes(c)) return VISEME.i;
  if ('oóöå'.includes(c)) return VISEME.o;
  if ('uúü'.includes(c)) return VISEME.u;
  if ('mbp'.includes(c)) return VISEME.m;
  if ('fv'.includes(c)) return VISEME.f;
  if (/[\s.,!?¡¿…—-]/.test(c)) return VISEME.m;
  return VISEME.c;
}

// ---- shared ticker -----------------------------------------------------------

const actors = new Set();
let raf = 0, last = 0;
function frame(now) {
  raf = 0;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  for (const a of actors) a.tick(dt);
  if (actors.size && !document.hidden) raf = requestAnimationFrame(frame);
}
function wake() {
  if (!raf && actors.size && !document.hidden) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake();
  });
}

// ---- IK ------------------------------------------------------------------------

/**
 * Two-bone IK: returns elbow E and (reachable) hand point H. Of the two
 * elbow solutions the one further out to the character's side (and a little
 * lower) is chosen, which keeps elbows natural for every pose.
 */
export function solveArm(S, T, L1, L2, side) {
  let dx = T[0] - S[0], dy = T[1] - S[1];
  let d = Math.hypot(dx, dy);
  const maxD = L1 + L2 - 0.5, minD = Math.abs(L1 - L2) + 1;
  if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
  if (d < minD) { dx *= minD / (d || 1); dy *= minD / (d || 1); d = minD; }
  const base = Math.atan2(dy, dx);
  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const A = Math.acos(cosA);
  const E1 = [S[0] + Math.cos(base + A) * L1, S[1] + Math.sin(base + A) * L1];
  const E2 = [S[0] + Math.cos(base - A) * L1, S[1] + Math.sin(base - A) * L1];
  const score = (E) => E[0] * side + E[1] * 0.35;
  const E = score(E1) >= score(E2) ? E1 : E2;
  const H = [S[0] + dx, S[1] + dy];
  return { E, H };
}
const angDown = (from, to) => Math.atan2(to[1] - from[1], to[0] - from[0]) * 57.29578 - 90;

/** Rest-pose transforms for a static render (portraits, first frame). */
export function restTransforms(geom, traits) {
  const b = geom.body, out = {};
  const restShape = (side) => (side < 0 ? 'hold' : traits.prop === 'fan' ? 'fan' : 'relax');
  for (const side of [-1, 1]) {
    const S = side < 0 ? 'L' : 'R', i = side < 0 ? 0 : 1;
    const { E, H } = solveArm(b.S[i], b.rest[i], b.L1, b.L2, side);
    const fa = angDown(E, H);
    out['ua' + S] = `translate(${f(b.S[i][0])} ${f(b.S[i][1])}) rotate(${f(angDown(b.S[i], E))})`;
    out['fa' + S] = `translate(${f(E[0])} ${f(E[1])}) rotate(${f(fa)})`;
    const coupled = restShape(side) === 'hold' ? fa * 0.2 + (side < 0 ? -8 : 8) : fa;
    out['h' + S] = `translate(${f(H[0])} ${f(H[1])}) rotate(${f(coupled)})`;
    out['hs-' + restShape(side) + '@' + S] = true;
  }
  return out;
}

// ---- the actor ---------------------------------------------------------------

/** Keyframe evaluation for one channel at time t. */
function sample(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t <= k[0]) {
      const p = keys[i - 1];
      const u = (t - p[0]) / (k[0] - p[0] || 1);
      return lerp(p[1], k[1], (ease[k[2] || 'inout'] || ease.inout)(u));
    }
  }
  return keys[keys.length - 1][1];
}

export class Actor {
  /**
   * svg: the character's <svg>; geom: {face, body}; traits; opts {mirror, kind}
   */
  constructor(svg, geom, traits, opts = {}) {
    this.svg = svg;
    this.g = geom.face;
    this.b = geom.body;
    this.t = traits;
    this.kind = opts.kind || 'regular';
    this.mirror = !!opts.mirror;
    this.seed = (traits.seed % 1000) * 0.37;
    this.p = {};
    for (const el of svg.querySelectorAll('[data-p]')) {
      const k = el.getAttribute('data-p');
      if (this.p[k]) {
        if (!Array.isArray(this.p[k])) this.p[k] = [this.p[k]];
        this.p[k].push(el);
      } else this.p[k] = el;
    }
    // hand shape groups for each side
    this.handShapes = { L: {}, R: {} };
    for (const S of ['L', 'R']) {
      const h = this.p['h' + S];
      for (const el of h.querySelectorAll('[data-p^="hs-"]')) this.handShapes[S][el.getAttribute('data-p').slice(3)] = el;
    }
    this.restShape = { L: 'hold', R: traits.prop === 'fan' ? 'fan' : 'relax' };
    this.shape = { L: null, R: null };
    this.fanEl = this.handShapes.L.hold.querySelector('[data-p="fan"]');
    this.eg = { L: eyeGeom(this.g, -1), R: eyeGeom(this.g, 1) };
    this.baseLid = this.g.eye.lid;

    this.time = Math.random() * 10;
    this.mood = { ...MOODS.neutral };
    this.moodTarget = { ...MOODS.neutral };
    this.baseMood = 'neutral';
    this.gesture = null;
    this.queue = [];
    this.blink = { next: 1 + Math.random() * 3, t: -1, double: false };
    this.sacc = { next: 0.5, x: 0, y: 0 };
    this.gaze = { x: 0, y: 0 };
    this.look = null;
    this.talk = null;
    this.mouthCur = { open: 0, w: 1 };
    this.spring = { y: 0, v: 0, x: 0, vx: 0 };
    this.paused = false;
    this.stdW = 0;
    this.cache = new Map();
    this.fx = this.initFx();
    this.applyShape('L', this.restShape.L);
    this.applyShape('R', this.restShape.R);
    actors.add(this);
    wake();
  }

  // -- public controls --
  setMood(m) {
    this.baseMood = MOODS[m] ? m : 'neutral';
    if (!this.gesture || !this.gesture.def.mood) this.moodTarget = { ...MOODS[this.baseMood] };
  }

  play(name) {
    let def = GESTURES[name];
    if (name === 'enter' && (this.kind === 'boss' || this.kind === 'megaboss')) def = GESTURES.bossEnter;
    if (!def) return Promise.resolve();
    return new Promise((resolve) => {
      this.queue.push({ def, name, resolve });
      if (!this.gesture) this.nextGesture();
    });
  }

  say(text, ms) {
    const dur = ms || 900 + text.length * 55;
    const speak = Math.min(dur * 0.85, text.length * 62) / 1000;
    if (this.talk) this.talk.resolve();
    return new Promise((resolve) => {
      this.talk = { text, t: 0, speak, dur: dur / 1000, resolve };
    });
  }

  lookAt(x, y) {
    this.look = x == null ? null : { x: clamp(x, -1, 1) * (this.mirror ? -1 : 1), y: clamp(y || 0, -1, 1) };
  }

  setPaused(p) {
    this.paused = !!p;
    if (!p) wake();
  }

  destroy() {
    actors.delete(this);
    for (const q of this.queue) q.resolve();
    if (this.gesture) this.gesture.resolve();
    if (this.talk) this.talk.resolve();
    this.queue = [];
    this.gesture = null;
  }

  // -- internals --
  nextGesture() {
    const g = this.queue.shift();
    if (!g) {
      this.gesture = null;
      this.moodTarget = { ...MOODS[this.baseMood] };
      return;
    }
    this.gesture = { ...g, t: 0, fired: new Set() };
    if (g.def.mood) this.moodTarget = { ...MOODS[g.def.mood] };
  }

  set(el, attr, v) {
    if (!el) return;
    const key = el;
    let c = this.cache.get(key);
    if (!c) { c = {}; this.cache.set(key, c); }
    if (c[attr] !== v) {
      c[attr] = v;
      if (attr === 'display') el.style.display = v;
      else el.setAttribute(attr, v);
    }
  }

  applyShape(S, name) {
    const real = name === 'rest' ? this.restShape[S] : name;
    if (this.shape[S] === real) return;
    const shapes = this.handShapes[S];
    if (!shapes[real]) return;
    for (const [k, el] of Object.entries(shapes)) el.style.display = k === real ? '' : 'none';
    this.shape[S] = real;
  }

  emit(ev) {
    if (ev === 'shake') {
      const strength = this.kind === 'megaboss' ? 1 : this.kind === 'boss' ? 0.7 : 0.3;
      window.dispatchEvent(new CustomEvent('dc-shake', { detail: { strength } }));
    } else if (ev === 'aura') {
      this.fx.flare = 1;
      window.dispatchEvent(new CustomEvent('dc-shake', { detail: { strength: this.kind === 'megaboss' ? 0.8 : 0.45 } }));
    }
  }

  tick(dt) {
    if (this.paused || !this.svg.isConnected) return;
    this.time += dt;
    const T = this.time;

    // gesture channels
    const ch = {};
    const gs = this.gesture;
    if (gs) {
      gs.t += dt;
      const def = gs.def;
      for (const k in def.ch) ch[k] = sample(def.ch[k], gs.t);
      if (def.shapes) {
        for (const S of ['L', 'R']) {
          const list = def.shapes[S];
          if (!list) continue;
          let cur = null;
          for (const [tt, name] of list) if (gs.t >= tt) cur = name;
          if (cur) this.applyShape(S, cur);
        }
      }
      if (def.events) for (const [tt, ev] of def.events) if (gs.t >= tt && !gs.fired.has(tt)) { gs.fired.add(tt); this.emit(ev); }
      if (gs.t >= def.dur) {
        this.applyShape('L', 'rest');
        this.applyShape('R', 'rest');
        gs.resolve();
        this.nextGesture();
      }
    }
    const c = (k) => ch[k] || 0;

    // mood blend (~250 ms)
    const kM = approach(dt, 0.085);
    const m = this.mood;
    for (const k of MOOD_KEYS) m[k] += (this.moodTarget[k] - m[k]) * kM;

    // breathing
    const breath = Math.sin(T * 1.65 + this.seed);
    // blink
    const bl = this.blink;
    let blinkAmt = 0;
    if (bl.t >= 0) {
      bl.t += dt;
      const d = 0.17;
      blinkAmt = bl.t < d * 0.4 ? bl.t / (d * 0.4) : bl.t < d ? 1 - (bl.t - d * 0.4) / (d * 0.6) : 0;
      if (bl.t >= d) {
        bl.t = -1;
        bl.next = bl.double ? 0.12 : 1.8 + Math.random() * 4.2;
        bl.double = !bl.double && Math.random() < 0.18;
      }
    } else if ((bl.next -= dt) <= 0) bl.t = 0;

    // gaze: saccades unless looking at something or driven by a gesture
    const sc = this.sacc;
    if ((sc.next -= dt) <= 0) {
      sc.next = 0.5 + Math.random() * 2.4;
      sc.x = (Math.random() - 0.5) * 0.7;
      sc.y = (Math.random() - 0.5) * 0.4;
      if (Math.random() < 0.3) { sc.x = 0; sc.y = 0; }
    }
    let gx = this.look ? this.look.x : sc.x + m.gx;
    let gy = this.look ? this.look.y : sc.y + m.gy;
    if ('gx' in ch) gx = lerp(gx, ch.gx, Math.min(1, Math.abs(ch.gx) * 4 + 0.5 * (gs ? 1 : 0)));
    if ('gy' in ch) gy = lerp(gy, ch.gy, Math.min(1, Math.abs(ch.gy) * 4 + 0.5 * (gs ? 1 : 0)));
    const kG = approach(dt, 0.035);
    this.gaze.x += (clamp(gx, -1, 1) - this.gaze.x) * kG;
    this.gaze.y += (clamp(gy, -1, 1) - this.gaze.y) * kG;
    const G = this.gaze;

    // talking: visemes from the text being spoken
    let talkOpen = 0, talkW = 1;
    const tk = this.talk;
    if (tk) {
      tk.t += dt;
      if (tk.t < tk.speak) {
        const idx = Math.floor((tk.t / tk.speak) * tk.text.length);
        const v = visemeFor(tk.text[idx] || ' ');
        talkOpen = v[0] * 1.2 * (0.8 + 0.2 * Math.sin(T * 23));
        talkW = v[1];
      }
      if (tk.t >= tk.dur) { tk.resolve(); this.talk = null; }
    }
    const km = approach(dt, 0.045);
    this.mouthCur.open += (talkOpen - this.mouthCur.open) * km;
    this.mouthCur.w += (talkW - this.mouthCur.w) * km;

    // body + secondary motion (head lags body bobs via a spring)
    const by = c('by');
    const sp = this.spring;
    sp.v += ((by - sp.y) * 260 - sp.v * 18) * dt;
    sp.y += sp.v * dt;
    sp.vx += ((c('x') - sp.x) * 120 - sp.vx * 16) * dt;
    sp.x += sp.vx * dt;
    const headLagY = sp.y - by;
    const headLagTilt = clamp((sp.x - c('x')) * 0.04, -6, 6);

    const s = 1 + c('s');
    const op = clamp(1 + c('op'), 0, 1);
    this.set(this.p.root, 'transform', `translate(${f(c('x') + 200 * (1 - s))} ${f(c('y') + 500 * (1 - s))}) scale(${f(s)})`);
    this.set(this.p.root, 'opacity', f(op));
    const bodyT = `rotate(${f(c('lean'))} 200 500) translate(${f(c('bx'))} ${f(by)})`;
    this.set(this.p.body, 'transform', bodyT);
    this.set(this.p.arms, 'transform', bodyT);
    const sy = 1 + breath * 0.006;
    this.set(this.p.torso, 'transform', `matrix(1 0 0 ${f(sy * 1000) / 1000} 0 ${f(500 * (1 - sy) - breath * 0.6)})`);

    // head
    const tilt = wobble(T * 0.45, this.seed) * 1.6 + m.tilt + c('tilt') + headLagTilt;
    const nod = wobble(T * 0.37, this.seed + 4) * 1.2 + m.nod + c('nod') + G.y * 1.5;
    const yaw = clamp(wobble(T * 0.26, this.seed + 9) * 0.25 + G.x * 0.4 + c('yaw'), -1, 1);
    const hy = -breath * 1.4 + nod * 0.5 + headLagY - c('shrug') * 0.4;
    const headT = `translate(${f(yaw * 3)} ${f(hy)}) rotate(${f(tilt)} 200 222)`;
    this.set(this.p.head, 'transform', headT);
    this.set(this.p.hairBack, 'transform', headT);
    this.set(this.p.feat, 'transform', `translate(${f(yaw * 5.5)} ${f(nod * 0.75)})`);
    this.set(this.p.hairF, 'transform', `translate(${f(yaw * 2)} 0)`);

    // eyes
    for (const S of ['L', 'R']) {
      const eg = this.eg[S];
      this.set(this.p['iris' + S], 'transform', `translate(${f(G.x * eg.ew * 0.42)} ${f(G.y * eg.eh * 0.45)})`);
      const open = clamp((this.baseLid + m.lid - Math.max(0, G.y) * 0.22 + Math.max(0, -G.y) * 0.08) * (1 - blinkAmt), 0, 1.12);
      const ok = Math.round(open * 100) / 100;
      this.set(this.p['lid' + S], 'd', lidPath(eg, ok));
      this.set(this.p['lash' + S], 'd', lashPath(eg, ok, this.t.lashes));
      const q = Math.round(clamp(m.sq + blinkAmt * 0.2, 0, 1) * 50) / 50;
      this.set(this.p['llid' + S], 'd', lowerLidPath(eg, q));
      this.set(this.p['lledge' + S], 'd', lowerLidEdge(eg, q));
      const raise = c('brow') + (tk && tk.t < tk.speak ? Math.max(0, Math.sin(T * 5.3)) * 1.6 : 0);
      const bi = Math.round((m['bIn' + S] + raise) * 4) / 4, bo = Math.round((m['bOut' + S] + raise * 0.7) * 4) / 4;
      this.set(this.p['brow' + S], 'd', browPath(eg, bi, bo, this.t.brow || 1, this.t.arch ?? 2));
    }

    // mouth
    const mo = clamp(m.mo + this.mouthCur.open + c('mo'), 0, 1);
    const talking = this.mouthCur.open > 0.02;
    const mw = talking ? lerp(m.mw, this.mouthCur.w, 0.7) : m.mw;
    const key = `${Math.round(mo * 60)}|${Math.round(m.smL * 40)}|${Math.round(m.smR * 40)}|${Math.round(mw * 40)}`;
    if (key !== this.mouthKey) {
      this.mouthKey = key;
      const ms = mouthShapes(this.g, this.t, { open: mo, smL: m.smL, smR: m.smR, w: mw });
      this.set(this.p.minner, 'd', ms.inner);
      this.set(this.p.mclip, 'd', ms.inner);
      this.set(this.p.lupper, 'd', ms.upper);
      this.set(this.p.llower, 'd', ms.lower);
      this.set(this.p.mline, 'd', ms.line);
      this.set(this.p.teeth, 'transform', `translate(0 ${f(ms.teethDy)})`);
      this.set(this.p.lteeth, 'transform', `translate(0 ${f(ms.lowTeethDy)})`);
      this.set(this.p.tongue, 'transform', `translate(0 ${f(ms.lowTeethDy)})`);
      this.set(this.p.lhi, 'transform', `translate(0 ${f(ms.hiDy - 2.6)})`);
      this.set(this.p.jawg, 'transform', `translate(0 ${f(mo * 11)})`);
      this.corner = ms.corners;
    }
    if (this.p.cigar && this.corner) {
      this.set(this.p.cigar, 'transform', `translate(${f(this.corner[2] - 3)} ${f(this.corner[3] + 1)}) rotate(${f(-m.smR * 8 + mo * 14)})`);
    }
    this.set(this.p.folds, 'opacity', f(clamp(0.15 + (this.t.age || 0) * 0.4 + Math.max(0, (m.smL + m.smR) / 2) * 0.35, 0, 1)));
    this.set(this.p.sweat, 'opacity', f(m.sweat));
    this.set(this.p.blush, 'opacity', f(clamp((this.t.blush ?? 0.35) + m.blush, 0, 1)));

    // arms (IK)
    const b = this.b;
    const shrug = c('shrug') + breath * 1.2;
    const wob = (k) => wobble(T * 0.8, this.seed + k) * 0.8;
    const idleFan = this.restShape.R === 'fan' && !gs ? Math.sin(T * 5) * 10 : 0;
    // characters with a non-table rest pose (fan) gesture from the table pose
    const wantStd = gs && ('rx' in gs.def.ch || 'ry' in gs.def.ch) && gs.t < gs.def.dur - 0.25 ? 1 : 0;
    this.stdW += (wantStd - this.stdW) * approach(dt, 0.12);
    const rR = [lerp(b.rest[1][0], b.stdRest[0], this.stdW), lerp(b.rest[1][1], b.stdRest[1], this.stdW)];
    const targets = {
      L: [b.rest[0][0] + c('lx') + wob(1), b.rest[0][1] + c('ly') + wob(2)],
      R: [rR[0] + c('rx') + wob(3), rR[1] + c('ry') + wob(4)],
    };
    for (const S of ['L', 'R']) {
      const i = S === 'L' ? 0 : 1, side = S === 'L' ? -1 : 1;
      const Sh = [b.S[i][0], b.S[i][1] - shrug];
      const { E, H } = solveArm(Sh, targets[S], b.L1, b.L2, side);
      const fa = angDown(E, H);
      this.set(this.p['ua' + S], 'transform', `translate(${f(Sh[0])} ${f(Sh[1])}) rotate(${f(angDown(Sh, E))})`);
      this.set(this.p['fa' + S], 'transform', `translate(${f(E[0])} ${f(E[1])}) rotate(${f(fa)})`);
      const shape = this.shape[S];
      const wrist = c(S === 'L' ? 'lw' : 'rw') * side + (shape === 'fan' ? idleFan : 0);
      const coupled = shape === 'hold' ? fa * 0.2 - 8 : fa;
      const ha = coupled + wrist;
      this.set(this.p['h' + S], 'transform', `translate(${f(H[0])} ${f(H[1])}) rotate(${f(ha)})`);
      if (S === 'L' && shape === 'hold' && this.fanEl) this.set(this.fanEl, 'transform', `rotate(${f(ha * 0.8 + 6)})`);
    }

    this.updateFx(dt, T, { mo, hy, tilt, yaw, nod, m });
  }

  // -- effects: smoke, steam, sparkles, flames, glints, glowing eyes --
  initFx() {
    const fx = { flare: 0, list: (k) => (this.p[k] ? (Array.isArray(this.p[k]) ? this.p[k] : [this.p[k]]) : []) };
    fx.smoke = fx.list('smoke').map((el, i) => ({ el, age: i * 0.45, life: 4 }));
    fx.sparks = fx.list('spark').map((el, i) => ({ el, phase: i * 0.83, x: el.transform.baseVal.length ? el.transform.baseVal[0].matrix.e : 0, y: el.transform.baseVal.length ? el.transform.baseVal[0].matrix.f : 0 }));
    fx.flames = fx.list('flame').map((el, i) => ({ el, phase: i * 1.7, x: el.transform.baseVal[0].matrix.e }));
    fx.embers = fx.list('ember').filter((el) => el.tagName === 'circle' && el.hasAttribute('data-i')).map((el, i) => ({ el, age: i * 0.3, life: 4.2, x: 0 }));
    fx.glow = fx.list('eyeglow');
    return fx;
  }

  updateFx(dt, T, st) {
    const fx = this.fx;
    fx.flare = Math.max(0, fx.flare - dt * 0.8);
    // cigar smoke rises from the ember, curling with a sine
    if (fx.smoke.length && this.corner) {
      const a = (st.tilt * Math.PI) / 180;
      const ang = ((22 - st.m.smR * 8 + st.mo * 14) * Math.PI) / 180;
      const lx = this.corner[2] - 3 + Math.cos(ang) * 40 + st.yaw * 5.5;
      const ly = this.corner[3] + 1 + Math.sin(ang) * 40 + st.nod * 0.75;
      // static head enlargement, then rotate about the head pivot
      const hx0 = 200 + (lx - 200) * 1.16, hy0 = 238 + (ly - 222) * 1.16;
      const px = 200 + (hx0 - 200) * Math.cos(a) - (hy0 - 222) * Math.sin(a) + st.yaw * 3;
      const py = 222 + (hx0 - 200) * Math.sin(a) + (hy0 - 222) * Math.cos(a) + st.hy;
      for (const p of fx.smoke) {
        p.age += dt;
        if (p.age > p.life) { p.age -= p.life; p.ox = px; p.oy = py; }
        if (p.ox == null) { p.ox = px; p.oy = py; }
        const k = p.age / p.life;
        const x = p.ox + Math.sin(p.age * 1.6 + p.age * p.age * 0.3) * 10 * k + k * 26;
        const y = p.oy - p.age * 34;
        this.set(p.el, 'transform', `translate(${f(x)} ${f(y)}) scale(${f(0.35 + k * 2.4)})`);
        this.set(p.el, 'opacity', f(Math.sin(Math.PI * Math.min(1, k * 1.1)) * 0.8));
      }
      const ember = this.p.ember;
      if (ember && !Array.isArray(ember)) this.set(ember, 'opacity', f(0.6 + 0.4 * Math.sin(T * 3.1) * Math.sin(T * 1.7)));
    }
    if (this.p.steam) this.set(this.p.steam, 'transform', `translate(${f(Math.sin(T * 1.3) * 2)} ${f(-((T * 8) % 10))})`);
    if (this.p.steam) this.set(this.p.steam, 'opacity', f(0.25 + 0.15 * Math.sin(T * 2)));
    // diva: sparkles twinkle, shimmer sweeps the sequins, feathers sway
    for (const s of fx.sparks) {
      const v = Math.max(0, Math.sin(T * 2.2 + s.phase * 2.7)) ** 6;
      this.set(s.el, 'transform', `translate(${s.x} ${s.y}) rotate(${f(T * 40 + s.phase * 30)}) scale(${f(v * 0.9)})`);
    }
    if (this.p.shimmerG) {
      const k = ((T * 0.35) % 1.6) - 0.3;
      this.set(this.p.shimmerG, 'gradientTransform', `translate(${f(k * 400 - 200)} 0)`);
    }
    if (this.p.feathers) this.set(this.p.feathers, 'transform', `translate(200 84) rotate(${f(Math.sin(T * 1.1) * 2.5)}) scale(${f(1 + Math.sin(T * 1.7) * 0.015)})`);
    if (this.p.pulse) {
      const pulse = 0.75 + 0.25 * Math.sin(T * 2.4) + fx.flare * 0.6;
      this.set(this.p.pulse, 'opacity', f(Math.min(1, pulse)));
    }
    // megaboss flames lick upwards
    for (const fl of fx.flames) {
      const sy = 0.82 + 0.18 * Math.sin(T * 6.3 + fl.phase) + 0.08 * Math.sin(T * 11.7 + fl.phase * 2) + fx.flare * 0.5;
      const sk = Math.sin(T * 3.1 + fl.phase) * 6;
      this.set(fl.el, 'transform', `translate(${fl.x} 500) skewX(${f(sk)}) scale(${f(1 + 0.06 * Math.sin(T * 4 + fl.phase))} ${f(sy)})`);
    }
    for (const e of fx.embers) {
      e.age += dt;
      if (e.age > e.life) { e.age -= e.life; e.x = 40 + Math.random() * 320; }
      if (!e.x) e.x = 40 + ((e.age * 997) % 320);
      const k = e.age / e.life;
      this.set(e.el, 'transform', `translate(${f(e.x + Math.sin(e.age * 3 + e.x) * 12)} ${f(500 - k * 460)})`);
      this.set(e.el, 'opacity', f(Math.sin(Math.PI * k) * 0.9));
    }
    if (fx.glow.length) {
      const g = clamp(st.m.glow * 0.8 + fx.flare + (this.kind === 'megaboss' ? 0.45 + 0.2 * Math.sin(T * 3) : 0), 0, 1);
      for (const el of fx.glow) this.set(el, 'opacity', f(g));
    }
    // shark: periodic glint on the gold tooth when smiling
    if (this.p.glint) {
      const ph = (T % 4.5) / 4.5;
      const v = st.m.smR > 0.4 && ph < 0.12 ? Math.sin((ph / 0.12) * Math.PI) : 0;
      this.set(this.p.glint, 'transform', `translate(${HX + 7} ${f(this.g.mouthY + 1 + (this.mouthKey ? 0 : 0))}) rotate(${f(ph * 200)}) scale(${f(v * 0.7)})`);
    }
    // earrings swing with head motion
    const sw = Math.sin(T * 2.1 + this.seed) * 4 - st.tilt * 1.5;
    for (const k of ['earringL', 'earringR']) {
      const el = this.p[k];
      if (el) {
        const cx = k === 'earringL' ? HX - this.g.cw + 2.5 - 4 : HX + this.g.cw - 2.5 + 4;
        this.set(el, 'transform', `rotate(${f(sw)} ${f(cx)} 176)`);
      }
    }
  }
}
