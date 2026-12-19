// Small numeric, colour and easing helpers shared by the character modules.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;

/** Format a number for SVG attributes (2 decimals, no trailing zeros). */
export const f = (n) => Math.round(n * 100) / 100;

/** Deterministic PRNG (mulberry32) so a character always looks the same. */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---- colours ---------------------------------------------------------------

function parse(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function hex([r, g, b]) {
  const c = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}
/** Mix two hex colours (t=0 -> a, t=1 -> b). */
export function mix(a, b, t) {
  const x = parse(a), y = parse(b);
  return hex([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)]);
}
/** Lighten (amt>0, towards white) or darken (amt<0, towards a warm black). */
export function shade(c, amt) {
  return amt >= 0 ? mix(c, '#ffffff', amt) : mix(c, '#1a0d08', -amt);
}
/** Perceived luminance 0..1. */
export function luma(c) {
  const [r, g, b] = parse(c);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

// ---- easing ------------------------------------------------------------------

export const ease = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  inout: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  sine: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  // overshoot then settle (follow-through)
  back: (t) => {
    const c = 1.9;
    return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
  },
  // pull back first, then go (anticipation)
  antic: (t) => {
    const c = 1.6;
    return (c + 1) * t * t * t - c * t * t;
  },
  bounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

/** Smooth value noise in [-1, 1] built from a few incommensurate sines. */
export function wobble(t, seed = 0) {
  return (
    Math.sin(t * 1.13 + seed) * 0.5 +
    Math.sin(t * 2.71 + seed * 1.7) * 0.3 +
    Math.sin(t * 0.37 + seed * 2.3) * 0.2
  );
}

/** Exponential approach factor for frame-rate independent smoothing. */
export const approach = (dt, tau) => 1 - Math.exp(-dt / tau);
