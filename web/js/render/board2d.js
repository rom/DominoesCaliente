// The 2D board: a top-down table mat on a canvas, drawn over the animated
// scene. Tiles fly in with an arc, a spin and a little bounce; legal targets
// show as pulsing ghost tiles; the camera eases to keep the whole line in view.

import { layoutBoard, previewPlacement } from './layout.js';
import { tileImage } from './tileskins.js';
import { SURFACES } from './surfaces.js';

const ease = (t) => 1 - Math.pow(1 - t, 3);
const easeBack = (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

export function createBoard2D(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  let skin = opts.skin || 'ivory';
  let surface = opts.surface || 'felt_green';
  let board = null;
  let lay = { tiles: [], ends: [], bounds: { minX: -4, maxX: 4, minY: -3, maxY: 3 } };
  let targets = [];
  let hands = [];
  let boneyard = 0;
  let w = 1, h = 1, dpr = 1;
  const cam = { x: 0, y: 0, s: 40 };
  const camGoal = { x: 0, y: 0, s: 40 };
  const anims = new Map(); // tile id -> {t, dur, from:{x,y,rot,s}}
  let time = 0;
  let shakeT = 0, shakeS = 0;
  let mat = null; // cached mat pattern

  function aspect() { return w / Math.max(1, h); }

  function mRect() {
    // the mat leaves room for the hand (bottom) and the opponents (top)
    const padX = Math.max(10, w * 0.03);
    const tt = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--table-top'));
    const top = h * (opts.topFrac ?? (tt ? tt / 100 : 0.2));
    const bottom = h * (opts.bottomFrac ?? 0.24);
    return { x: padX, y: top, w: w - padX * 2, h: Math.max(80, h - top - bottom) };
  }

  function fit(immediate) {
    const r = mRect();
    const b = lay.bounds;
    const bw = b.maxX - b.minX, bh = b.maxY - b.minY;
    camGoal.s = Math.min(r.w / bw, r.h / bh, Math.min(r.w, r.h) / 6);
    camGoal.x = (b.minX + b.maxX) / 2;
    camGoal.y = (b.minY + b.maxY) / 2;
    if (immediate) Object.assign(cam, camGoal);
  }

  function toScreen(x, y) {
    const r = mRect();
    return { x: r.x + r.w / 2 + (x - cam.x) * cam.s, y: r.y + r.h / 2 + (y - cam.y) * cam.s };
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2);
    w = Math.max(1, rect.width); h = Math.max(1, rect.height);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    if (board) lay = layoutBoard(board, mRect().w / mRect().h);
    mat = null;
    fit(true);
  }

  function setBoard(b, o = {}) {
    board = b;
    const r = mRect();
    const before = new Map(lay.tiles.map((t) => [t.id, t]));
    lay = layoutBoard(b, r.w / r.h);
    for (const t of lay.tiles) {
      if (before.has(t.id) || t.hub) continue;
      if (o.animate === false) continue;
      // fly in from the player's seat (screen point) or from above
      const from = o.from || { x: w / 2, y: h * 1.1 };
      anims.set(t.id, { t: 0, dur: o.duration || 0.55, from });
    }
    fit(!before.size);
  }

  function drawMat() {
    const r = mRect();
    const sf = SURFACES[surface] || SURFACES.felt_green;
    if (!mat) {
      mat = sf.pattern(ctx, 256);
    }
    ctx.save();
    // soft shadow under the mat
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 30 * dpr;
    ctx.shadowOffsetY = 10 * dpr;
    const rr = Math.min(28, r.w * 0.04);
    roundRectPath(ctx, r.x, r.y, r.w, r.h, rr);
    ctx.fillStyle = sf.rim;
    ctx.fill();
    ctx.restore();
    ctx.save();
    const inset = Math.max(5, Math.min(r.w, r.h) * 0.022);
    roundRectPath(ctx, r.x + inset, r.y + inset, r.w - inset * 2, r.h - inset * 2, rr * 0.7);
    ctx.clip();
    ctx.fillStyle = mat;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    // a warm lamp pool in the middle, darker corners
    const g = ctx.createRadialGradient(r.x + r.w / 2, r.y + r.h * 0.45, 0, r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.75);
    g.addColorStop(0, 'rgba(255,220,160,0.16)');
    g.addColorStop(0.6, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.restore();
    // brass corner studs
    ctx.fillStyle = sf.stud;
    for (const [sx, sy] of [[r.x + inset * 0.5, r.y + inset * 0.5], [r.x + r.w - inset * 0.5, r.y + inset * 0.5], [r.x + inset * 0.5, r.y + r.h - inset * 0.5], [r.x + r.w - inset * 0.5, r.y + r.h - inset * 0.5]]) {
      ctx.beginPath(); ctx.arc(sx, sy, inset * 0.32, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawTile(t, x, y, rot, scale, alpha, glow) {
    const s = cam.s * scale;
    const img = tileImage(t.top, t.bottom, skin, s * dpr);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = s * 0.25;
    ctx.shadowOffsetX = s * 0.08;
    ctx.shadowOffsetY = s * 0.12;
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = s * 0.6; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; }
    ctx.drawImage(img, -s / 2, -s, s, s * 2);
    ctx.restore();
  }

  // Convert a layout tile into the upright image's values and a rotation.
  function orient(t) {
    // upright image: top half shows `top`. A non-double runs along d with the
    // inner value at -d; a double lies across d.
    let rot;
    if (t.double) rot = Math.atan2(t.dy, t.dx);
    else rot = Math.atan2(t.dy, t.dx) - Math.PI / 2; // image "up" (-y) points to -d
    return { top: t.inner, bottom: t.outer, rot };
  }

  function drawPiles() {
    // opponents' hands as small face-down rows along the top edge; boneyard at the side
    const r = mRect();
    const s = Math.max(9, Math.min(22, cam.s * 0.55));
    hands.forEach((hd, i) => {
      const n = hd.count;
      const span = n * s * 0.62;
      const cx = hd.x != null ? hd.x * w : r.x + r.w * ((i + 1) / (hands.length + 1));
      const cy = r.y + s * 1.25;
      for (let k = 0; k < n; k++) {
        const img = tileImage(0, 0, skin, s * dpr, { faceDown: true });
        ctx.save();
        ctx.translate(cx - span / 2 + k * s * 0.62 + s * 0.3, cy);
        ctx.rotate((k - n / 2) * 0.03);
        ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 4 * dpr; ctx.shadowOffsetY = 2;
        ctx.drawImage(img, -s * 0.3, -s * 0.6, s * 0.6, s * 1.2);
        ctx.restore();
      }
    });
    if (boneyard > 0) {
      const bx = r.x + r.w - s * 2.2, by = r.y + r.h - s * 2.6;
      for (let k = 0; k < Math.min(boneyard, 14); k++) {
        const img = tileImage(0, 0, skin, s * dpr, { faceDown: true });
        ctx.save();
        ctx.translate(bx + (k % 4) * s * 0.35 - s * 0.5, by - Math.floor(k / 4) * s * 0.18 + (k % 2) * 2);
        ctx.rotate(Math.PI / 2 + ((k * 37) % 9 - 4) * 0.04);
        ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 4 * dpr; ctx.shadowOffsetY = 2;
        ctx.drawImage(img, -s * 0.3, -s * 0.6, s * 0.6, s * 1.2);
        ctx.restore();
      }
      ctx.font = `700 ${Math.round(s * 0.7)}px system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255,240,210,0.9)';
      ctx.textAlign = 'center';
      ctx.fillText(String(boneyard), bx, by + s * 1.3);
    }
  }

  function frame(dt) {
    time += dt;
    // ease the camera
    const k = 1 - Math.pow(0.002, dt);
    cam.x += (camGoal.x - cam.x) * k; cam.y += (camGoal.y - cam.y) * k; cam.s += (camGoal.s - cam.s) * k;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (shakeT > 0) {
      shakeT -= dt;
      const a = shakeS * Math.max(0, shakeT) * 30;
      ctx.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a);
    }
    drawMat();
    drawPiles();
    // connectors from the Mexican Train hub
    if (board && board.kind === 'trains') drawTrainGuides();
    for (const t of lay.tiles) {
      const o = orient(t);
      const p = toScreen(t.x, t.y);
      const an = anims.get(t.id);
      if (an) {
        an.t += dt / an.dur;
        if (an.t >= 1) { anims.delete(t.id); opts.onLand && opts.onLand(t, p); }
        const q = Math.min(1, an.t);
        const e = ease(q);
        const x = an.from.x + (p.x - an.from.x) * e;
        const y = an.from.y + (p.y - an.from.y) * e - Math.sin(q * Math.PI) * cam.s * 2.2;
        const sc = 1 + Math.sin(q * Math.PI) * 0.45 + (easeBack(q) - q) * 0.3;
        drawTile(o, x, y, o.rot + (1 - e) * Math.PI * 1.2, sc, 1, null);
      } else {
        drawTile(o, p.x, p.y, o.rot, 1, 1, t.glow ? 'rgba(255,200,80,0.9)' : null);
      }
    }
    // legal targets: ghost tiles breathing in the accent colour
    const pulse = 0.45 + Math.sin(time * 5) * 0.2;
    for (const tg of targets) {
      const o = orient(tg.place);
      const p = toScreen(tg.place.x, tg.place.y);
      drawTile(o, p.x, p.y, o.rot, 1, pulse, opts.accent || '#ffb347');
      tg.screen = p;
    }
  }

  function drawTrainGuides() {
    const hub = lay.tiles.find((t) => t.hub);
    if (!hub) return;
    const hp = toScreen(hub.x + 0.5, hub.y);
    ctx.save();
    ctx.lineWidth = Math.max(2, cam.s * 0.08);
    lay.ends.forEach((e) => {
      const p0 = toScreen(0.6, e.y);
      ctx.strokeStyle = e.owner === -1 ? 'rgba(255,190,80,0.55)' : 'rgba(255,255,255,0.25)';
      ctx.setLineDash([cam.s * 0.2, cam.s * 0.15]);
      ctx.beginPath(); ctx.moveTo(hp.x, hp.y); ctx.lineTo(p0.x, p0.y); ctx.stroke();
      // the train marker: a little locomotive badge, lit when the train is open
      const m = toScreen(e.x + 1.2, e.y);
      ctx.setLineDash([]);
      ctx.fillStyle = e.open ? (opts.accent || '#ffb347') : 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.arc(m.x, m.y, cam.s * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.open ? '#2a1203' : 'rgba(255,255,255,0.5)';
      ctx.font = `${Math.round(cam.s * 0.38)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(e.owner === -1 ? '★' : String(e.owner + 1), m.x, m.y + 1);
    });
    ctx.restore();
  }

  return {
    kind: '2d',
    resize,
    setBoard,
    frame,
    setSkin(id) { skin = id; },
    setSurface(id) { surface = id; mat = null; },
    setAccent(c) { opts.accent = c; },
    setTargets(list, tileObj) {
      targets = (list || []).map((end) => ({ end, place: previewPlacement(board, end, tileObj, mRect().w / mRect().h) })).filter((x) => x.place);
    },
    setHands(list) { hands = list; },
    setBoneyard(n) { boneyard = n; },
    hitTest(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left, y = clientY - rect.top;
      let best = null, bd = Infinity;
      for (const tg of targets) {
        if (!tg.screen) continue;
        const d = Math.hypot(tg.screen.x - x, tg.screen.y - y);
        if (d < bd && d < cam.s * 1.6) { bd = d; best = tg.end; }
      }
      return best;
    },
    screenOf(x, y) { const p = toScreen(x, y); const rect = canvas.getBoundingClientRect(); return { x: p.x + rect.left, y: p.y + rect.top }; },
    tileScreen(id) {
      const t = lay.tiles.find((q) => q.id === id);
      return t ? this.screenOf(t.x, t.y) : null;
    },
    targetScreen(end) {
      const tg = targets.find((q) => q.end === end);
      return tg && tg.screen ? this.screenOf(tg.place.x, tg.place.y) : null;
    },
    shake(s = 1) { shakeT = 0.35; shakeS = s; },
    busy() { return anims.size > 0; },
    destroy() { ctx.clearRect(0, 0, canvas.width, canvas.height); },
  };
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
