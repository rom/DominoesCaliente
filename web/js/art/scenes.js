// Procedural, animated backgrounds for Dominoes Caliente.
//
// Every scene is painted with Canvas 2D at runtime (no image files). Static
// parts are baked into offscreen layers on resize; only the animated parts
// (water, people, lights, particles ...) are drawn each frame.
//
// Public API:
//   SCENES                                  list of {id, name:{en,sv}, mood}
//   createScene(id, canvas, opts)           -> {resize, update, render, setQuality, destroy}
//   sceneThumbnail(id, w, h)                -> HTMLCanvasElement (static frame)
//
// A scene module (./scene/*.js) exports a definition object:
//   { id, name, mood,
//     setup(env) -> st          layout + animated state (called on each resize)
//     bake(g, env, st)          back layer (static)
//     bakeFront?(g, env, st)    front layer (static, drawn over drawMid)
//     update?(dt, env, st)      advance animation
//     drawMid?(g, env, st)      animated elements between back and front
//     drawTop?(g, env, st)      animated elements over everything
//     vignette?: number }

import { makeRng, makeLayer, makeVignette, mul, tintLayer, applyGrain } from './scene/kit.js';
import havana from './scene/havana.js';
import florida from './scene/florida.js';
import cafe from './scene/cafe.js';
import club from './scene/club.js';
import pub from './scene/pub.js';
import smallCity from './scene/smallcity.js';
import bigCity from './scene/bigcity.js';

const DEFS = [havana, florida, cafe, club, pub, smallCity, bigCity];
const BY_ID = new Map(DEFS.map((d) => [d.id, d]));

export const SCENES = DEFS.map((d) => ({ id: d.id, name: { ...d.name }, mood: d.mood }));

const QUALITY = { low: 0, medium: 1, high: 2 };

// Night variant (boss levels): day scenes turn moonlit blue, night scenes
// turn an ominous crimson.
const NIGHT_TINT = { day: '#4a5590', dusk: '#4a5088', night: '#c25a78' };

function prefersReducedMotion() {
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * Create an animated scene bound to `canvas`.
 * opts: {night?: bool, seed?: int, quality?: 'low'|'medium'|'high', beat?: () => 0..1}
 */
export function createScene(id, canvas, opts = {}) {
  const def = BY_ID.get(id) || DEFS[0];
  const g = canvas.getContext('2d');
  const reduced = prefersReducedMotion();
  const tint = NIGHT_TINT[def.mood];
  const tintCache = new Map();

  const env = {
    W: 1, H: 1, dpr: 1, s: 1, cx: 0.5,
    t: 0,
    seed: (opts.seed ?? 1) >>> 0,
    night: !!opts.night,
    quality: QUALITY[opts.quality] ?? 2,
    reduced,
    // particle multiplier
    pm: 1,
    beat: typeof opts.beat === 'function' ? () => clamp01(opts.beat()) : () => 0,
    /** Colour for an animated element, darkened when the night grade is on. */
    nc(c) {
      if (!env.night) return c;
      const k = Array.isArray(c) ? c.join(',') : c;
      let v = tintCache.get(k);
      if (!v) {
        v = mul(c, tint);
        tintCache.set(k, v);
      }
      return v;
    },
    /** Apply the night grade to a baked layer (lights drawn afterwards stay bright). */
    grade(lg) {
      if (env.night) tintLayer(lg, env.W, env.H, tint, 1);
    },
  };

  let st = null;
  let back = null, front = null;

  function setPm() {
    env.pm = [0.25, 0.6, 1][env.quality] * (reduced ? 0.5 : 1);
  }
  setPm();

  function build() {
    const { W, H, dpr } = env;
    env.rng = makeRng(env.seed * 7919 + 17);
    st = def.setup(env);
    back = makeLayer(W, H, dpr);
    def.bake(back.g, env, st);
    applyGrain(back.g, 0, 0, W, H, env.quality ? 0.06 : 0.03);
    // the vignette is baked into the static layers (saves a full-screen fill per frame)
    const vig = makeVignette(back.g, W, H, def.vignette ?? 0.55);
    back.g.fillStyle = vig;
    back.g.fillRect(0, 0, W, H);
    front = null;
    if (def.bakeFront) {
      front = makeLayer(W, H, dpr);
      def.bakeFront(front.g, env, st);
      // grain only where the front layer has paint
      applyGrain(front.g, 0, 0, W, H, env.quality ? 0.035 : 0.02, 'source-atop');
      front.g.globalCompositeOperation = 'source-atop';
      front.g.fillStyle = vig;
      front.g.fillRect(0, 0, W, H);
      front.g.globalCompositeOperation = 'source-over';
    }
  }

  const api = {
    resize(cssW, cssH, dpr = 1) {
      env.W = Math.max(1, Math.round(cssW));
      env.H = Math.max(1, Math.round(cssH));
      env.dpr = Math.max(0.5, Math.min(3, dpr));
      // composition scale: 1 at 1080p, follows height but never so large that
      // a narrow portrait screen shows only a sliver of the scene
      env.s = Math.min(env.H / 1080, env.W / 560);
      env.cx = env.W / 2;
      canvas.width = Math.round(env.W * env.dpr);
      canvas.height = Math.round(env.H * env.dpr);
      build();
    },
    update(dt) {
      if (!st) return;
      dt = Math.min(0.1, Math.max(0, dt || 0));
      env.t += dt;
      if (def.update) def.update(dt, env, st);
    },
    render() {
      if (!st) return;
      g.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.drawImage(back.canvas, 0, 0, env.W, env.H);
      if (def.drawMid) def.drawMid(g, env, st);
      if (front) g.drawImage(front.canvas, 0, 0, env.W, env.H);
      if (def.drawTop) def.drawTop(g, env, st);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    },
    setQuality(q) {
      const v = QUALITY[q];
      if (v === undefined || v === env.quality) return;
      env.quality = v;
      setPm();
      if (st) build();
    },
    destroy() {
      st = back = front = null;
    },
  };
  return api;
}

function clamp01(v) {
  v = +v || 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Static frame of a scene for menus / level select. */
export function sceneThumbnail(id, w, h) {
  const canvas = document.createElement('canvas');
  const sc = createScene(id, canvas, { quality: 'high', seed: 1 });
  sc.resize(w, h, 1);
  // let animated elements settle into a natural-looking pose
  for (let i = 0; i < 40; i++) sc.update(1 / 20);
  sc.render();
  sc.destroy();
  return canvas;
}

