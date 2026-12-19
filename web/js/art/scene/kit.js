// Shared drawing toolkit for the procedural scene backgrounds.
// Everything here is plain Canvas 2D; no images are loaded.

// ---------------------------------------------------------------------------
// Deterministic random numbers (mulberry32)
// ---------------------------------------------------------------------------

/** Returns a seeded PRNG function r() in [0,1) with helpers attached. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  r.sign = () => (r() < 0.5 ? -1 : 1);
  return r;
}

// ---------------------------------------------------------------------------
// Colour helpers. Colours are '#rrggbb' strings or [r,g,b] arrays.
// ---------------------------------------------------------------------------

const rgbCache = new Map();

export function rgb(c) {
  if (Array.isArray(c)) return c;
  let v = rgbCache.get(c);
  if (!v) {
    const h = c.charAt(0) === '#' ? c.slice(1) : c;
    v = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    rgbCache.set(c, v);
  }
  return v;
}

/** CSS colour string with optional alpha. */
export function css(c, a = 1) {
  const v = rgb(c);
  const r = v[0] | 0, g = v[1] | 0, b = v[2] | 0;
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a < 0 ? 0 : a.toFixed(3)})`;
}

export function mix(a, b, t) {
  const x = rgb(a), y = rgb(b);
  return [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t];
}
export const lighten = (c, t) => mix(c, [255, 255, 255], t);
export const darken = (c, t) => mix(c, [0, 0, 0], t);
/** Multiply blend of two colours (like a coloured light hitting a surface). */
export function mul(a, b) {
  const x = rgb(a), y = rgb(b);
  return [(x[0] * y[0]) / 255, (x[1] * y[1]) / 255, (x[2] * y[2]) / 255];
}

/** Build a linear gradient from [[offset, colour, alpha?], ...]. */
export function linear(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  for (const s of stops) gr.addColorStop(s[0], css(s[1], s[2] ?? 1));
  return gr;
}
export function radial(g, x, y, r0, r1, stops, fx = x, fy = y) {
  const gr = g.createRadialGradient(fx, fy, r0, x, y, r1);
  for (const s of stops) gr.addColorStop(s[0], css(s[1], s[2] ?? 1));
  return gr;
}

// ---------------------------------------------------------------------------
// Canvas helpers
// ---------------------------------------------------------------------------

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** Offscreen layer in CSS pixels, internally scaled by dpr. */
export function makeLayer(w, h, dpr) {
  const canvas = makeCanvas(w * dpr, h * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { canvas, g };
}

/**
 * Sprite canvas for an element that animates as a whole (rotated / moved).
 * draw(g) is called with origin at (ox, oy) inside a w×h box in CSS px.
 */
export function makeSprite(w, h, ox, oy, dpr, draw) {
  const canvas = makeCanvas(w * dpr, h * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
  draw(g);
  return { canvas, w, h, ox, oy };
}
export function drawSprite(g, sp, x, y, rot = 0, scale = 1, alpha = 1) {
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  if (scale !== 1) g.scale(scale, scale);
  if (alpha !== 1) g.globalAlpha *= alpha;
  g.drawImage(sp.canvas, -sp.ox, -sp.oy, sp.w, sp.h);
  g.restore();
}

export function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Path of a round-topped arch opening. */
export function archPath(g, x, y, w, h) {
  const r = w / 2;
  g.beginPath();
  g.moveTo(x, y + h);
  g.lineTo(x, y + r);
  g.arc(x + r, y + r, r, Math.PI, 0);
  g.lineTo(x + w, y + h);
  g.closePath();
}

/** Points along a hanging cable between two anchors (parabolic sag). */
export function catenary(x0, y0, x1, y1, sag, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)]);
  }
  return pts;
}
export function strokePts(g, pts) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.stroke();
}

// ---------------------------------------------------------------------------
// Glow / light
// ---------------------------------------------------------------------------

const glowCache = new Map();
/** Cached radial falloff sprite (white core tinted to colour). */
function glowSprite(color, hard) {
  const key = (Array.isArray(color) ? color.map((v) => v | 0).join(',') : color) + (hard ? 'h' : 's');
  let c = glowCache.get(key);
  if (!c) {
    c = makeCanvas(128, 128);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    if (hard) {
      gr.addColorStop(0, css(lighten(color, 0.7)));
      gr.addColorStop(0.18, css(color, 0.9));
      gr.addColorStop(0.35, css(color, 0.25));
      gr.addColorStop(1, css(color, 0));
    } else {
      gr.addColorStop(0, css(color, 1));
      gr.addColorStop(0.2, css(color, 0.55));
      gr.addColorStop(0.5, css(color, 0.16));
      gr.addColorStop(1, css(color, 0));
    }
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    glowCache.set(key, c);
  }
  return c;
}

/** Soft additive glow. Sets/restores 'lighter' itself. */
export function glow(g, x, y, r, color, alpha = 1, hard = false) {
  if (r <= 0 || alpha <= 0) return;
  const op = g.globalCompositeOperation, ga = g.globalAlpha;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = ga * Math.min(1, alpha);
  g.drawImage(glowSprite(color, hard), x - r, y - r, r * 2, r * 2);
  g.globalAlpha = ga;
  g.globalCompositeOperation = op;
}
/** Elliptical glow (scaled sprite). */
export function glowEllipse(g, x, y, rx, ry, color, alpha = 1) {
  if (rx <= 0 || ry <= 0 || alpha <= 0) return;
  const op = g.globalCompositeOperation, ga = g.globalAlpha;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = ga * Math.min(1, alpha);
  g.drawImage(glowSprite(color, false), x - rx, y - ry, rx * 2, ry * 2);
  g.globalAlpha = ga;
  g.globalCompositeOperation = op;
}

/** Additive light cone from (x,y) towards angle ang (radians, 0 = down). */
export function lightCone(g, x, y, ang, len, spread, color, alpha) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.globalCompositeOperation = 'lighter';
  const w = Math.tan(spread) * len;
  const gr = g.createLinearGradient(0, 0, 0, len);
  gr.addColorStop(0, css(color, alpha));
  gr.addColorStop(0.6, css(color, alpha * 0.35));
  gr.addColorStop(1, css(color, 0));
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(-w * 0.04, 0);
  g.lineTo(w * 0.04, 0);
  g.lineTo(w, len);
  g.lineTo(-w, len);
  g.closePath();
  g.fill();
  g.restore();
}

// ---------------------------------------------------------------------------
// Texture & post
// ---------------------------------------------------------------------------

let grainCanvas = null;
/** Fine film grain overlay, gives the flat vector shapes an illustrated feel. */
export function applyGrain(g, x, y, w, h, alpha = 0.05, op = 'overlay') {
  if (!grainCanvas) {
    grainCanvas = makeCanvas(192, 192);
    const gg = grainCanvas.getContext('2d');
    const img = gg.createImageData(192, 192);
    const r = makeRng(1234);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = (r() * 255) | 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    gg.putImageData(img, 0, 0);
  }
  g.save();
  g.globalAlpha = alpha;
  g.globalCompositeOperation = op;
  g.fillStyle = g.createPattern(grainCanvas, 'repeat');
  g.fillRect(x, y, w, h);
  g.restore();
}

/** Multiply-tint a whole layer (used for night / boss variants). */
export function tintLayer(g, w, h, color, alpha = 1, op = 'multiply') {
  g.save();
  g.globalCompositeOperation = op;
  g.globalAlpha = alpha;
  g.fillStyle = css(color);
  g.fillRect(0, 0, w, h);
  g.restore();
}

// ---------------------------------------------------------------------------
// Nature
// ---------------------------------------------------------------------------

/**
 * Puffy cumulus cloud with lit top and shaded flat base, drawn centred at
 * (x, y) where y is the cloud base. Returns nothing; draw into a sprite.
 */
export function drawCloud(g, x, y, w, h, rng, col) {
  const n = Math.max(4, Math.round(w / (h * 0.55)));
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const bell = Math.sin(t * Math.PI);
    const r = h * (0.28 + 0.42 * bell) * rng.range(0.8, 1.15);
    puffs.push([x - w / 2 + w * t + rng.range(-0.3, 0.3) * (w / n), y - r * rng.range(0.55, 0.9), r]);
  }
  // second row of smaller puffs on top
  for (let i = 0; i < n - 2; i++) {
    const t = (i + 1) / n;
    const r = h * (0.2 + 0.3 * Math.sin(t * Math.PI)) * rng.range(0.8, 1.2);
    puffs.push([x - w / 2 + w * t, y - h * 0.55 - r * 0.4, r]);
  }
  const top = y - h * 1.1;
  g.save();
  g.beginPath();
  g.rect(x - w, top - h, w * 2, y - top + h);
  g.clip();
  // union shape with vertical gradient
  g.beginPath();
  for (const p of puffs) {
    g.moveTo(p[0] + p[2], p[1]);
    g.arc(p[0], p[1], p[2], 0, Math.PI * 2);
  }
  g.fillStyle = linear(g, 0, top, 0, y, [[0, col.light], [0.55, col.mid], [1, col.shade]]);
  g.globalAlpha = col.alpha ?? 1;
  g.fill();
  // rim highlights from the sun side
  g.globalCompositeOperation = 'source-atop';
  const lx = col.lightDir ?? -1;
  for (const p of puffs) {
    const hx = p[0] + lx * p[2] * 0.35, hy = p[1] - p[2] * 0.4, hr = p[2] * 0.9;
    g.fillStyle = radial(g, hx, hy, 0, hr, [[0, col.highlight ?? col.light, 0.85], [1, col.highlight ?? col.light, 0]]);
    g.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
  }
  g.restore();
}

/**
 * One pinnate palm frond from (x, y) heading at angle a (0 = right, -PI/2 =
 * up), arching then drooping under gravity. Leaflets are thin strokes.
 */
export function drawFrond(g, x, y, a, len, base, tip, stem, opts = {}) {
  const droop = opts.droop ?? 1;
  const wid = opts.width ?? 0.32;
  const lw = opts.lw ?? Math.max(0.6, len * 0.014);
  const ca = Math.cos(a), sa = Math.sin(a);
  const ex = x + ca * len, ey = y + sa * len * 0.55 + len * 0.45 * droop;
  const cx = x + ca * len * 0.55, cy = y + sa * len * 0.6 - len * 0.12 * droop;
  const n = Math.max(10, Math.min(60, Math.round(len / 4)));
  g.lineCap = 'round';
  for (let k = 1; k < n; k++) {
    const t = k / n, it = 1 - t;
    const px = it * it * x + 2 * it * t * cx + t * t * ex;
    const py = it * it * y + 2 * it * t * cy + t * t * ey;
    const tx = 2 * it * (cx - x) + 2 * t * (ex - cx), ty = 2 * it * (cy - y) + 2 * t * (ey - cy);
    const tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl, ny = tx / tl;
    const ll = len * wid * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (0.6 + 0.4 * (1 - t));
    g.strokeStyle = css(mix(base, tip, t));
    g.lineWidth = lw * (1.3 - t * 0.7);
    for (const sd of [-1, 1]) {
      const hang = ll * 0.55;
      g.beginPath();
      g.moveTo(px, py);
      g.quadraticCurveTo(px + nx * sd * ll * 0.6 + (tx / tl) * ll * 0.3, py + ny * sd * ll * 0.6 + hang * 0.3,
        px + nx * sd * ll + (tx / tl) * ll * 0.35, py + ny * sd * ll * 0.4 + hang);
      g.stroke();
    }
  }
  g.strokeStyle = css(stem);
  g.lineWidth = lw * 1.4;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(cx, cy, ex, ey);
  g.stroke();
}

/**
 * Palm crown (coconut / royal palm) drawn around the origin. Fronds on the
 * right (away from the sun) and at the back are darker.
 */
export function drawPalmCrown(g, rng, size, col, opts = {}) {
  const fronds = opts.fronds ?? 14;
  const list = [];
  for (let i = 0; i < fronds; i++) {
    const a = -Math.PI / 2 + (i / fronds - 0.5) * Math.PI * 2 * 0.98 + rng.range(-0.15, 0.15);
    const up = Math.max(0, -Math.sin(a)); // upward fronds are younger: shorter, stiffer
    list.push({
      a, back: rng() < 0.4,
      len: size * rng.range(0.8, 1.05) * (1 - up * 0.35),
      droop: (opts.droop ?? 1) * rng.range(0.7, 1.3) * (1 - up * 0.5),
    });
  }
  list.sort((p, q) => q.back - p.back);
  for (const f of list) {
    const ca = Math.cos(f.a);
    const shadeT = f.back ? 0.45 : 0.1 + 0.25 * Math.max(0, (ca + 0.3) * 0.7);
    drawFrond(g, 0, 0, f.a, f.len, mix(col.leaf, col.dark, shadeT), mix(col.light, col.dark, shadeT * 0.8),
      mix(col.stem ?? col.leaf, col.dark, shadeT), { droop: f.droop, lw: Math.max(0.6, size * 0.018) });
  }
}

/** Curved, tapering palm trunk from (x0,y0) base to (x1,y1) top. */
export function drawTrunk(g, x0, y0, x1, y1, w0, w1, col, opts = {}) {
  const bend = opts.bend ?? 0;
  const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2;
  const n = 24;
  const left = [], right = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, it = 1 - t;
    const x = it * it * x0 + 2 * it * t * mx + t * t * x1;
    const y = it * it * y0 + 2 * it * t * my + t * t * y1;
    const tx = 2 * it * (mx - x0) + 2 * t * (x1 - mx), ty = 2 * it * (my - y0) + 2 * t * (y1 - my);
    const tl = Math.hypot(tx, ty) || 1;
    const bulge = opts.bulge ? 1 + 0.18 * Math.sin(Math.PI * Math.min(1, t * 1.6)) : 1;
    const w = (w0 + (w1 - w0) * t) * bulge / 2;
    left.push([x - (ty / tl) * w, y + (tx / tl) * w]);
    right.push([x + (ty / tl) * w, y - (tx / tl) * w]);
  }
  g.beginPath();
  g.moveTo(left[0][0], left[0][1]);
  for (const p of left) g.lineTo(p[0], p[1]);
  for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
  g.closePath();
  const wmax = Math.max(w0, w1);
  g.fillStyle = linear(g, x0 - wmax / 2, 0, x0 + wmax / 2, 0, [[0, col.light], [0.45, col.mid], [1, col.dark]]);
  g.fill();
  // rings / leaf scars
  if (opts.rings) {
    g.strokeStyle = css(col.dark, 0.45);
    g.lineWidth = Math.max(0.5, w0 * 0.05);
    const step = opts.rings;
    for (let i = 1; i < n; i += 1) {
      for (let k = 0; k < step; k++) {
        const a = left[i], b = right[i];
        const t = k / step;
        const ax = a[0] + (left[i + 1][0] - a[0]) * t, ay = a[1] + (left[i + 1][1] - a[1]) * t;
        const bx = b[0] + (right[i + 1][0] - b[0]) * t, by = b[1] + (right[i + 1][1] - b[1]) * t;
        g.beginPath();
        g.moveTo(ax, ay);
        g.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + w0 * 0.08, bx, by);
        g.stroke();
      }
    }
  }
  return { left, right };
}

/**
 * Leafy bush / tree canopy as a cloud of shaded leaves inside an ellipse.
 * Lit from the upper-left. flowers: optional {colors:[...], density}
 */
export function drawFoliage(g, x, y, rx, ry, rng, col, opts = {}) {
  const leaf = opts.leaf ?? Math.max(2, Math.min(rx, ry) * 0.12);
  const count = Math.min(opts.max ?? 1600, Math.round((rx * ry * 3.2) / (leaf * leaf)));
  // dark base mass
  g.fillStyle = css(col.dark);
  g.beginPath();
  g.ellipse(x, y, rx * 0.92, ry * 0.9, 0, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2, d = Math.sqrt(rng());
    const px = x + Math.cos(a) * rx * d, py = y + Math.sin(a) * ry * d;
    // light factor: up-left brighter
    const lf = Math.max(0, Math.min(1, 0.55 - ((px - x) / rx) * 0.25 - ((py - y) / ry) * 0.45 + rng.range(-0.2, 0.2)));
    const c = lf < 0.5 ? mix(col.dark, col.mid, lf * 2) : mix(col.mid, col.light, (lf - 0.5) * 2);
    g.fillStyle = css(c);
    g.beginPath();
    g.ellipse(px, py, leaf * rng.range(0.6, 1.1), leaf * rng.range(0.3, 0.5), rng() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  if (opts.flowers) {
    const fl = opts.flowers;
    const n = Math.round(count * (fl.density ?? 0.15));
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 0.95;
      const px = x + Math.cos(a) * rx * d, py = y + Math.sin(a) * ry * d;
      drawFlower(g, px, py, leaf * rng.range(0.5, 0.9) * (fl.size ?? 1), rng.pick(fl.colors), rng);
    }
  }
}

/** Five-petal blossom (hibiscus-ish when large). */
export function drawFlower(g, x, y, r, color, rng) {
  const rot = rng() * Math.PI;
  g.fillStyle = css(color);
  for (let k = 0; k < 5; k++) {
    const a = rot + (k / 5) * Math.PI * 2;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, r * 0.38, a, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = css(lighten(color, 0.5));
  g.beginPath();
  g.arc(x - r * 0.1, y - r * 0.1, r * 0.22, 0, Math.PI * 2);
  g.fill();
}

/**
 * Bougainvillea: a dense clump at (x, y) spanning w, with trailing strands of
 * bract clusters and leaves hanging up to len below.
 */
export function drawBougainvillea(g, x, y, w, len, rng, col) {
  const unit = Math.max(1.5, len / 26);
  const cluster = (px, py, rr) => {
    // a cluster = a few overlapping papery bracts, shaded
    const n = 3 + ((rng() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const ox = rng.range(-rr, rr), oy = rng.range(-rr, rr) * 0.8;
      const c = mix(col.flower, rng() < 0.5 ? col.flowerLight : col.flowerDark, rng() * 0.8);
      g.fillStyle = css(c);
      g.beginPath();
      g.ellipse(px + ox, py + oy, rr * 0.75, rr * 0.55, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
  };
  const leaf = (px, py, rr) => {
    g.fillStyle = css(mix(col.leaf, col.leafDark, rng()));
    g.beginPath();
    g.ellipse(px, py, rr, rr * 0.5, rng() * Math.PI, 0, Math.PI * 2);
    g.fill();
  };
  // woody stems
  const strands = Math.max(3, Math.round(w / (unit * 4)));
  const tips = [];
  g.strokeStyle = css(col.stem ?? '#5a3a2a');
  g.lineWidth = Math.max(0.6, unit * 0.25);
  for (let i = 0; i < strands; i++) {
    const sx = x + rng.range(0, w);
    const l = len * Math.pow(rng(), 0.7);
    const sway = rng.range(-0.25, 0.25) * l;
    tips.push([sx, l, sway]);
    g.beginPath();
    g.moveTo(sx, y);
    g.quadraticCurveTo(sx + sway * 0.2, y + l * 0.5, sx + sway, y + l);
    g.stroke();
  }
  // main clump along the top
  for (let i = 0; i < Math.round(w / unit) * 2; i++) {
    const px = x + rng.range(0, w), py = y + rng.range(-unit * 2, unit * 3);
    if (rng() < 0.45) leaf(px, py, unit * 1.2); else cluster(px, py, unit * 1.1);
  }
  // strands: clusters thinning towards the tip
  for (const [sx, l, sway] of tips) {
    const steps = Math.max(4, Math.round(l / (unit * 1.6)));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      if (rng() < t * 0.45) continue;
      const px = sx + sway * t * t + rng.range(-unit, unit), py = y + l * t;
      const rr = unit * (1.2 - t * 0.5);
      if (rng() < 0.35) leaf(px + rng.range(-rr, rr), py, rr * 1.1);
      cluster(px, py, rr);
    }
  }
}

/** Mountain ridge silhouette filled down to `bottom`. */
export function ridge(g, x0, x1, baseY, amp, rng, fill, bottom, rough = 1) {
  const pts = [];
  const step = Math.max(4, (x1 - x0) / 140);
  // sum of a few octaves of smooth noise
  const oct = [rng.range(0, 99), rng.range(0, 99), rng.range(0, 99)];
  for (let x = x0; x <= x1 + step; x += step) {
    const u = x / Math.max(1, amp * 6);
    const n = Math.sin(u + oct[0]) * 0.55 + Math.sin(u * 2.3 + oct[1]) * 0.28 * rough + Math.sin(u * 5.7 + oct[2]) * 0.12 * rough;
    pts.push([x, baseY - amp * (0.55 + 0.45 * n)]);
  }
  g.beginPath();
  g.moveTo(x0, bottom);
  for (const p of pts) g.lineTo(p[0], p[1]);
  g.lineTo(x1 + step, bottom);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  return pts;
}

// ---------------------------------------------------------------------------
// Figures (silhouettes / stylised small characters)
// ---------------------------------------------------------------------------

/**
 * A small stylised person standing on (x, footY) of height h.
 * phase: walk cycle phase (radians), walk: 0 = standing, 1 = walking.
 * look: {body, legs, skin, hair, dress?, hat?, dir}
 */
export function drawPerson(g, x, footY, h, phase, walk, look) {
  const dir = look.dir ?? 1;
  const u = h / 10;
  const bob = walk ? Math.abs(Math.sin(phase)) * u * 0.12 : 0;
  const hipY = footY - u * 4.6 - bob;
  const shY = footY - u * 7.9 - bob;
  const sw = Math.sin(phase) * walk;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // legs
  g.strokeStyle = css(look.legs);
  g.lineWidth = u * 0.85;
  for (const s of [1, -1]) {
    const a = sw * 0.45 * s;
    const kx = x + Math.sin(a) * u * 2.3, ky = hipY + Math.cos(a) * u * 2.3;
    const back = Math.max(0, -s * Math.sin(phase)) * walk;
    const fx = kx + Math.sin(a - back * 0.8) * u * 2.3 * dir, fy = Math.min(footY, ky + Math.cos(a - back * 0.8) * u * 2.3);
    g.beginPath();
    g.moveTo(x, hipY);
    g.lineTo(kx, ky);
    g.lineTo(fx, fy);
    g.stroke();
  }
  // back arm
  g.strokeStyle = css(darken(look.body, 0.25));
  g.lineWidth = u * 0.7;
  g.beginPath();
  g.moveTo(x, shY + u * 0.3);
  g.lineTo(x - sw * u * 1.4, shY + u * 3.2);
  g.stroke();
  // torso / dress
  g.fillStyle = css(look.body);
  g.beginPath();
  if (look.dress) {
    g.moveTo(x - u * 0.9, shY);
    g.lineTo(x + u * 0.9, shY);
    g.lineTo(x + u * 1.9 + sw * u * 0.3, hipY + u * 1.9);
    g.lineTo(x - u * 1.9 + sw * u * 0.3, hipY + u * 1.9);
  } else {
    g.moveTo(x - u * 1.05, shY);
    g.lineTo(x + u * 1.05, shY);
    g.lineTo(x + u * 0.85, hipY + u * 0.2);
    g.lineTo(x - u * 0.85, hipY + u * 0.2);
  }
  g.closePath();
  g.fill();
  // front arm
  g.strokeStyle = css(look.body);
  g.beginPath();
  g.moveTo(x, shY + u * 0.3);
  g.lineTo(x + sw * u * 1.4, shY + u * 3.2);
  g.stroke();
  // head
  g.fillStyle = css(look.skin);
  g.beginPath();
  g.arc(x + dir * u * 0.1, shY - u * 1.05, u * 0.85, 0, Math.PI * 2);
  g.fill();
  if (look.hair) {
    g.fillStyle = css(look.hair);
    g.beginPath();
    g.arc(x - dir * u * 0.05, shY - u * 1.25, u * 0.82, Math.PI * 0.95, Math.PI * 2.05);
    g.fill();
    if (look.long) g.fillRect(x - dir * u * 0.8, shY - u * 1.3, u * 0.75, u * 1.7);
  }
  if (look.hat) {
    g.fillStyle = css(look.hat);
    g.beginPath();
    g.ellipse(x, shY - u * 1.55, u * 1.5, u * 0.3, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(x - u * 0.75, shY - u * 2.35, u * 1.5, u * 0.85);
  }
}

/** Trotting dog of body length L, standing on footY, facing dir. */
export function drawDog(g, x, footY, L, phase, color, dir = 1) {
  const u = L / 10;
  const bodyY = footY - u * 4.2;
  g.save();
  g.translate(x, 0);
  g.scale(dir, 1);
  g.strokeStyle = css(color);
  g.fillStyle = css(color);
  g.lineCap = 'round';
  g.lineWidth = u * 1.1;
  for (const [lx, ph] of [[-3.3, 0], [-2.6, Math.PI], [3, Math.PI], [3.7, 0]]) {
    const a = Math.sin(phase + ph) * 0.5;
    g.beginPath();
    g.moveTo(lx * u, bodyY + u);
    g.lineTo(lx * u + Math.sin(a) * u * 3.4, footY);
    g.stroke();
  }
  g.beginPath();
  g.ellipse(0, bodyY, u * 4.8, u * 1.7, 0, 0, Math.PI * 2);
  g.fill();
  // head + snout + ear
  const hb = Math.sin(phase * 2) * u * 0.2;
  g.beginPath();
  g.ellipse(u * 5.2, bodyY - u * 2.1 + hb, u * 1.6, u * 1.4, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(u * 6.6, bodyY - u * 1.6 + hb, u * 1.2, u * 0.7, 0.2, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(u * 4.5, bodyY - u * 3 + hb);
  g.lineTo(u * 4.2, bodyY - u * 1.4 + hb);
  g.lineTo(u * 5.1, bodyY - u * 2.4 + hb);
  g.fill();
  // tail wag
  g.beginPath();
  g.moveTo(-u * 4.5, bodyY - u * 0.5);
  g.quadraticCurveTo(-u * 6, bodyY - u * 2, -u * 6.3 + Math.sin(phase * 3) * u, bodyY - u * 3.6);
  g.stroke();
  g.restore();
}

/** Flying bird, wings flapping with phase. size = wingspan. */
export function drawBird(g, x, y, size, phase, color, dir = 1) {
  const f = Math.sin(phase);
  const w = size / 2;
  g.fillStyle = css(color);
  g.beginPath();
  g.moveTo(x - w, y - f * w * 0.55);
  g.quadraticCurveTo(x - w * 0.45, y - w * 0.25 - f * w * 0.35, x, y);
  g.quadraticCurveTo(x + w * 0.45, y - w * 0.25 - f * w * 0.35, x + w, y - f * w * 0.55);
  g.quadraticCurveTo(x + w * 0.4, y - f * w * 0.1 + w * 0.05, x + dir * w * 0.12, y + w * 0.12);
  g.lineTo(x - dir * w * 0.15, y + w * 0.1);
  g.quadraticCurveTo(x - w * 0.4, y - f * w * 0.1 + w * 0.05, x - w, y - f * w * 0.55);
  g.fill();
}

/** Simple vignette fill (cached gradient is created by caller per resize). */
export function makeVignette(g, w, h, strength, color = '#000000') {
  const r = Math.hypot(w, h) / 2;
  return radial(g, w / 2, h * 0.48, r * 0.45, r * 1.05, [[0, color, 0], [0.6, color, strength * 0.45], [1, color, strength]]);
}
