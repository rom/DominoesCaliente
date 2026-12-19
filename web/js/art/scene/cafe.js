// Latino café: cosy interior in the morning sun.
// back = sunny street seen through the window; mid = passers-by outside;
// front = the room (tiled wainscot, shelves, chalkboard, counter, espresso
// machine, photos, ceiling beams, checkered floor) with the window left
// transparent; top = ceiling fan, steam, lamp glow, light shafts, dust motes.

import {
  css, mix, lighten, darken, linear, radial, glow, roundRect, drawFoliage, drawPerson, makeSprite, drawSprite,
} from './kit.js';

const WOOD = '#6b3f24';
const WOOD_D = '#3e2314';
const CHALK_FONT = '"Segoe Print", "Bradley Hand", "Comic Sans MS", "Chalkboard SE", cursive';

export default {
  id: 'latino_cafe',
  name: { en: 'Latino Café', sv: 'Latinokafé' },
  mood: 'day',
  vignette: 0.6,

  setup(env) {
    const { W, H, s, rng, cx } = env;
    const portrait = H > W;
    const vy = H * (portrait ? 0.42 : 0.45);
    const wallTop = H * (portrait ? 0.13 : 0.1);
    const floorY = H * (portrait ? 0.6 : 0.66);
    const counterTop = floorY - 118 * s;
    const win = { x: cx - Math.min(640 * s, W * 0.47), w: Math.min(360 * s, W * 0.3), y: wallTop + 70 * s };
    win.h = floorY - 40 * s - win.y;
    const st = {
      portrait, vy, wallTop, floorY, counterTop, win,
      counter: { x0: Math.max(win.x + win.w + 40 * s, cx - 420 * s), x1: W + 20 },
      board: { w: Math.min(470 * s, W * 0.5), h: Math.min(200 * s, (counterTop - wallTop) * 0.42) },
      machine: { x: cx + Math.min(270 * s, W * 0.26), y: counterTop },
    };
    st.board.x = Math.max(st.counter.x0 + 10 * s, cx - st.board.w / 2 - 30 * s);
    st.board.y = wallTop + 30 * s;
    st.lamps = [];
    for (const f of portrait ? [-0.3, 0.3] : [-0.55, -0.18, 0.18, 0.55]) st.lamps.push({ x: cx + f * Math.min(W, 1900 * s), y: wallTop + 120 * s, ph: rng() * 6 });
    st.fan = { x: cx, y: wallTop * 0.75, r: 150 * s, a: rng() * 6 };
    // passers-by on the street outside
    st.walkers = [];
    for (let i = 0; i < 5; i++) st.walkers.push(newWalker(env, st, rng, true));
    st.steam = [];
    st.motes = [];
    for (let i = 0; i < Math.round(80 * env.pm); i++) st.motes.push({ u: rng(), v: rng(), ph: rng() * 6, r: rng.range(0.7, 1.8) * s });
    st.clock = { x: Math.min(W - 70 * s, cx + Math.min(600 * s, W * 0.4)), y: wallTop + 80 * s, r: 34 * s };
    st.rng = rng;
    // the fan blade sprite (drawn foreshortened each frame)
    st.blade = makeSprite(st.fan.r * 1.05, 40 * s, 0, 20 * s, env.dpr, (g) => {
      g.fillStyle = linear(g, 0, -14 * s, 0, 14 * s, [[0, env.nc('#9a6a40')], [1, env.nc('#5a3820')]]);
      g.beginPath();
      g.moveTo(12 * s, -5 * s);
      g.quadraticCurveTo(st.fan.r * 0.6, -16 * s, st.fan.r, -10 * s);
      g.quadraticCurveTo(st.fan.r * 1.03, 0, st.fan.r, 10 * s);
      g.quadraticCurveTo(st.fan.r * 0.6, 14 * s, 12 * s, 5 * s);
      g.fill();
    });
    return st;
  },

  // street outside
  bake(g, env, st) {
    const { W, H, s, rng } = env;
    const { win } = st;
    const street = win.y + win.h * 0.78;
    g.fillStyle = linear(g, 0, 0, 0, street, [[0, '#8fc8ee'], [1, '#e8f4fa']]);
    g.fillRect(0, 0, W, H);
    // opposite houses, sunlit
    let x = win.x - 60 * s;
    const cols = ['#f2c45a', '#ef8a6a', '#7cc4c0', '#f4e0b8', '#b9d77a', '#e9a2c0'];
    while (x < win.x + win.w + 60 * s) {
      const w = rng.range(110, 170) * s;
      const top = win.y + win.h * rng.range(0.02, 0.15);
      const c = rng.pick(cols);
      g.fillStyle = css(c);
      g.fillRect(x, top, w, street - top);
      g.fillStyle = css(lighten(c, 0.3));
      g.fillRect(x, top, w, 8 * s);
      for (let k = 0; k < 2; k++) {
        const wx = x + w * (0.2 + k * 0.4);
        g.fillStyle = css('#3a2a2a');
        g.fillRect(wx, top + 30 * s, w * 0.2, 46 * s);
        g.fillStyle = css(rng.pick(['#2f7d6b', '#2c6a9a', '#a8432f']));
        g.fillRect(wx - 5 * s, top + 30 * s, 5 * s, 46 * s);
        g.fillRect(wx + w * 0.2, top + 30 * s, 5 * s, 46 * s);
      }
      g.fillStyle = css('#4a2e22');
      g.fillRect(x + w * 0.35, street - 70 * s, w * 0.3, 70 * s);
      x += w;
    }
    // shadow of the café's own awning on the street
    g.fillStyle = css('#1a2a4a', 0.12);
    g.fillRect(0, win.y, W, win.h * 0.15);
    // sidewalk + road
    g.fillStyle = css('#c8bca8');
    g.fillRect(0, street, W, 14 * s);
    g.fillStyle = css('#7a746c');
    g.fillRect(0, street + 14 * s, W, H);
    g.fillStyle = css('#e8e0cc');
    for (let x2 = 0; x2 < W; x2 += 60 * s) g.fillRect(x2, street + 30 * s, 30 * s, 3 * s);
    // a parked scooter
    const sx = win.x + win.w * 0.78, sy = street + 26 * s;
    g.fillStyle = css('#d8443a');
    g.beginPath();
    g.ellipse(sx, sy - 18 * s, 22 * s, 10 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css('#222');
    for (const dx of [-18, 18]) {
      g.beginPath();
      g.arc(sx + dx * s, sy - 4 * s, 7 * s, 0, Math.PI * 2);
      g.fill();
    }
    g.fillRect(sx + 14 * s, sy - 42 * s, 3 * s, 26 * s);
    env.grade(g);
  },

  bakeFront(g, env, st) {
    const { W, H, s, rng, cx } = env;
    const { vy, wallTop, floorY, counterTop, win } = st;
    // ----- ceiling with beams in perspective
    g.fillStyle = linear(g, 0, 0, 0, wallTop, [[0, '#3a2418'], [1, '#6a4630']]);
    g.fillRect(0, 0, W, wallTop);
    const kTop = vy / (vy - wallTop);
    for (let i = -14; i <= 14; i++) {
      const xw = cx + i * 150 * s;
      const bw = 26 * s;
      const a0 = cx + (xw - cx) * kTop, a1 = cx + (xw + bw - cx) * kTop;
      g.fillStyle = linear(g, 0, 0, 0, wallTop, [[0, '#2a160c'], [1, '#4a2c1a']]);
      g.beginPath();
      g.moveTo(a0, 0);
      g.lineTo(a1, 0);
      g.lineTo(xw + bw, wallTop);
      g.lineTo(xw, wallTop);
      g.fill();
    }
    // crown moulding
    g.fillStyle = css('#e8d4b0');
    g.fillRect(0, wallTop - 4 * s, W, 10 * s);
    g.fillStyle = css('#9a7a58');
    g.fillRect(0, wallTop + 6 * s, W, 3 * s);

    // ----- back wall: warm plaster
    g.fillStyle = linear(g, 0, wallTop, 0, floorY, [[0, '#e6a65a'], [1, '#d48a44']]);
    g.fillRect(0, wallTop + 9 * s, W, floorY - wallTop);
    for (let i = 0; i < Math.round(W / (8 * s)); i++) {
      const x = rng() * W, y = rng.range(wallTop, floorY);
      g.fillStyle = radial(g, x, y, 0, 30 * s, [[0, rng() < 0.5 ? '#fff0c8' : '#8a4a20', 0.07], [1, '#000000', 0]]);
      g.fillRect(x - 30 * s, y - 30 * s, 60 * s, 60 * s);
    }
    // ----- Talavera tile wainscot
    const wy = floorY - 210 * s;
    const ts = 34 * s;
    for (let y = wy; y < floorY; y += ts) {
      for (let x = (cx % ts) - ts; x < W; x += ts) drawTalavera(g, x, y, ts, ((x / ts) | 0) + ((y / ts) | 0), s);
    }
    g.fillStyle = css('#2a4a8a');
    g.fillRect(0, wy - 8 * s, W, 8 * s);
    g.fillStyle = css('#f2e6c8');
    g.fillRect(0, wy - 11 * s, W, 3 * s);

    // ----- window (opening left transparent for the street layer)
    drawWindow(g, env, st);

    // ----- framed photos between window and board, clock on the right
    drawPhotos(g, env, st);

    // ----- shelves behind the counter
    const { counter } = st;
    const shelfYs = [counterTop - 60 * s, counterTop - 150 * s];
    for (const sy of shelfYs) {
      const x0 = counter.x0 + 20 * s, x1 = Math.min(W - 10 * s, cx + 900 * s);
      g.fillStyle = css('#000000', 0.2);
      g.fillRect(x0 + 6 * s, sy + 8 * s, x1 - x0, 10 * s);
      g.fillStyle = linear(g, 0, sy, 0, sy + 10 * s, [[0, '#8a5a34'], [1, WOOD_D]]);
      g.fillRect(x0, sy, x1 - x0, 10 * s);
      for (let x = x0 + 30 * s; x < x1; x += rng.range(30, 70) * s) {
        if (x > st.board.x - 10 * s && x < st.board.x + st.board.w + 10 * s && sy < st.board.y + st.board.h + 20 * s) continue;
        if (Math.abs(x - st.machine.x) < 130 * s) continue; // hidden behind the espresso machine
        x += drawShelfItem(g, x, sy, rng, s);
      }
    }
    // hanging pothos from the top shelf
    for (let k = 0; k < 2; k++) {
      const px = counter.x0 + 60 * s + k * 520 * s;
      if (px > W) break;
      for (let v = 0; v < 6; v++) {
        let x = px + v * 6 * s, y = shelfYs[1] + 6 * s;
        const len = rng.range(40, 120) * s;
        for (let d = 0; d < len; d += 7 * s) {
          g.fillStyle = css(rng() < 0.5 ? '#3f8a3a' : '#6ab04a');
          g.beginPath();
          g.ellipse(x + Math.sin(d / (14 * s)) * 4 * s, y + d, 5 * s, 3.5 * s, rng(), 0, Math.PI * 2);
          g.fill();
        }
        x += 4 * s;
      }
    }

    // ----- chalkboard menu
    drawBoard(g, env, st);

    // ----- checkered floor in perspective
    drawFloor(g, env, st);

    // ----- the counter
    drawCounter(g, env, st);

    // ----- monstera in a pot by the window
    const mx = Math.max(30 * s, win.x - 30 * s), my = floorY + 40 * s;
    drawMonstera(g, mx, my, 120 * s, rng, s);

    // ----- foreground bistro tables in the bottom corners
    for (const side of [-1, 1]) drawBistroTable(g, cx + side * Math.min(W * 0.5, 900 * s), H - 30 * s, 150 * s, rng, s);

    env.grade(g);
    if (env.night) glow(g, st.machine.x, counterTop - 80 * s, 200 * s, '#ffb060', 0.4);
  },

  update(dt, env, st) {
    const { W, s, rng } = env;
    st.fan.a += dt * 2.6;
    for (const w of st.walkers) {
      w.x += w.v * dt;
      w.ph += dt * w.cad;
      if ((w.v > 0 && w.x > st.win.x + st.win.w + 60 * s) || (w.v < 0 && w.x < st.win.x - 60 * s)) Object.assign(w, newWalker(env, st, rng, false));
    }
    // espresso steam puffs
    const m = st.machine;
    if (st.steam.length < 26 * env.pm + 4 && rng() < 0.5) {
      st.steam.push({ x: m.x + rng.range(-40, 40) * s, y: m.y - 125 * s, r: rng.range(6, 12) * s, life: 0, max: rng.range(2.5, 4), vx: rng.range(-6, 6) * s });
    }
    for (let i = st.steam.length - 1; i >= 0; i--) {
      const p = st.steam[i];
      p.life += dt;
      p.y -= 22 * s * dt;
      p.x += (p.vx + Math.sin(env.t * 1.5 + i) * 8 * s) * dt;
      p.r += 7 * s * dt;
      if (p.life > p.max) st.steam.splice(i, 1);
    }
    void W;
  },

  drawMid(g, env, st) {
    const { s } = env;
    const street = st.win.y + st.win.h * 0.78 + 14 * s;
    for (const w of st.walkers) drawPerson(g, w.x, street + w.dy, w.h, w.ph, 1, w.look);
  },

  drawTop(g, env, st) {
    const { W, H, s, t } = env;
    const { win, floorY } = st;
    // window light shafts falling into the room
    if (env.quality > 0 && !env.night) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const sh = 0.06 + 0.015 * Math.sin(t * 0.4);
      const dx = 520 * s, dy = (floorY - win.y) * 0.9;
      g.fillStyle = linear(g, win.x, win.y, win.x + dx, win.y + dy + win.h, [[0, '#fff0c0', sh], [1, '#fff0c0', 0]]);
      g.beginPath();
      g.moveTo(win.x + win.w, win.y);
      g.lineTo(win.x + win.w + dx, win.y + dy);
      g.lineTo(win.x + win.w + dx * 1.2, H);
      g.lineTo(win.x + dx * 0.7, H);
      g.lineTo(win.x + win.w, win.y + win.h);
      g.closePath();
      g.fill();
      // dust motes in the shaft
      for (const m of st.motes) {
        const u = m.u, v = (m.v + t * 0.01) % 1;
        const x = win.x + win.w + u * dx * (0.4 + v) + Math.sin(t * 0.5 + m.ph) * 8 * s;
        const y = win.y + v * (H - win.y) * 0.9 + u * 40 * s;
        const tw = 0.5 + 0.5 * Math.sin(t * 1.2 + m.ph);
        g.fillStyle = css('#fff4d0', 0.5 * tw);
        g.fillRect(x, y, m.r, m.r);
      }
      g.restore();
    }
    // steam
    for (const p of st.steam) {
      const a = Math.sin((p.life / p.max) * Math.PI) * 0.35;
      g.fillStyle = radial(g, p.x, p.y, 0, p.r, [[0, '#ffffff', a], [1, '#ffffff', 0]]);
      g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    // clock hands
    const c = st.clock;
    const hr = (t / 600) * Math.PI * 2 + 2.1, mn = (t / 50) * Math.PI * 2;
    g.strokeStyle = css(env.nc('#222222'));
    g.lineCap = 'round';
    g.lineWidth = 3 * s;
    g.beginPath();
    g.moveTo(c.x, c.y);
    g.lineTo(c.x + Math.sin(hr) * c.r * 0.5, c.y - Math.cos(hr) * c.r * 0.5);
    g.stroke();
    g.lineWidth = 2 * s;
    g.beginPath();
    g.moveTo(c.x, c.y);
    g.lineTo(c.x + Math.sin(mn) * c.r * 0.78, c.y - Math.cos(mn) * c.r * 0.78);
    g.stroke();
    // pendant lamps: cord, shade, warm glow
    for (const l of st.lamps) {
      const fl = 0.92 + 0.08 * Math.sin(t * 7 + l.ph) * Math.sin(t * 2.3 + l.ph);
      glow(g, l.x, l.y + 30 * s, 260 * s * fl, '#ffb050', env.night ? 0.55 : 0.32);
      g.strokeStyle = css('#1a1008');
      g.lineWidth = 1.5 * s;
      g.beginPath();
      g.moveTo(l.x, 0);
      g.lineTo(l.x, l.y - 30 * s);
      g.stroke();
      g.fillStyle = linear(g, l.x - 40 * s, 0, l.x + 40 * s, 0, [[0, env.nc('#3a6a5a')], [0.4, env.nc('#6aa08a')], [1, env.nc('#1e3a30')]]);
      g.beginPath();
      g.moveTo(l.x - 8 * s, l.y - 32 * s);
      g.lineTo(l.x + 8 * s, l.y - 32 * s);
      g.lineTo(l.x + 42 * s, l.y + 8 * s);
      g.lineTo(l.x - 42 * s, l.y + 8 * s);
      g.closePath();
      g.fill();
      g.fillStyle = css('#fff4d8');
      g.beginPath();
      g.ellipse(l.x, l.y + 8 * s, 40 * s, 7 * s, 0, 0, Math.PI);
      g.fill();
      glow(g, l.x, l.y + 12 * s, 40 * s * fl, '#fff0c0', 0.9, true);
      // light pool under the lamp
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = linear(g, 0, l.y, 0, l.y + 320 * s, [[0, '#ffd090', 0.12 * fl], [1, '#ffd090', 0]]);
      g.beginPath();
      g.moveTo(l.x - 40 * s, l.y + 8 * s);
      g.lineTo(l.x + 40 * s, l.y + 8 * s);
      g.lineTo(l.x + 160 * s, l.y + 320 * s);
      g.lineTo(l.x - 160 * s, l.y + 320 * s);
      g.closePath();
      g.fill();
      g.restore();
    }
    // ceiling fan: down-rod, motor housing, 5 rotating blades in perspective
    const f = st.fan;
    g.strokeStyle = css(env.nc('#3a2a1a'));
    g.lineWidth = 4 * s;
    g.beginPath();
    g.moveTo(f.x, 0);
    g.lineTo(f.x, f.y);
    g.stroke();
    for (let k = 0; k < 5; k++) {
      const a = f.a + (k / 5) * Math.PI * 2;
      g.save();
      g.translate(f.x, f.y + 6 * s);
      g.scale(1, 0.22);
      g.rotate(a);
      drawSprite(g, st.blade, 0, 0);
      g.restore();
    }
    g.fillStyle = linear(g, f.x - 26 * s, 0, f.x + 26 * s, 0, [[0, env.nc('#c8a070')], [0.5, env.nc('#8a6a40')], [1, env.nc('#4a3420')]]);
    roundRect(g, f.x - 24 * s, f.y - 8 * s, 48 * s, 22 * s, 10 * s);
    g.fill();
    void W;
  },
};

function newWalker(env, st, rng, anywhere) {
  const { s } = env;
  const dir = rng.sign();
  const { win } = st;
  return {
    x: anywhere ? win.x + rng() * win.w : dir > 0 ? win.x - 50 * s : win.x + win.w + 50 * s,
    v: dir * rng.range(28, 48) * s, ph: rng() * 6, cad: rng.range(5, 7), dy: rng.range(0, 14) * s,
    h: rng.range(118, 140) * s,
    look: {
      dir, body: env.nc(rng.pick(['#e8f0f8', '#d8443a', '#2f6aa0', '#f2c45a', '#3a8a6a', '#ffffff'])),
      legs: env.nc(rng.pick(['#2a3a5a', '#3a3a3a', '#e8e0d0', '#6a4a30'])),
      skin: env.nc(rng.pick(['#c68a5a', '#8a5a3a', '#e8b890', '#a86a40'])),
      hair: env.nc(rng.pick(['#1a1210', '#3a2418', '#6a4a2a'])),
      dress: rng() < 0.35, long: rng() < 0.4, hat: rng() < 0.3 ? env.nc(rng.pick(['#e8dcb0', '#2a2a2a'])) : null,
    },
  };
}

/** One hand-painted tile (blue/yellow on white), pattern varies with k. */
function drawTalavera(g, x, y, t, k, s) {
  g.fillStyle = css('#f4ecd8');
  g.fillRect(x, y, t, t);
  const c = t / 2;
  g.fillStyle = css('#2a4a9a');
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.moveTo(x + c, y + c);
    g.quadraticCurveTo(x + c + Math.cos(a - 0.6) * t * 0.5, y + c + Math.sin(a - 0.6) * t * 0.5, x + c + Math.cos(a) * t * 0.48, y + c + Math.sin(a) * t * 0.48);
    g.quadraticCurveTo(x + c + Math.cos(a + 0.6) * t * 0.5, y + c + Math.sin(a + 0.6) * t * 0.5, x + c, y + c);
  }
  g.fill();
  g.fillStyle = css(k % 2 ? '#e8a82a' : '#d8532a');
  g.beginPath();
  g.arc(x + c, y + c, t * 0.13, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#2a4a9a');
  for (const [dx, dy] of [[0, 0], [t, 0], [0, t], [t, t]]) {
    g.beginPath();
    g.arc(x + dx, y + dy, t * 0.16, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = css('#b8a888', 0.8);
  g.lineWidth = Math.max(0.5, s);
  g.strokeRect(x, y, t, t);
}

function drawWindow(g, env, st) {
  const { s } = env;
  const { win } = st;
  const fw = 16 * s;
  // deep reveal & frame
  g.fillStyle = css(WOOD_D);
  g.fillRect(win.x - fw, win.y - fw, win.w + fw * 2, win.h + fw * 2);
  g.clearRect(win.x, win.y, win.w, win.h);
  // glass: slight tint and reflections
  g.fillStyle = css('#cfe8f0', 0.08);
  g.fillRect(win.x, win.y, win.w, win.h);
  g.save();
  g.beginPath();
  g.rect(win.x, win.y, win.w, win.h);
  g.clip();
  g.fillStyle = css('#ffffff', 0.09);
  for (const f of [0.1, 0.45]) {
    g.beginPath();
    g.moveTo(win.x + win.w * f, win.y);
    g.lineTo(win.x + win.w * (f + 0.18), win.y);
    g.lineTo(win.x + win.w * (f - 0.1), win.y + win.h);
    g.lineTo(win.x + win.w * (f - 0.28), win.y + win.h);
    g.fill();
  }
  // mirrored gold-leaf lettering on the glass (read from outside)
  g.save();
  g.translate(win.x + win.w / 2, win.y + win.h * 0.42);
  g.scale(-1, 1);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const fs = Math.min(win.w * 0.2, 46 * s);
  g.font = `italic 700 ${fs}px Georgia, "Times New Roman", serif`;
  g.fillStyle = css('#3a2000', 0.4);
  g.fillText('Café', 2 * s, 2 * s);
  g.fillStyle = linear(g, 0, -fs / 2, 0, fs / 2, [[0, '#fff0a0'], [0.5, '#e0a830'], [1, '#a86a10']]);
  g.fillText('Café', 0, 0);
  g.font = `700 ${fs * 0.42}px Georgia, "Times New Roman", serif`;
  g.fillText('CALIENTE', 0, fs * 0.75);
  g.restore();
  g.restore();
  // mullions
  g.fillStyle = css(WOOD);
  g.fillRect(win.x + win.w / 2 - 4 * s, win.y, 8 * s, win.h);
  g.fillRect(win.x, win.y + win.h * 0.62, win.w, 8 * s);
  g.strokeStyle = css('#8a5a34');
  g.lineWidth = 2 * s;
  g.strokeRect(win.x - fw / 2, win.y - fw / 2, win.w + fw, win.h + fw);
  // sill with little potted plants
  const sy = win.y + win.h + fw;
  g.fillStyle = linear(g, 0, sy - 6 * s, 0, sy + 12 * s, [[0, '#a87850'], [1, WOOD_D]]);
  g.fillRect(win.x - fw * 2, sy - 6 * s, win.w + fw * 4, 16 * s);
  const r = env.rng;
  for (let i = 0; i < 3; i++) {
    const px = win.x + win.w * (0.15 + i * 0.35);
    g.fillStyle = css(['#c06a3a', '#2a6aa8', '#e8c84a'][i]);
    g.fillRect(px - 10 * s, sy - 26 * s, 20 * s, 20 * s);
    drawFoliage(g, px, sy - 32 * s, 16 * s, 12 * s, r, { dark: '#1e4a22', mid: '#3a7a35', light: '#7ab04a' }, { leaf: 4 * s, flowers: i === 1 ? { colors: ['#e8323c'], density: 0.3 } : null });
  }
}

function drawPhotos(g, env, st) {
  const { s, rng, W } = env;
  const { win, board, clock } = st;
  const x0 = win.x + win.w + 50 * s, x1 = board.x - 30 * s;
  const frames = [];
  if (x1 - x0 > 80 * s) {
    frames.push([x0, st.wallTop + 50 * s, 90 * s, 70 * s], [x0 + 20 * s, st.wallTop + 140 * s, 60 * s, 80 * s]);
  }
  // cluster to the right of the board
  const rx = board.x + board.w + 50 * s;
  if (rx + 200 * s < W) {
    frames.push([rx, st.wallTop + 150 * s, 110 * s, 80 * s], [rx + 130 * s, st.wallTop + 140 * s, 70 * s, 95 * s],
      [rx + 20 * s, st.wallTop + 250 * s, 70 * s, 60 * s], [rx + 110 * s, st.wallTop + 255 * s, 100 * s, 70 * s]);
  }
  for (const [x, y, w, h] of frames) {
    g.fillStyle = css('#000000', 0.25);
    g.fillRect(x + 5 * s, y + 6 * s, w, h);
    g.fillStyle = css(rng.pick(['#2a1a10', '#d8b870', '#3a2418']));
    g.fillRect(x, y, w, h);
    const m = 7 * s;
    g.fillStyle = css('#efe4cc');
    g.fillRect(x + m, y + m, w - m * 2, h - m * 2);
    // sepia picture: horizon, a figure or a palm
    const px = x + m * 1.6, py = y + m * 1.6, pw = w - m * 3.2, ph = h - m * 3.2;
    g.fillStyle = linear(g, 0, py, 0, py + ph, [[0, '#d9c39a'], [0.6, '#a8865a'], [1, '#6a4a2a']]);
    g.fillRect(px, py, pw, ph);
    g.fillStyle = css('#4a3018', 0.8);
    const kind = rng.int(0, 2);
    if (kind === 0) {
      g.beginPath();
      g.arc(px + pw * 0.5, py + ph * 0.38, ph * 0.13, 0, Math.PI * 2);
      g.fill();
      g.fillRect(px + pw * 0.38, py + ph * 0.52, pw * 0.24, ph * 0.48);
    } else if (kind === 1) {
      g.fillRect(px + pw * 0.6, py + ph * 0.25, pw * 0.05, ph * 0.75);
      for (let k = 0; k < 6; k++) {
        const a = Math.PI + (k / 5) * Math.PI;
        g.beginPath();
        g.ellipse(px + pw * 0.62 + Math.cos(a) * pw * 0.15, py + ph * 0.28 + Math.sin(a) * ph * 0.06 + ph * 0.06, pw * 0.15, ph * 0.04, a, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      g.fillRect(px, py + ph * 0.62, pw, ph * 0.38);
      g.fillRect(px + pw * 0.15, py + ph * 0.45, pw * 0.5, ph * 0.2);
      g.beginPath();
      g.arc(px + pw * 0.3, py + ph * 0.66, ph * 0.08, 0, Math.PI * 2);
      g.arc(px + pw * 0.55, py + ph * 0.66, ph * 0.08, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = css('#ffffff', 0.1);
    g.fillRect(px, py, pw, ph * 0.3);
  }
  // wall clock (hands animated)
  g.fillStyle = css('#000000', 0.25);
  g.beginPath();
  g.arc(clock.x + 4 * s, clock.y + 5 * s, clock.r + 5 * s, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#b8862a');
  g.beginPath();
  g.arc(clock.x, clock.y, clock.r + 5 * s, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#fbf4e2');
  g.beginPath();
  g.arc(clock.x, clock.y, clock.r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#333');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.arc(clock.x + Math.sin(a) * clock.r * 0.82, clock.y - Math.cos(a) * clock.r * 0.82, (i % 3 ? 1.2 : 2.2) * s, 0, Math.PI * 2);
    g.fill();
  }
}

/** Draws one item on a shelf standing on y; returns its width. */
function drawShelfItem(g, x, y, rng, s) {
  const kind = rng.int(0, 4);
  if (kind <= 1) {
    // glass jar with beans / sugar / candies
    const w = rng.range(24, 34) * s, h = rng.range(34, 50) * s;
    const fill = rng.pick(['#4a2a18', '#f2ead8', '#d8443a', '#e8b030', '#6a3a1a']);
    g.fillStyle = css(fill);
    roundRect(g, x, y - h * 0.8, w, h * 0.8, 4 * s);
    g.fill();
    if (fill === '#4a2a18' || fill === '#6a3a1a') {
      g.fillStyle = css('#2a160c');
      for (let k = 0; k < 14; k++) {
        g.beginPath();
        g.ellipse(x + rng() * w, y - rng() * h * 0.78, 2.2 * s, 1.5 * s, rng(), 0, Math.PI * 2);
        g.fill();
      }
    }
    g.fillStyle = css('#ffffff', 0.18);
    roundRect(g, x - 1 * s, y - h, w + 2 * s, h, 5 * s);
    g.fill();
    g.fillStyle = css('#ffffff', 0.45);
    g.fillRect(x + 4 * s, y - h * 0.9, 3 * s, h * 0.7);
    g.fillStyle = css(rng.pick(['#c8a040', '#d8443a', '#2a6aa8']));
    g.fillRect(x - 1 * s, y - h - 6 * s, w + 2 * s, 8 * s);
    return w + 8 * s;
  }
  if (kind === 2) {
    // burlap coffee bag with stencilled label
    const w = 46 * s, h = 54 * s;
    g.fillStyle = css('#b89a6a');
    g.beginPath();
    g.moveTo(x + 4 * s, y - h);
    g.lineTo(x + w - 4 * s, y - h);
    g.quadraticCurveTo(x + w + 4 * s, y - h * 0.4, x + w, y);
    g.lineTo(x, y);
    g.quadraticCurveTo(x - 4 * s, y - h * 0.4, x + 4 * s, y - h);
    g.fill();
    g.fillStyle = css('#8a7048');
    g.fillRect(x + 2 * s, y - h - 4 * s, w - 4 * s, 8 * s);
    g.fillStyle = css('#a8302a');
    g.font = `700 ${11 * s}px Georgia, serif`;
    g.textAlign = 'center';
    g.fillText('CAFÉ', x + w / 2, y - h * 0.45);
    g.fillStyle = css('#2a4a6a');
    g.fillText('★', x + w / 2, y - h * 0.18);
    return w + 10 * s;
  }
  if (kind === 3) {
    // stacked cups
    const w = 30 * s;
    for (let k = 0; k < 4; k++) {
      const yy = y - k * 9 * s;
      g.fillStyle = css(k % 2 ? '#f8f4ec' : '#e8e0d0');
      g.beginPath();
      g.moveTo(x, yy - 12 * s);
      g.lineTo(x + w, yy - 12 * s);
      g.lineTo(x + w - 4 * s, yy);
      g.lineTo(x + 4 * s, yy);
      g.fill();
      g.fillStyle = css('#c84a3a');
      g.fillRect(x + 2 * s, yy - 9 * s, w - 4 * s, 2 * s);
    }
    return w + 10 * s;
  }
  // coffee tin
  const w = 28 * s, h = 36 * s;
  const c = rng.pick(['#e8b830', '#c8302a', '#2a6aa8']);
  g.fillStyle = linear(g, x, 0, x + w, 0, [[0, lighten(c, 0.3)], [0.4, c], [1, darken(c, 0.35)]]);
  g.fillRect(x, y - h, w, h);
  g.fillStyle = css('#fff8e0');
  g.fillRect(x, y - h * 0.65, w, h * 0.3);
  g.fillStyle = css(darken(c, 0.3));
  g.fillRect(x, y - h - 3 * s, w, 4 * s);
  return w + 8 * s;
}

function drawBoard(g, env, st) {
  const { s } = env;
  const { x, y, w, h } = st.board;
  g.fillStyle = css('#000000', 0.3);
  g.fillRect(x + 8 * s, y + 10 * s, w, h);
  g.fillStyle = linear(g, x, 0, x + w, 0, [[0, '#8a5a34'], [0.5, '#a8744a'], [1, '#6a3f24']]);
  g.fillRect(x - 12 * s, y - 12 * s, w + 24 * s, h + 24 * s);
  g.fillStyle = radial(g, x + w * 0.4, y + h * 0.4, 0, w * 0.7, [[0, '#2f3a34'], [1, '#1a211d']]);
  g.fillRect(x, y, w, h);
  // chalk smudges
  for (let i = 0; i < 6; i++) {
    const sx = x + env.rng() * w, sy = y + env.rng() * h;
    g.fillStyle = radial(g, sx, sy, 0, 50 * s, [[0, '#ffffff', 0.05], [1, '#ffffff', 0]]);
    g.fillRect(sx - 50 * s, sy - 50 * s, 100 * s, 100 * s);
  }
  // menu (in-world Spanish signage)
  const items = [['Café Cubano', '2.00'], ['Cortadito', '2.50'], ['Café con Leche', '3.00'], ['Colada', '3.50'], ['Pastelito', '2.25'], ['Tostada', '1.75']];
  const fs = Math.min(h / 9.5, w / 16);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.font = `700 ${fs * 1.6}px ${CHALK_FONT}`;
  g.fillStyle = css('#f8e8a0', 0.92);
  g.fillText('~ Menú ~', x + w / 2, y + fs * 1.4);
  g.font = `${fs}px ${CHALK_FONT}`;
  const cols = w > 300 * s ? 2 : 1;
  const per = Math.ceil(items.length / cols);
  items.forEach(([name, price], i) => {
    const c = (i / per) | 0, r = i % per;
    const cx0 = x + (w / cols) * c + 16 * s, cx1 = x + (w / cols) * (c + 1) - 16 * s;
    const yy = y + fs * 3.2 + r * fs * 1.75;
    if (yy > y + h - fs * 0.6) return;
    g.textAlign = 'left';
    g.fillStyle = css('#f4f4ee', 0.88);
    g.fillText(name, cx0, yy);
    g.textAlign = 'right';
    g.fillStyle = css('#ffb0b0', 0.85);
    g.fillText(price, cx1, yy);
  });
  // a chalk-drawn steaming cup in the corner
  const cx = x + w - 30 * s, cy = y + 26 * s;
  g.strokeStyle = css('#ffffff', 0.7);
  g.lineWidth = 1.5 * s;
  g.strokeRect(cx - 10 * s, cy, 18 * s, 12 * s);
  g.beginPath();
  g.arc(cx + 10 * s, cy + 6 * s, 4 * s, -Math.PI / 2, Math.PI / 2);
  g.moveTo(cx - 4 * s, cy - 3 * s);
  g.quadraticCurveTo(cx - 8 * s, cy - 8 * s, cx - 3 * s, cy - 14 * s);
  g.moveTo(cx + 2 * s, cy - 3 * s);
  g.quadraticCurveTo(cx - 2 * s, cy - 8 * s, cx + 3 * s, cy - 14 * s);
  g.stroke();
}

function drawFloor(g, env, st) {
  const { W, H, s, cx } = env;
  const { vy, floorY } = st;
  const Zf = 10;
  const f = (floorY - vy) * Zf;
  const tile = 64 * s;
  const Tw = tile / (floorY - vy);
  const Zmin = f / (H - vy + 1);
  const proj = (X, Z) => [cx + (f * X) / Z, vy + f / Z];
  const xr = ((W / 2) * Zf) / f + Tw; // widest at the far row
  let row = 0;
  for (let Z = Zf; Z > Zmin - Tw; Z -= Tw, row++) {
    const Z1 = Math.max(Zmin * 0.9, Z - Tw);
    let col = Math.floor(-xr / Tw);
    for (let X = col * Tw; X < xr; X += Tw, col++) {
      const a = proj(X, Z), b = proj(X + Tw, Z), c = proj(X + Tw, Z1), d = proj(X, Z1);
      g.fillStyle = css((col + row) % 2 ? '#1e1a18' : '#efe6d6');
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.lineTo(c[0], c[1]);
      g.lineTo(d[0], d[1]);
      g.closePath();
      g.fill();
    }
  }
  // gloss: reflection of the window light and warm room tone
  g.fillStyle = linear(g, 0, floorY, 0, H, [[0, '#3a1a08', 0.45], [0.4, '#6a3a18', 0.2], [1, '#1a0a04', 0.55]]);
  g.fillRect(0, floorY, W, H - floorY);
  const w = st.win;
  g.fillStyle = radial(g, w.x + w.w * 0.8, floorY + 60 * s, 0, 360 * s, [[0, '#fff0d0', 0.3], [1, '#fff0d0', 0]]);
  g.fillRect(0, floorY, W, H - floorY);
}

function drawCounter(g, env, st) {
  const { H, s, rng } = env;
  const { counterTop, floorY, counter, machine } = st;
  const x0 = counter.x0, x1 = counter.x1;
  const front = counterTop + 26 * s, bottom = floorY + 40 * s;
  // shadow on the floor
  g.fillStyle = css('#000000', 0.35);
  g.fillRect(x0 - 10 * s, bottom - 4 * s, x1 - x0 + 20 * s, 18 * s);
  // front: wood panelling with tile inlay strip
  g.fillStyle = linear(g, 0, front, 0, bottom, [[0, '#7a4a2a'], [1, '#3e2314']]);
  g.fillRect(x0, front, x1 - x0, bottom - front);
  for (let x = x0 + 14 * s; x < x1 - 60 * s; x += 120 * s) {
    g.strokeStyle = css('#2a160c', 0.8);
    g.lineWidth = 2 * s;
    g.strokeRect(x, front + 40 * s, 100 * s, bottom - front - 54 * s);
    g.strokeStyle = css('#a8744a', 0.5);
    g.strokeRect(x + 2 * s, front + 42 * s, 100 * s, bottom - front - 54 * s);
  }
  const ts = 22 * s;
  for (let x = x0; x < x1; x += ts) drawTalavera(g, x, front + 8 * s, ts, (x / ts) | 0, s);
  // marble top: visible surface + edge
  g.fillStyle = linear(g, 0, counterTop, 0, front, [[0, '#f2ece2'], [1, '#d8d0c4']]);
  g.fillRect(x0 - 12 * s, counterTop, x1 - x0 + 24 * s, front - counterTop - 8 * s);
  g.strokeStyle = css('#b8aea0', 0.5);
  g.lineWidth = s;
  for (let i = 0; i < 18; i++) {
    const x = rng.range(x0, x1);
    g.beginPath();
    g.moveTo(x, counterTop + 2 * s);
    g.quadraticCurveTo(x + 30 * s, counterTop + 10 * s, x + 60 * s, front - 10 * s);
    g.stroke();
  }
  g.fillStyle = css('#c8beb0');
  g.fillRect(x0 - 12 * s, front - 8 * s, x1 - x0 + 24 * s, 10 * s);
  // things on the counter
  drawEspressoMachine(g, machine.x, counterTop + 10 * s, s, env);
  // cake stand with glass dome
  const cx = machine.x - 220 * s, cy = counterTop + 12 * s;
  if (cx > x0 + 40 * s) {
    g.fillStyle = css('#e8e0d0');
    g.fillRect(cx - 3 * s, cy - 18 * s, 6 * s, 18 * s);
    g.fillRect(cx - 50 * s, cy - 22 * s, 100 * s, 5 * s);
    for (let k = 0; k < 5; k++) {
      g.fillStyle = css(k % 2 ? '#e8b060' : '#d89040');
      g.beginPath();
      g.ellipse(cx - 34 * s + k * 17 * s, cy - 30 * s, 9 * s, 7 * s, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = css('#c8302a');
      g.fillRect(cx - 37 * s + k * 17 * s, cy - 35 * s, 6 * s, 3 * s);
    }
    g.fillStyle = css('#e8f4ff', 0.25);
    g.beginPath();
    g.ellipse(cx, cy - 22 * s, 52 * s, 60 * s, 0, Math.PI, 0);
    g.fill();
    g.strokeStyle = css('#ffffff', 0.6);
    g.lineWidth = 1.5 * s;
    g.stroke();
    g.fillStyle = css('#ffffff', 0.5);
    g.fillRect(cx - 30 * s, cy - 70 * s, 4 * s, 34 * s);
  }
  // cups and saucers lined up
  for (let k = 0; k < 4; k++) {
    const ux = machine.x + 130 * s + k * 42 * s;
    if (ux > x1 - 20 * s) break;
    drawCup(g, ux, counterTop + 14 * s, s);
  }
  void H;
}

function drawCup(g, x, y, s) {
  g.fillStyle = css('#f4f0ea');
  g.beginPath();
  g.ellipse(x, y, 17 * s, 4 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(x - 10 * s, y - 18 * s);
  g.lineTo(x + 10 * s, y - 18 * s);
  g.quadraticCurveTo(x + 10 * s, y - 2 * s, x, y - 2 * s);
  g.quadraticCurveTo(x - 10 * s, y - 2 * s, x - 10 * s, y - 18 * s);
  g.fill();
  g.strokeStyle = css('#f4f0ea');
  g.lineWidth = 2.5 * s;
  g.beginPath();
  g.arc(x + 11 * s, y - 11 * s, 4.5 * s, -1.2, 1.2);
  g.stroke();
  g.fillStyle = css('#3a1e0e');
  g.beginPath();
  g.ellipse(x, y - 18 * s, 9 * s, 2.5 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#000000', 0.12);
  g.fillRect(x + 2 * s, y - 16 * s, 8 * s, 12 * s);
}

/** Two-group chrome lever espresso machine with gauge. */
function drawEspressoMachine(g, x, y, s, env) {
  const w = 200 * s, h = 128 * s;
  const chrome = (x0, x1) => linear(g, x0, 0, x1, 0, [[0, '#5a6068'], [0.15, '#f4f8fc'], [0.35, '#a8b0b8'], [0.6, '#ffffff'], [0.8, '#8a9098'], [1, '#4a5058']]);
  // shadow
  g.fillStyle = css('#000000', 0.3);
  g.beginPath();
  g.ellipse(x + 10 * s, y, w * 0.55, 8 * s, 0, 0, Math.PI * 2);
  g.fill();
  // body
  g.fillStyle = chrome(x - w / 2, x + w / 2);
  roundRect(g, x - w / 2, y - h, w, h, 12 * s);
  g.fill();
  // red enamel panel
  g.fillStyle = linear(g, 0, y - h * 0.8, 0, y - h * 0.4, [[0, '#e0483a'], [1, '#9a2018']]);
  roundRect(g, x - w * 0.42, y - h * 0.82, w * 0.84, h * 0.36, 8 * s);
  g.fill();
  g.fillStyle = css('#ffe8a0');
  g.font = `italic 700 ${15 * s}px Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Caliente', x, y - h * 0.64);
  // gauge
  g.fillStyle = chrome(x - 16 * s, x + 16 * s);
  g.beginPath();
  g.arc(x, y - h * 0.95 + 6 * s, 15 * s, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#fbf8ee');
  g.beginPath();
  g.arc(x, y - h * 0.95 + 6 * s, 11 * s, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = css('#c8302a');
  g.lineWidth = 1.5 * s;
  g.beginPath();
  g.moveTo(x, y - h * 0.95 + 6 * s);
  g.lineTo(x + 7 * s, y - h * 0.95);
  g.stroke();
  // top dome + cup warmer
  g.fillStyle = chrome(x - w * 0.4, x + w * 0.4);
  g.beginPath();
  g.ellipse(x, y - h, w * 0.4, 22 * s, 0, Math.PI, 0);
  g.fill();
  for (let k = 0; k < 4; k++) drawCup(g, x - 48 * s + k * 32 * s, y - h - 2 * s, s * 0.7);
  // group heads + portafilters with wooden handles
  for (const d of [-1, 1]) {
    const gx = x + d * w * 0.24, gy = y - h * 0.3;
    g.fillStyle = chrome(gx - 16 * s, gx + 16 * s);
    g.fillRect(gx - 14 * s, gy, 28 * s, 22 * s);
    g.fillRect(gx - 18 * s, gy + 20 * s, 36 * s, 8 * s);
    g.fillStyle = css('#2a160c');
    roundRect(g, gx + d * 14 * s - (d < 0 ? 46 * s : 0), gy + 20 * s, 46 * s, 8 * s, 4 * s);
    g.fill();
    // lever
    g.strokeStyle = chrome(gx - 4 * s, gx + 4 * s);
    g.lineWidth = 5 * s;
    g.beginPath();
    g.moveTo(gx, gy);
    g.lineTo(gx + d * 6 * s, gy - h * 0.62);
    g.stroke();
    g.fillStyle = css('#2a160c');
    g.beginPath();
    g.ellipse(gx + d * 6 * s, gy - h * 0.62, 7 * s, 10 * s, 0, 0, Math.PI * 2);
    g.fill();
  }
  // steam wand
  g.strokeStyle = chrome(x + w / 2, x + w / 2 + 10 * s);
  g.lineWidth = 4 * s;
  g.beginPath();
  g.moveTo(x + w / 2 - 4 * s, y - h * 0.5);
  g.quadraticCurveTo(x + w / 2 + 18 * s, y - h * 0.45, x + w / 2 + 14 * s, y - h * 0.12);
  g.stroke();
  // drip tray
  g.fillStyle = css('#3a3e44');
  g.fillRect(x - w * 0.45, y - 12 * s, w * 0.9, 10 * s);
  // highlights
  g.fillStyle = css('#ffffff', 0.4);
  g.fillRect(x - w * 0.38, y - h + 8 * s, 4 * s, h * 0.6);
  void env;
}

function drawMonstera(g, x, y, r, rng, s) {
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i / 8 - 0.5) * 2.4 + rng.range(-0.1, 0.1);
    const len = r * rng.range(0.9, 1.4);
    const lx = x + Math.cos(a) * len, ly = y - r * 0.9 + Math.sin(a) * len * 0.8;
    g.strokeStyle = css('#3a6a2a');
    g.lineWidth = 2.5 * s;
    g.beginPath();
    g.moveTo(x, y - r * 0.6);
    g.quadraticCurveTo(x + Math.cos(a) * len * 0.3, ly - 20 * s, lx, ly);
    g.stroke();
    // split leaf
    const lr = r * rng.range(0.35, 0.5);
    g.save();
    g.translate(lx, ly);
    g.rotate(a + Math.PI / 2);
    g.fillStyle = css(mix('#2f7a35', '#1a4a20', rng() * 0.6));
    g.beginPath();
    g.ellipse(0, -lr * 0.2, lr * 0.85, lr, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = css('#6a3f24', 0.0);
    g.fillStyle = css('#d48a44');
    // fenestrations (slits)
    g.globalCompositeOperation = 'destination-out';
    for (let k = -2; k <= 2; k++) {
      if (!k) continue;
      g.beginPath();
      g.ellipse(Math.sign(k) * lr * 0.55, -lr * 0.2 + k * lr * 0.25, lr * 0.32, lr * 0.05, Math.sign(k) * 0.3, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = css('#8ac060', 0.6);
    g.lineWidth = 1.2 * s;
    g.beginPath();
    g.moveTo(0, lr * 0.8);
    g.lineTo(0, -lr * 1.1);
    g.stroke();
    g.restore();
  }
  g.fillStyle = linear(g, x - r * 0.45, 0, x + r * 0.45, 0, [[0, '#f0e0c8'], [1, '#a89070']]);
  g.beginPath();
  g.moveTo(x - r * 0.45, y - r * 0.6);
  g.lineTo(x + r * 0.45, y - r * 0.6);
  g.lineTo(x + r * 0.35, y);
  g.lineTo(x - r * 0.35, y);
  g.fill();
}

function drawBistroTable(g, x, y, r, rng, s) {
  // iron base
  g.fillStyle = css('#1a1a1a');
  g.fillRect(x - 4 * s, y - r * 0.9, 8 * s, r * 0.9);
  g.beginPath();
  g.ellipse(x, y, r * 0.35, r * 0.06, 0, 0, Math.PI * 2);
  g.fill();
  // marble top
  g.fillStyle = css('#6a6058');
  g.beginPath();
  g.ellipse(x, y - r * 0.9 + 5 * s, r * 0.8, r * 0.2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = linear(g, x - r, 0, x + r, 0, [[0, '#f8f4ec'], [1, '#c8c0b4']]);
  g.beginPath();
  g.ellipse(x, y - r * 0.9, r * 0.8, r * 0.2, 0, 0, Math.PI * 2);
  g.fill();
  drawCup(g, x + rng.range(-20, 20) * s, y - r * 0.9 + 4 * s, s * 1.3);
}
