// Cosy pub / tavern on a rainy night.
// back = rainy street outside; mid = falling rain; front = panelled room,
// bar with brass taps and glowing bottles, fireplace, dartboard, window
// frames, plank floor, foreground tables; top = fire, embers, candles,
// lamp glow, drops running down the window glass.

import { css, mix, lighten, linear, radial, glow, glowEllipse, roundRect } from './kit.js';

const WOOD = '#4a2814';
const WOOD_D = '#24120a';
const BRASS = ['#6a4a14', '#f8e08a', '#c8962a', '#7a5418'];

export default {
  id: 'pub',
  name: { en: 'Old Pub', sv: 'Gammal pub' },
  mood: 'night',
  vignette: 0.75,

  setup(env) {
    const { W, H, s, rng, cx } = env;
    const portrait = H > W;
    const st = { portrait };
    st.vy = H * 0.45;
    st.ceil = H * (portrait ? 0.1 : 0.09);
    st.floorY = H * (portrait ? 0.62 : 0.68);
    st.barHalf = Math.min(440 * s, W * 0.32);
    st.barTop = st.floorY - 128 * s;
    st.fire = { x: cx - Math.min(720 * s, W * 0.42), w: 300 * s };
    st.fire.y = st.floorY + 10 * s; // hearth level
    st.win = { cx: cx + Math.min(770 * s, W * 0.42), w: 230 * s, y: H * 0.2 };
    st.win.h = st.floorY - 150 * s - st.win.y;
    st.win.x = st.win.cx - st.win.w / 2;
    st.dart = { x: cx + Math.min(575 * s, W * 0.36), y: H * 0.3, r: 44 * s };
    st.sconces = [];
    for (const f of [-1, 1]) st.sconces.push({ x: cx + f * (st.barHalf + 60 * s), y: H * 0.24, ph: rng() * 6 });
    st.pendants = [];
    for (const f of [-0.6, 0, 0.6]) st.pendants.push({ x: cx + f * st.barHalf, y: st.ceil + 120 * s, ph: rng() * 6 });
    // flame tongues + embers
    st.tongues = [];
    for (let i = 0; i < 9; i++) st.tongues.push({ off: (i / 8 - 0.5), ph: rng() * 10, sp: rng.range(5, 9), h: rng.range(0.6, 1) });
    st.embers = [];
    // candles on the foreground tables and mantel
    st.candles = [];
    for (const side of [-1, 1]) {
      const tx = cx + side * Math.min(W * 0.44, 820 * s);
      st.candles.push({ x: tx - side * 30 * s, y: H - 144 * s, r: 1.2, ph: rng() * 6 });
    }
    for (const dx of [-110, 110]) st.candles.push({ x: st.fire.x + dx * s, y: st.floorY - 316 * s, r: 0.8, ph: rng() * 6 });
    // rain outside + drops on the glass
    st.rain = [];
    for (let i = 0; i < Math.round(140 * env.pm); i++) st.rain.push({ x: rng(), y: rng(), v: rng.range(0.9, 1.4), l: rng.range(10, 22) * s });
    st.drops = [];
    for (let i = 0; i < Math.round(40 * env.pm); i++) st.drops.push(newDrop(rng, true));
    return st;
  },

  // rainy night street seen through the window
  bake(g, env, st) {
    const { W, H, s, rng } = env;
    g.fillStyle = linear(g, 0, 0, 0, H, [[0, '#0a1424'], [0.6, '#1a2a44'], [1, '#0e1828']]);
    g.fillRect(0, 0, W, H);
    const { win } = st;
    // houses across the street
    let x = win.x - 40 * s;
    const street = win.y + win.h * 0.82;
    while (x < win.x + win.w + 40 * s) {
      const w = rng.range(70, 110) * s, top = win.y + win.h * rng.range(0.05, 0.3);
      g.fillStyle = css(rng.pick(['#1a2234', '#22283a', '#1c1e2c']));
      g.fillRect(x, top, w, street - top);
      g.beginPath();
      g.moveTo(x - 4 * s, top);
      g.lineTo(x + w / 2, top - 30 * s);
      g.lineTo(x + w + 4 * s, top);
      g.fill();
      for (let k = 0; k < 4; k++) {
        if (rng() < 0.45) continue;
        const wx = x + w * (k % 2 ? 0.58 : 0.16), wy = top + 20 * s + ((k / 2) | 0) * 50 * s;
        g.fillStyle = css('#ffc46a', 0.9);
        g.fillRect(wx, wy, w * 0.26, 30 * s);
        glow(g, wx + w * 0.13, wy + 15 * s, 30 * s, '#ffa040', 0.4);
      }
      x += w;
    }
    // wet street with reflections + a lamp post
    g.fillStyle = linear(g, 0, street, 0, H, [[0, '#2a3448'], [1, '#101820']]);
    g.fillRect(0, street, W, H - street);
    const lx = win.x + win.w * 0.3;
    g.fillStyle = css('#0a0e16');
    g.fillRect(lx - 2.5 * s, street - win.h * 0.55, 5 * s, win.h * 0.55);
    g.fillRect(lx - 9 * s, street - win.h * 0.58, 18 * s, 16 * s);
    glow(g, lx, street - win.h * 0.55, 90 * s, '#ffcf80', 0.75);
    glowEllipse(g, lx, street + 30 * s, 30 * s, 80 * s, '#ffcf80', 0.35);
    // firebox interior (seen through the hole in the front layer)
    const { ox, oy, ow } = fireOpening(st, s);
    g.fillStyle = linear(g, 0, oy, 0, st.fire.y, [[0, '#050100'], [1, '#2a0e04']]);
    fireArch(g, ox - 2, oy - 2, ow + 4, st.fire.y + 2);
    g.fill();
    g.fillStyle = radial(g, st.fire.x, st.fire.y - 30 * s, 0, ow * 0.6, [[0, '#ff6a20', 0.35], [1, '#ff6a20', 0]]);
    g.fill();
    env.grade(g);
  },

  bakeFront(g, env, st) {
    const { W, H, s, rng, cx } = env;
    const { ceil, floorY } = st;
    // ----- upper wall: oxblood damask wallpaper
    g.fillStyle = linear(g, 0, ceil, 0, floorY, [[0, '#3a0e12'], [1, '#5a1a1a']]);
    g.fillRect(0, 0, W, floorY);
    g.fillStyle = css('#7a2a22', 0.35);
    for (let y = ceil + 20 * s; y < floorY - 200 * s; y += 60 * s) {
      for (let x = ((y / (60 * s)) % 2) * 40 * s; x < W; x += 80 * s) {
        g.beginPath();
        g.moveTo(x, y - 18 * s);
        g.quadraticCurveTo(x + 14 * s, y, x, y + 18 * s);
        g.quadraticCurveTo(x - 14 * s, y, x, y - 18 * s);
        g.fill();
      }
    }
    // ----- lower wall: wood panelling
    const py = floorY - 200 * s;
    g.fillStyle = linear(g, 0, py, 0, floorY, [[0, '#5a3018'], [1, '#2a140a']]);
    g.fillRect(0, py, W, floorY - py);
    for (let x = (cx % (110 * s)) - 110 * s; x < W; x += 110 * s) {
      g.strokeStyle = css('#1a0a04', 0.8);
      g.lineWidth = 3 * s;
      g.strokeRect(x + 12 * s, py + 30 * s, 86 * s, floorY - py - 50 * s);
      g.strokeStyle = css('#8a5a34', 0.35);
      g.lineWidth = 1.5 * s;
      g.strokeRect(x + 15 * s, py + 33 * s, 86 * s, floorY - py - 50 * s);
    }
    g.fillStyle = css('#2a1408');
    g.fillRect(0, py - 10 * s, W, 14 * s);
    g.fillStyle = css('#7a4a28');
    g.fillRect(0, py - 12 * s, W, 3 * s);
    // ----- ceiling with heavy beams
    g.fillStyle = linear(g, 0, 0, 0, ceil, [[0, '#120804'], [1, '#2a160a']]);
    g.fillRect(0, 0, W, ceil);
    for (let x = (cx % (180 * s)) - 180 * s; x < W; x += 180 * s) {
      g.fillStyle = css('#1a0c06');
      g.fillRect(x, 0, 36 * s, ceil + 8 * s);
    }
    g.fillStyle = linear(g, 0, ceil - 16 * s, 0, ceil + 16 * s, [[0, '#4a2a14'], [1, '#1a0c04']]);
    g.fillRect(0, ceil - 10 * s, W, 26 * s);

    // ----- window (transparent panes) with leaded glass
    drawWindow(g, env, st);
    // ----- pictures & dartboard
    drawFrames(g, env, st);
    if (st.dart.x + st.dart.r * 1.3 < st.win.x - 24 * s) drawDartboard(g, st.dart, s);
    // ----- fireplace
    drawFireplace(g, env, st);
    // ----- floor planks
    drawPlanks(g, env, st);
    // ----- the bar
    drawBar(g, env, st);
    // ----- foreground tables
    for (const side of [-1, 1]) drawTable(g, cx + side * Math.min(W * 0.44, 820 * s), H - 120 * s, side, s, rng);
    env.grade(g);
  },

  update(dt, env, st) {
    const { s, rng } = env;
    for (const r of st.rain) {
      r.y += r.v * dt * 1.6;
      r.x += dt * 0.08;
      if (r.y > 1) { r.y -= 1; r.x = rng(); }
    }
    for (const d of st.drops) {
      if (d.wait > 0) d.wait -= dt;
      else d.y += d.v * dt;
      if (d.y > 1.05) Object.assign(d, newDrop(rng, false));
    }
    // embers from the fire
    const f = st.fire;
    if (st.embers.length < 24 * env.pm + 2 && rng() < 0.3) {
      st.embers.push({ x: f.x + rng.range(-50, 50) * s, y: f.y - 40 * s, vx: rng.range(-10, 10) * s, vy: -rng.range(30, 70) * s, life: 0, max: rng.range(0.8, 1.8) });
    }
    for (let i = st.embers.length - 1; i >= 0; i--) {
      const e = st.embers[i];
      e.life += dt;
      e.x += (e.vx + Math.sin(env.t * 6 + i) * 12 * s) * dt;
      e.y += e.vy * dt;
      if (e.life > e.max) st.embers.splice(i, 1);
    }
  },

  drawMid(g, env, st) {
    const { s, t } = env;
    drawFire(g, st, s, t);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const e of st.embers) {
      g.fillStyle = css('#ffb040', 1 - e.life / e.max);
      g.fillRect(e.x, e.y, 2.2 * s, 2.2 * s);
    }
    g.restore();
    const { win } = st;
    // rain streaks behind the glass
    g.strokeStyle = css('#a8c0e8', 0.35);
    g.lineWidth = 1 * s;
    g.beginPath();
    for (const r of st.rain) {
      const x = win.x - 20 * s + ((r.x * win.w * 1.3) % (win.w + 40 * s));
      const y = win.y + r.y * win.h;
      g.moveTo(x, y);
      g.lineTo(x - r.l * 0.2, y + r.l);
    }
    g.stroke();
  },

  drawTop(g, env, st) {
    const { s, t } = env;
    // firelight spilling into the room
    const f = st.fire;
    glow(g, f.x, f.y - 60 * s, 380 * s * (0.95 + 0.05 * Math.sin(t * 7) * Math.sin(t * 2.1)), '#ff7020', 0.3);
    // drops running down the window glass
    const { win } = st;
    g.save();
    g.beginPath();
    g.rect(win.x, win.y, win.w, win.h);
    g.clip();
    for (const d of st.drops) {
      const x = win.x + d.x * win.w, y = win.y + d.y * win.h;
      const r = d.r * s;
      if (d.wait <= 0) {
        g.strokeStyle = css('#c8d8f0', 0.18);
        g.lineWidth = r * 0.8;
        g.beginPath();
        g.moveTo(x, y - d.trail * s);
        g.lineTo(x, y);
        g.stroke();
      }
      g.fillStyle = css('#0a1424', 0.5);
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = css('#d8e8ff', 0.7);
      g.beginPath();
      g.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // wall sconces and pendant lamps
    for (const l of st.sconces) {
      const fl = 0.9 + 0.1 * Math.sin(t * 5 + l.ph) * Math.sin(t * 1.7 + l.ph);
      glow(g, l.x, l.y, 220 * s * fl, '#ff9a40', 0.5);
      glow(g, l.x, l.y + 4 * s, 26 * s, '#fff0c0', 0.9, true);
    }
    for (const l of st.pendants) {
      const fl = 0.93 + 0.07 * Math.sin(t * 3 + l.ph);
      glow(g, l.x, l.y + 30 * s, 260 * s * fl, '#ffa850', 0.38);
      g.strokeStyle = css('#0a0402');
      g.lineWidth = 1.5 * s;
      g.beginPath();
      g.moveTo(l.x, st.ceil + 10 * s);
      g.lineTo(l.x, l.y - 20 * s);
      g.stroke();
      // glass globe shade
      g.fillStyle = radial(g, l.x, l.y, 0, 30 * s, [[0, '#fff4d0'], [0.5, '#ffc870'], [1, '#a8601a']]);
      g.beginPath();
      g.arc(l.x, l.y, 24 * s, Math.PI, 0);
      g.quadraticCurveTo(l.x + 24 * s, l.y + 26 * s, l.x, l.y + 28 * s);
      g.quadraticCurveTo(l.x - 24 * s, l.y + 26 * s, l.x - 24 * s, l.y);
      g.fill();
      g.fillStyle = css(BRASS[2]);
      g.fillRect(l.x - 7 * s, l.y - 26 * s, 14 * s, 6 * s);
      glow(g, l.x, l.y + 10 * s, 50 * s * fl, '#fff0c0', 0.8);
    }
    // candles
    for (const c of st.candles) drawCandleFlame(g, c, s, t);
  },
};

function newDrop(rng, anywhere) {
  return { x: rng(), y: anywhere ? rng() : -0.05, v: rng.range(0.04, 0.18), r: rng.range(1.4, 3.2), wait: rng.range(0, 6), trail: rng.range(10, 40) };
}

function drawWindow(g, env, st) {
  const { s } = env;
  const { win } = st;
  const f = 18 * s;
  g.fillStyle = linear(g, win.x - f, 0, win.x + win.w + f, 0, [[0, '#2a160a'], [0.5, '#5a3418'], [1, '#2a160a']]);
  g.fillRect(win.x - f, win.y - f, win.w + 2 * f, win.h + 2 * f);
  g.clearRect(win.x, win.y, win.w, win.h);
  // condensation tint
  g.fillStyle = css('#8aa0c0', 0.08);
  g.fillRect(win.x, win.y, win.w, win.h);
  // leaded diamond panes
  g.save();
  g.beginPath();
  g.rect(win.x, win.y, win.w, win.h);
  g.clip();
  g.strokeStyle = css('#1a1a1a', 0.8);
  g.lineWidth = 1.5 * s;
  const d = 40 * s;
  for (let k = -20; k < 30; k++) {
    g.beginPath();
    g.moveTo(win.x + k * d, win.y);
    g.lineTo(win.x + k * d + win.h, win.y + win.h);
    g.moveTo(win.x + k * d, win.y);
    g.lineTo(win.x + k * d - win.h, win.y + win.h);
    g.stroke();
  }
  g.restore();
  g.fillStyle = css(WOOD);
  g.fillRect(win.cx - 5 * s, win.y, 10 * s, win.h);
  g.fillRect(win.x, win.y + win.h * 0.45, win.w, 10 * s);
  // sill
  g.fillStyle = css('#6a3e1e');
  g.fillRect(win.x - f * 1.6, win.y + win.h + f - 4 * s, win.w + f * 3.2, 14 * s);
}

function drawFrames(g, env, st) {
  const { s, cx, W } = env;
  const spots = [[cx - st.barHalf - 170 * s, st.ceil + 80 * s, 120 * s, 90 * s], [cx - st.barHalf - 40 * s, st.ceil + 70 * s, 70 * s, 100 * s]];
  if (cx + st.barHalf + 220 * s < st.win.x) spots.push([cx + st.barHalf + 120 * s, st.ceil + 70 * s, 90 * s, 70 * s]);
  for (const [x, y, w, h] of spots) {
    if (x < 0 || x + w > W) continue;
    g.fillStyle = css('#000000', 0.35);
    g.fillRect(x + 6 * s, y + 8 * s, w, h);
    g.fillStyle = linear(g, x, y, x + w, y + h, [[0, '#d8a840'], [0.5, '#7a5418'], [1, '#c8902a']]);
    g.fillRect(x, y, w, h);
    const m = 8 * s;
    // old painting: ship / landscape
    g.fillStyle = linear(g, 0, y + m, 0, y + h - m, [[0, '#4a5a4a'], [0.6, '#2a3a2a'], [1, '#1a1a10']]);
    g.fillRect(x + m, y + m, w - 2 * m, h - 2 * m);
    g.fillStyle = css('#c8b88a', 0.6);
    g.beginPath();
    g.arc(x + w * 0.7, y + h * 0.35, h * 0.08, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css('#0a0a08', 0.7);
    g.beginPath();
    g.moveTo(x + m, y + h * 0.75);
    g.quadraticCurveTo(x + w * 0.4, y + h * 0.5, x + w - m, y + h * 0.7);
    g.lineTo(x + w - m, y + h - m);
    g.lineTo(x + m, y + h - m);
    g.fill();
  }
}

function drawDartboard(g, d, s) {
  const { x, y, r } = d;
  g.fillStyle = css('#000000', 0.4);
  g.beginPath();
  g.arc(x + 5 * s, y + 6 * s, r * 1.25, 0, Math.PI * 2);
  g.fill();
  // cabinet backing
  g.fillStyle = css('#2a1408');
  g.beginPath();
  g.arc(x, y, r * 1.25, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#111');
  g.beginPath();
  g.arc(x, y, r * 1.08, 0, Math.PI * 2);
  g.fill();
  const segs = 20;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2 - Math.PI / 2 - Math.PI / segs, a1 = a0 + (Math.PI * 2) / segs;
    for (const [r0, r1, colA, colB] of [[0.12, 0.95, '#1a1a1a', '#efe2c0'], [0.58, 0.64, '#c8282a', '#2a8a3a'], [0.89, 0.95, '#c8282a', '#2a8a3a']]) {
      g.fillStyle = css(i % 2 ? colA : colB);
      g.beginPath();
      g.arc(x, y, r * r1, a0, a1);
      g.arc(x, y, r * r0, a1, a0, true);
      g.closePath();
      g.fill();
    }
  }
  g.fillStyle = css('#2a8a3a');
  g.beginPath();
  g.arc(x, y, r * 0.12, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#c8282a');
  g.beginPath();
  g.arc(x, y, r * 0.05, 0, Math.PI * 2);
  g.fill();
  // darts
  for (const [dx, dy, c] of [[0.2, -0.3, '#e8c030'], [-0.35, 0.1, '#30a0e8'], [0.05, 0.45, '#e84a30']]) {
    const px = x + dx * r, py = y + dy * r;
    g.strokeStyle = css('#888');
    g.lineWidth = 1.5 * s;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + 14 * s, py + 6 * s);
    g.stroke();
    g.fillStyle = css(c);
    g.beginPath();
    g.moveTo(px + 12 * s, py + 5 * s);
    g.lineTo(px + 22 * s, py + 1 * s);
    g.lineTo(px + 20 * s, py + 11 * s);
    g.fill();
  }
}

function drawFireplace(g, env, st) {
  const { s, rng } = env;
  const f = st.fire;
  const x0 = f.x - f.w / 2, x1 = f.x + f.w / 2;
  const top = st.floorY - 250 * s;
  // stone surround
  g.fillStyle = css('#4a4038');
  g.fillRect(x0, top, f.w, f.y - top);
  for (let y = top; y < f.y; y += 22 * s) {
    let x = x0 + (((y / (22 * s)) | 0) % 2 ? -18 * s : 0);
    while (x < x1) {
      const w = rng.range(30, 50) * s;
      const sx = Math.max(x, x0), ex = Math.min(x + w, x1);
      g.fillStyle = css(mix('#7a6a5a', '#4a3a30', rng()));
      roundRect(g, sx + 1.5 * s, y + 1.5 * s, ex - sx - 3 * s, 19 * s, 4 * s);
      g.fill();
      x += w;
    }
  }
  // firebox opening: cut out of this layer; the interior and the flames
  // live behind it so the bar can occlude them on narrow screens
  const { ox, oy, ow } = fireOpening(st, s);
  g.fillStyle = radial(g, f.x, oy, 0, ow * 0.6, [[0, '#000000', 0.7], [1, '#000000', 0]]);
  g.fillRect(ox - 20 * s, oy - 60 * s, ow + 40 * s, 120 * s);
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  fireArch(g, ox, oy, ow, f.y);
  g.fill();
  g.restore();
  // logs + andirons
  for (const [dx, a] of [[-25, 0.15], [20, -0.12], [0, 0]]) {
    g.save();
    g.translate(f.x + dx * s, f.y - 18 * s - (dx === 0 ? 10 * s : 0));
    g.rotate(a);
    g.fillStyle = linear(g, 0, -9 * s, 0, 9 * s, [[0, '#6a4024'], [1, '#2a140a']]);
    roundRect(g, -55 * s, -9 * s, 110 * s, 18 * s, 9 * s);
    g.fill();
    g.fillStyle = css('#c8783a');
    g.beginPath();
    g.ellipse(55 * s, 0, 4 * s, 9 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.fillStyle = css('#ff6a1a', 0.7);
  g.fillRect(ox + 10 * s, f.y - 10 * s, ow - 20 * s, 6 * s);
  // mantel shelf with candlesticks and a clock
  g.fillStyle = linear(g, 0, top - 24 * s, 0, top, [[0, '#7a4a28'], [1, '#3a1e0c']]);
  g.fillRect(x0 - 24 * s, top - 22 * s, f.w + 48 * s, 24 * s);
  g.fillStyle = css('#000000', 0.3);
  g.fillRect(x0 - 10 * s, top + 2 * s, f.w + 20 * s, 10 * s);
  for (const dx of [-110, 110]) {
    g.fillStyle = linear(g, f.x + dx * s - 6 * s, 0, f.x + dx * s + 6 * s, 0, [[0, BRASS[1]], [1, BRASS[3]]]);
    g.fillRect(f.x + dx * s - 3 * s, top - 46 * s, 6 * s, 24 * s);
    g.fillRect(f.x + dx * s - 9 * s, top - 26 * s, 18 * s, 4 * s);
    g.fillStyle = css('#f4ecd8');
    g.fillRect(f.x + dx * s - 3.5 * s, top - 66 * s, 7 * s, 20 * s);
  }
  g.fillStyle = css('#3a1e0c');
  roundRect(g, f.x - 26 * s, top - 76 * s, 52 * s, 54 * s, 18 * s);
  g.fill();
  g.fillStyle = css('#f4ecd8');
  g.beginPath();
  g.arc(f.x, top - 52 * s, 16 * s, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = css('#222');
  g.lineWidth = 1.5 * s;
  g.beginPath();
  g.moveTo(f.x, top - 52 * s);
  g.lineTo(f.x, top - 63 * s);
  g.moveTo(f.x, top - 52 * s);
  g.lineTo(f.x + 7 * s, top - 49 * s);
  g.stroke();
  // hearth stone
  g.fillStyle = css('#5a4a40');
  g.fillRect(x0 - 30 * s, f.y, f.w + 60 * s, 16 * s);
}

function fireOpening(st, s) {
  const f = st.fire;
  const ow = f.w * 0.58, oh = 140 * s;
  return { ox: f.x - ow / 2, oy: f.y - oh, ow };
}
function fireArch(g, ox, oy, ow, bottom) {
  g.beginPath();
  g.moveTo(ox, bottom);
  g.lineTo(ox, oy + 30 * (ow / 174));
  g.quadraticCurveTo(ox + ow / 2, oy - 20 * (ow / 174), ox + ow, oy + 30 * (ow / 174));
  g.lineTo(ox + ow, bottom);
  g.closePath();
}

function drawPlanks(g, env, st) {
  const { W, H, s, rng, cx } = env;
  const y0 = st.floorY;
  const vy = st.vy;
  const k = (H - vy) / (y0 - vy);
  const pw = 40 * s;
  for (let i = -Math.ceil(W / pw) - 30; i <= Math.ceil(W / pw) + 30; i++) {
    const xa = cx + i * pw, xb = xa + pw;
    const xa2 = cx + (xa - cx) * k, xb2 = cx + (xb - cx) * k;
    if (Math.max(xa, xb, xa2, xb2) < 0 || Math.min(xa, xb, xa2, xb2) > W) continue;
    g.fillStyle = css(mix('#5a3018', '#3a1c0c', rng()));
    g.beginPath();
    g.moveTo(xa, y0);
    g.lineTo(xb, y0);
    g.lineTo(xb2, H);
    g.lineTo(xa2, H);
    g.fill();
    g.strokeStyle = css('#120602', 0.8);
    g.lineWidth = 1.2 * s;
    g.beginPath();
    g.moveTo(xa, y0);
    g.lineTo(xa2, H);
    g.stroke();
    // butt joints
    const j = rng.range(0.2, 0.9);
    const yj = y0 + (H - y0) * j * j;
    const t = (yj - y0) / (H - y0);
    g.beginPath();
    g.moveTo(xa + (xa2 - xa) * t, yj);
    g.lineTo(xb + (xb2 - xb) * t, yj);
    g.stroke();
  }
  // warm firelight pooled on the floor near the hearth, darker far corners
  g.fillStyle = radial(g, st.fire.x, y0 + 40 * s, 0, 500 * s, [[0, '#ff8030', 0.3], [1, '#ff8030', 0]]);
  g.fillRect(0, y0, W, H - y0);
  g.fillStyle = linear(g, 0, y0, 0, H, [[0, '#000000', 0.45], [0.5, '#000000', 0.1], [1, '#000000', 0.5]]);
  g.fillRect(0, y0, W, H - y0);
}

function drawBar(g, env, st) {
  const { s, rng, cx } = env;
  const bh = st.barHalf;
  const x0 = cx - bh, x1 = cx + bh;
  const backTop = st.ceil + 60 * s, backBot = st.barTop - 10 * s;
  // back bar cabinet with mirror and shelves
  g.fillStyle = linear(g, x0, 0, x1, 0, [[0, WOOD_D], [0.5, '#3a1e0c'], [1, WOOD_D]]);
  g.fillRect(x0 - 20 * s, backTop - 30 * s, bh * 2 + 40 * s, backBot - backTop + 30 * s);
  // carved crest
  g.fillStyle = css('#5a3018');
  g.beginPath();
  g.moveTo(x0 - 20 * s, backTop - 30 * s);
  g.quadraticCurveTo(cx, backTop - 80 * s, x1 + 20 * s, backTop - 30 * s);
  g.fill();
  g.fillStyle = css(BRASS[2]);
  g.font = `italic 700 ${Math.min(30 * s, bh * 0.12)}px Georgia, "Times New Roman", serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Taberna Caliente', cx, backTop - 38 * s);
  const mx0 = x0 + 10 * s, mx1 = x1 - 10 * s;
  // mirror glow (backlight)
  g.fillStyle = linear(g, 0, backTop, 0, backBot, [[0, '#5a3a20'], [0.5, '#9a6a38'], [1, '#4a2a14']]);
  g.fillRect(mx0, backTop, mx1 - mx0, backBot - backTop);
  glowEllipse(g, cx, (backTop + backBot) / 2, bh * 1.1, (backBot - backTop) * 0.7, '#ffa040', 0.45);
  // shelves of bottles, lit from behind
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    const sy = backTop + (backBot - backTop) * ((r + 1) / (rows + 0.4));
    for (let x = mx0 + 8 * s; x < mx1 - 14 * s; x += rng.range(15, 22) * s) {
      const h = rng.range(40, 60) * s, w = rng.range(10, 15) * s;
      const c = rng.pick(['#d8902a', '#3a7a2a', '#e8d4a0', '#8a2a1a', '#c86a1a', '#2a4a7a', '#e8b84a']);
      g.fillStyle = css(c, 0.9);
      roundRect(g, x, sy - h * 0.68, w, h * 0.68, 3 * s);
      g.fill();
      g.fillRect(x + w * 0.35, sy - h, w * 0.3, h * 0.34);
      g.fillStyle = css(lighten(c, 0.7), 0.7);
      g.fillRect(x + 2 * s, sy - h * 0.62, 1.8 * s, h * 0.5);
      g.fillStyle = css('#f4ecd8', 0.8);
      g.fillRect(x + 1 * s, sy - h * 0.42, w - 2 * s, h * 0.16);
    }
    g.fillStyle = linear(g, 0, sy, 0, sy + 8 * s, [[0, '#7a4a24'], [1, '#2a1408']]);
    g.fillRect(mx0, sy, mx1 - mx0, 8 * s);
  }
  // glass rack with hanging pint glasses
  const ry = backTop + 6 * s;
  g.fillStyle = css(WOOD_D);
  g.fillRect(x0 + 40 * s, ry - 6 * s, bh * 2 - 80 * s, 8 * s);
  for (let x = x0 + 60 * s; x < x1 - 50 * s; x += 24 * s) {
    g.fillStyle = css('#ffe8c0', 0.25);
    g.beginPath();
    g.moveTo(x - 7 * s, ry + 2 * s);
    g.lineTo(x + 7 * s, ry + 2 * s);
    g.lineTo(x + 9 * s, ry + 30 * s);
    g.lineTo(x - 9 * s, ry + 30 * s);
    g.fill();
    g.fillStyle = css('#ffffff', 0.5);
    g.fillRect(x - 5 * s, ry + 5 * s, 1.5 * s, 22 * s);
  }
  // counter
  const top = st.barTop, front = top + 24 * s, bottom = st.floorY + 46 * s;
  g.fillStyle = css('#000000', 0.4);
  g.fillRect(x0 - 50 * s, bottom - 4 * s, bh * 2 + 100 * s, 16 * s);
  g.fillStyle = linear(g, 0, front, 0, bottom, [[0, '#4a2412'], [1, '#1a0a04']]);
  g.fillRect(x0 - 50 * s, front, bh * 2 + 100 * s, bottom - front);
  for (let x = x0 - 40 * s; x < x1 + 40 * s - 80 * s; x += 96 * s) {
    g.strokeStyle = css('#0a0402', 0.9);
    g.lineWidth = 3 * s;
    g.strokeRect(x + 6 * s, front + 20 * s, 84 * s, bottom - front - 50 * s);
    g.strokeStyle = css('#8a5a30', 0.3);
    g.lineWidth = 1.5 * s;
    g.strokeRect(x + 9 * s, front + 23 * s, 84 * s, bottom - front - 50 * s);
  }
  // brass foot rail
  g.fillStyle = linear(g, 0, bottom - 30 * s, 0, bottom - 20 * s, BRASS.map((c, i) => [i / 3, c]));
  g.fillRect(x0 - 50 * s, bottom - 30 * s, bh * 2 + 100 * s, 8 * s);
  // bar top (polished)
  g.fillStyle = linear(g, 0, top, 0, front, [[0, '#7a4424'], [0.5, '#5a2e14'], [1, '#2a1408']]);
  g.fillRect(x0 - 60 * s, top, bh * 2 + 120 * s, front - top);
  g.fillStyle = css('#ffd090', 0.18);
  g.fillRect(x0 - 60 * s, top + 2 * s, bh * 2 + 120 * s, 3 * s);
  // beer taps
  const n = Math.max(3, Math.min(6, Math.round(bh / (70 * s))));
  for (let i = 0; i < n; i++) {
    const tx = cx + (i - (n - 1) / 2) * 52 * s;
    g.fillStyle = linear(g, tx - 6 * s, 0, tx + 6 * s, 0, BRASS.map((c, k) => [k / 3, c]));
    g.fillRect(tx - 5 * s, top - 56 * s, 10 * s, 58 * s);
    g.fillRect(tx - 10 * s, top - 60 * s, 20 * s, 8 * s);
    g.fillRect(tx - 3 * s, top - 50 * s, 16 * s, 6 * s);
    g.fillStyle = css(['#1a1a1a', '#e8e0c8', '#8a2a1a', '#2a5a3a', '#e8a030', '#2a3a7a'][i % 6]);
    roundRect(g, tx - 6 * s, top - 108 * s, 12 * s, 48 * s, 4 * s);
    g.fill();
    g.fillStyle = css('#ffffff', 0.3);
    g.fillRect(tx - 3 * s, top - 104 * s, 2 * s, 40 * s);
  }
  // pints on the bar
  for (const dx of [-0.7, 0.62, 0.8]) drawPint(g, cx + dx * bh, top + 8 * s, s);
}

function drawPint(g, x, y, s) {
  g.fillStyle = linear(g, 0, y - 50 * s, 0, y, [[0, '#f8e8c0'], [0.15, '#d8902a'], [1, '#8a4a10']]);
  g.beginPath();
  g.moveTo(x - 12 * s, y - 50 * s);
  g.lineTo(x + 12 * s, y - 50 * s);
  g.lineTo(x + 9 * s, y);
  g.lineTo(x - 9 * s, y);
  g.fill();
  g.fillStyle = css('#fff8e8');
  g.fillRect(x - 12 * s, y - 52 * s, 24 * s, 8 * s);
  g.fillStyle = css('#ffffff', 0.45);
  g.fillRect(x - 8 * s, y - 42 * s, 2.5 * s, 36 * s);
}

function drawTable(g, x, y, side, s, rng) {
  // round wooden table top seen from above-ish, legs below
  g.fillStyle = css('#0a0402');
  g.fillRect(x - 10 * s, y, 20 * s, 140 * s);
  g.fillStyle = css('#2a1408');
  g.beginPath();
  g.ellipse(x, y + 8 * s, 190 * s, 44 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = linear(g, x - 190 * s, 0, x + 190 * s, 0, [[0, '#6a3a1c'], [0.5, '#8a5028'], [1, '#4a2410']]);
  g.beginPath();
  g.ellipse(x, y, 190 * s, 44 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = css('#2a1408', 0.5);
  g.lineWidth = s;
  for (let k = 0; k < 6; k++) {
    g.beginPath();
    g.ellipse(x, y, (60 + k * 22) * s, (14 + k * 5) * s, 0, 0.3, 2.5);
    g.stroke();
  }
  // candle jar (flame drawn on top layer) + a pint + coasters
  const cx = x - side * 30 * s;
  g.fillStyle = css('#ffd8a0', 0.25);
  roundRect(g, cx - 14 * s, y - 34 * s, 28 * s, 32 * s, 5 * s);
  g.fill();
  g.fillStyle = css('#f4ecd8');
  g.fillRect(cx - 8 * s, y - 24 * s, 16 * s, 20 * s);
  g.fillStyle = css('#c8282a');
  g.beginPath();
  g.ellipse(x + side * 70 * s, y + 6 * s, 22 * s, 6 * s, 0, 0, Math.PI * 2);
  g.fill();
  drawPint(g, x + side * 70 * s, y + 6 * s, s);
}

function drawFire(g, st, s, t) {
  const f = st.fire;
  const baseY = f.y - 20 * s;
  const w = f.w * 0.48;
  glow(g, f.x, baseY - 40 * s, 160 * s, '#ff7020', 0.6);
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const layer of [0, 1, 2]) {
    const col = ['#c8300a', '#ff8a1a', '#fff0a0'][layer];
    const scale = [1, 0.75, 0.45][layer];
    for (const tg of st.tongues) {
      const n = Math.sin(t * tg.sp + tg.ph) * 0.5 + Math.sin(t * tg.sp * 1.7 + tg.ph * 2) * 0.3;
      const h = (60 + 50 * tg.h + n * 22) * s * scale;
      const x = f.x + tg.off * w * (1 - layer * 0.25);
      const bw = (18 - layer * 4) * s;
      const sway = Math.sin(t * 3 + tg.ph) * 8 * s;
      g.fillStyle = linear(g, 0, baseY, 0, baseY - h, [[0, col, 0.8], [1, col, 0]]);
      g.beginPath();
      g.moveTo(x - bw, baseY);
      g.bezierCurveTo(x - bw, baseY - h * 0.5, x + sway - bw * 0.3, baseY - h * 0.7, x + sway, baseY - h);
      g.bezierCurveTo(x + sway + bw * 0.3, baseY - h * 0.7, x + bw, baseY - h * 0.5, x + bw, baseY);
      g.closePath();
      g.fill();
    }
  }
  g.restore();
}

function drawCandleFlame(g, c, s, t) {
  const fl = Math.sin(t * 13 + c.ph) * 0.15 + Math.sin(t * 7.3 + c.ph * 2) * 0.1;
  const h = (14 + fl * 6) * s * c.r;
  const x = c.x + Math.sin(t * 5 + c.ph) * 1.2 * s, y = c.y;
  glow(g, x, y - h * 0.4, 90 * s * c.r * (1 + fl * 0.3), '#ff9a30', 0.55);
  g.fillStyle = linear(g, 0, y, 0, y - h, [[0, '#ff8a20'], [0.4, '#ffd070'], [1, '#fff8e0']]);
  g.beginPath();
  g.moveTo(x - 3 * s * c.r, y);
  g.quadraticCurveTo(x - 4 * s * c.r, y - h * 0.5, x, y - h);
  g.quadraticCurveTo(x + 4 * s * c.r, y - h * 0.5, x + 3 * s * c.r, y);
  g.fill();
  glow(g, x, y - h * 0.5, 12 * s * c.r, '#fff0c0', 0.8, true);
}

