// Tile skins: every domino face is painted here, once per (skin, tile, size)
// into an offscreen canvas and then reused by the 2D board, the hand and the
// 3D textures.
//
// A tile image is drawn upright: width w, height 2w, the `top` value in the
// upper half. Callers rotate it into place.

export const SKINS = {
  ivory: {
    name: { en: 'Classic ivory', sv: 'Klassiskt elfenben' },
    body: ['#fffaf0', '#efe4cc', '#d9c9a6'], edge: '#b49c72', pip: () => '#1b1410', divider: '#8d7650',
    pin: '#c9a24a', back: ['#7a1f1f', '#4a0f12'], pipStyle: 'inset',
  },
  onyx: {
    name: { en: 'Black onyx', sv: 'Svart onyx' },
    body: ['#3a3a40', '#1d1d22', '#0c0c10'], edge: '#000', pip: () => '#f6f1e6', divider: '#8a8a92',
    pin: '#d8d8e0', back: ['#2a2a30', '#111115'], pipStyle: 'inset', grain: 'gloss',
  },
  mahogany: {
    name: { en: 'Havana mahogany', sv: 'Havanna-mahogny' },
    body: ['#a5532c', '#7a3217', '#4e1d0c'], edge: '#2b0e05', pip: () => '#f3cf6b', divider: '#e2b54c',
    pin: '#f3cf6b', back: ['#5a240f', '#2e1006'], pipStyle: 'gold', grain: 'wood',
  },
  colored: {
    name: { en: 'Coloured pips', sv: 'Färgade prickar' },
    body: ['#ffffff', '#f1f1ef', '#d9d9d4'], edge: '#a7a7a0', divider: '#7d7d78', pin: '#b0b0b0',
    pip: (v) => PIP_COLORS[v % PIP_COLORS.length], back: ['#1f5f8b', '#0e3350'], pipStyle: 'inset',
  },
  neon: {
    name: { en: 'Neon nights', sv: 'Neonnätter' },
    body: ['#1b1036', '#120a26', '#080414'], edge: '#ff3fb4', divider: '#35f0ff', pin: '#ff3fb4',
    pip: (v) => (v % 2 ? '#35f0ff' : '#ff3fb4'), back: ['#2a0f4a', '#12052a'], pipStyle: 'glow',
  },
  marble: {
    name: { en: 'Green marble', sv: 'Grön marmor' },
    body: ['#2f7f62', '#1c5a43', '#0e3326'], edge: '#0a2219', pip: () => '#f5f0e0', divider: '#cfe7da',
    pin: '#e8d48a', back: ['#174b38', '#0b261c'], pipStyle: 'inset', grain: 'marble',
  },
  havana: {
    name: { en: 'Cuban flag', sv: 'Kubansk flagga' },
    body: ['#fffdf7', '#f3efe4', '#ddd6c4'], edge: '#a59b83', divider: '#2f4fa8', pin: '#d42b2b',
    pip: (v) => (v % 3 === 0 ? '#d42b2b' : v % 3 === 1 ? '#1d3b8f' : '#141414'), back: ['#1d3b8f', '#0d1f55'], pipStyle: 'inset',
  },
  bone: {
    name: { en: 'Antique bone', sv: 'Antikt ben' },
    body: ['#f4ead2', '#e0d0a8', '#bfa877'], edge: '#7c6740', pip: () => '#2a1b10', divider: '#5e4a2b',
    pin: '#8f7344', back: ['#3c2a18', '#1e140b'], pipStyle: 'inset', grain: 'bone',
  },
};

export const SKIN_IDS = Object.keys(SKINS);

const PIP_COLORS = ['#000000', '#1aa0e0', '#24a148', '#e0302f', '#7b3fb5', '#f08a00', '#0d3d91',
  '#e04aa0', '#7a4a1a', '#c4a000', '#008b8b', '#5a5a5a', '#9a1f3a'];

// Pip centres for one half, in a unit square. 0-9 on a 3x3 grid, 10-12 on 3x4.
const G3 = [0.22, 0.5, 0.78];
const G4 = [0.16, 0.39, 0.61, 0.84];
const L = G3[0], M = G3[1], R = G3[2];
const PIPS = [
  [],
  [[M, M]],
  [[L, L], [R, R]],
  [[L, L], [M, M], [R, R]],
  [[L, L], [R, L], [L, R], [R, R]],
  [[L, L], [R, L], [M, M], [L, R], [R, R]],
  [[L, L], [L, M], [L, R], [R, L], [R, M], [R, R]],
  [[L, L], [L, M], [L, R], [M, M], [R, L], [R, M], [R, R]],
  [[L, L], [L, M], [L, R], [M, L], [M, R], [R, L], [R, M], [R, R]],
  [[L, L], [L, M], [L, R], [M, L], [M, M], [M, R], [R, L], [R, M], [R, R]],
  [...G4.map((y) => [L, y]), ...G4.map((y) => [R, y]), [M, G4[1]], [M, G4[2]]],
  [...G4.map((y) => [L, y]), ...G4.map((y) => [R, y]), [M, G4[0]], [M, 0.5], [M, G4[3]]],
  [...G4.map((y) => [L, y]), ...G4.map((y) => [M, y]), ...G4.map((y) => [R, y])],
];

export function pipPositions(v) { return PIPS[v] || []; }

const cache = new Map();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A small deterministic noise for wood / marble grain.
function hash(n) { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }

function paintGrain(ctx, w, h, kind, seed) {
  ctx.save();
  if (kind === 'wood') {
    ctx.globalAlpha = 0.18;
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = i % 3 ? '#2a0d03' : '#d98a55';
      ctx.lineWidth = 0.4 + hash(seed + i) * 1.6;
      ctx.beginPath();
      const x0 = hash(seed * 3 + i) * w;
      ctx.moveTo(x0, 0);
      for (let y = 0; y <= h; y += h / 12) ctx.lineTo(x0 + Math.sin(y / h * 6 + i) * w * 0.05, y);
      ctx.stroke();
    }
  } else if (kind === 'marble') {
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = '#d8f0e2';
    for (let i = 0; i < 7; i++) {
      ctx.lineWidth = 0.5 + hash(seed + i * 9) * 1.5;
      ctx.beginPath();
      let x = hash(seed + i) * w, y = 0;
      ctx.moveTo(x, y);
      while (y < h) { y += h / 10; x += (hash(seed + y + i) - 0.5) * w * 0.4; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  } else if (kind === 'bone') {
    ctx.globalAlpha = 0.12;
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = '#6b5530';
      ctx.fillRect(hash(seed + i) * w, hash(seed + i * 2) * h, 1 + hash(i) * 2, 0.6);
    }
  } else if (kind === 'gloss') {
    const g = ctx.createLinearGradient(0, 0, w, h * 0.6);
    g.addColorStop(0, 'rgba(255,255,255,0.16)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.02)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function paintPip(ctx, x, y, r, color, style) {
  if (style === 'glow') {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
    g.addColorStop(0, color);
    g.addColorStop(0.35, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, Math.PI * 2); ctx.fill();
    return;
  }
  // a drilled pip: dark rim, coloured fill, a small light catch at the bottom edge
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  if (style === 'gold') {
    g.addColorStop(0, '#fff3c0'); g.addColorStop(0.5, color); g.addColorStop(1, '#8a5a12');
  } else {
    g.addColorStop(0, shade(color, -0.35)); g.addColorStop(0.7, color); g.addColorStop(1, shade(color, 0.15));
  }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(0.6, r * 0.16);
  ctx.beginPath(); ctx.arc(x, y, r * 0.92, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = f < 0 ? 0 : 255;
  const k = Math.abs(f);
  r = Math.round((t - r) * k + r); g = Math.round((t - g) * k + g); b = Math.round((t - b) * k + b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

/**
 * An upright tile image (w x 2w device pixels).
 * @param {number} top     value in the upper half
 * @param {number} bottom  value in the lower half
 * @param {string} skinId
 * @param {number} w       width in device pixels
 * @param {object} [o]     {faceDown}
 */
export function tileImage(top, bottom, skinId, w, o = {}) {
  w = Math.max(8, Math.round(w));
  const key = skinId + ':' + top + ':' + bottom + ':' + w + ':' + (o.faceDown ? 1 : 0);
  let c = cache.get(key);
  if (c) return c;
  const skin = SKINS[skinId] || SKINS.ivory;
  const h = w * 2;
  c = typeof OffscreenCanvas !== 'undefined' && !o.dom ? new OffscreenCanvas(w, h) : document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const r = w * 0.14;
  const body = o.faceDown ? skin.back : skin.body;
  // body with a soft vertical light gradient
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, body[0]); g.addColorStop(0.55, body[1]); g.addColorStop(1, body[2] || body[1]);
  roundRect(ctx, 0.5, 0.5, w - 1, h - 1, r);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (skin.grain && !o.faceDown) paintGrain(ctx, w, h, skin.grain, top * 13 + bottom * 7);
  // bevel: light top-left rim, darker bottom-right rim
  ctx.lineWidth = Math.max(1, w * 0.06);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  roundRect(ctx, w * 0.03, w * 0.03, w * 0.94, h - w * 0.06, r * 0.9);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, w * 0.07, w * 0.07, w * 0.9, h - w * 0.1, r * 0.8);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = skin.edge;
  ctx.lineWidth = Math.max(1, w * 0.025);
  roundRect(ctx, 0.5, 0.5, w - 1, h - 1, r);
  ctx.stroke();

  if (o.faceDown) {
    // a monogram on the back
    ctx.fillStyle = 'rgba(255,220,150,0.35)';
    ctx.font = `700 ${Math.round(w * 0.42)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DC', w / 2, h / 2);
    ctx.strokeStyle = 'rgba(255,220,150,0.25)';
    ctx.lineWidth = Math.max(1, w * 0.03);
    roundRect(ctx, w * 0.14, w * 0.14, w * 0.72, h - w * 0.28, r * 0.6);
    ctx.stroke();
  } else {
    // divider with a centre pin
    ctx.strokeStyle = skin.divider;
    ctx.lineWidth = Math.max(1, w * 0.035);
    ctx.beginPath(); ctx.moveTo(w * 0.14, h / 2); ctx.lineTo(w * 0.86, h / 2); ctx.stroke();
    const pg = ctx.createRadialGradient(w * 0.48, h / 2 - w * 0.02, 0, w / 2, h / 2, w * 0.07);
    pg.addColorStop(0, '#fff'); pg.addColorStop(0.4, skin.pin); pg.addColorStop(1, shade(skin.pin, -0.5));
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, w * 0.06, 0, Math.PI * 2); ctx.fill();
    const half = (v, oy, flip) => {
      const pr = v > 9 ? w * 0.068 : w * 0.085;
      for (const [px, py] of PIPS[v] || []) {
        const qx = flip ? 1 - px : px, qy = flip ? 1 - py : py;
        paintPip(ctx, w * (0.08 + qx * 0.84), oy + w * (0.08 + qy * 0.84), pr, skin.pip(v), skin.pipStyle);
      }
    };
    half(top, 0, false);
    half(bottom, w, true);
  }
  if (cache.size > 900) cache.clear();
  cache.set(key, c);
  return c;
}

/** A DOM canvas of a tile (for the hand, menus and help pages). */
export function tileElement(top, bottom, skinId, cssWidth, o = {}) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const src = tileImage(top, bottom, skinId, cssWidth * dpr, o);
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.style.width = cssWidth + 'px';
  c.style.height = cssWidth * 2 + 'px';
  c.getContext('2d').drawImage(src, 0, 0);
  return c;
}
