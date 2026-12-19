// Small Latin American town plaza at dusk.
// back = dusk sky, mountains, colourful houses, church with bell tower,
// paved plaza, kiosk (bandstand), trees, benches, lamp posts;
// mid = strolling people, dogs, cyclists;
// top = street lamps flickering on, kiosk lights, papel picado bunting, swallows, stars.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, drawCloud, drawFoliage, drawPerson, drawDog,
  drawCyclist, ridge, catenary, floorQuads, fillQuad, roundRect,
} from './kit.js';

const HOUSE = ['#e8a23a', '#d8584a', '#3a9a9a', '#e86a8a', '#7ab04a', '#4a7ac8', '#f2c84a', '#b86ad0', '#f08a4a'];
const FLAGS = ['#ff3a6a', '#ffb02a', '#3ad0b0', '#7a5aff', '#ff6a2a', '#2ab0ff', '#b0e02a'];

export default {
  id: 'small_city',
  name: { en: 'Town Plaza', sv: 'Småstadstorget' },
  mood: 'dusk',
  vignette: 0.6,

  setup(env) {
    const { W, H, s, rng, cx } = env;
    const portrait = H > W;
    const hy = Math.round(H * (portrait ? 0.45 : 0.52));
    const st = { portrait, hy, ey: hy - 150 * s };
    st.church = { x: cx - Math.min(W * (portrait ? 0.18 : 0.27), 520 * s), w: 230 * s };
    st.kiosk = { x: cx + (portrait ? 0 : Math.min(W * 0.06, 120 * s)), y: hy + 70 * s, r: 120 * s };
    // street lamps along the back of the plaza and two big ones in front
    st.lamps = [];
    for (let i = -4; i <= 4; i++) {
      const x = cx + i * 260 * s;
      if (x < -50 * s || x > W + 50 * s) continue;
      st.lamps.push({ x, base: hy + 36 * s, h: 150 * s, on: 0.6 + Math.abs(i) * 0.7 + rng() * 0.8, ph: rng() * 6 });
    }
    for (const side of [-1, 1]) st.lamps.push({ x: cx + side * Math.min(W * 0.45, 820 * s), base: H - 20 * s, h: 400 * s, on: 2.5 + rng() * 1.5, ph: rng() * 6, front: true });
    // strollers, dogs, cyclists on lanes across the plaza
    st.walkers = [];
    for (let i = 0; i < Math.round((portrait ? 6 : 11) * Math.max(0.6, env.pm)); i++) st.walkers.push(newWalker(env, st, rng, true));
    // bunting strings
    st.strings = [];
    const n = 2;
    for (let i = 0; i < n; i++) {
      const y0 = (30 + i * 70) * s, y1 = (50 + i * 45) * s;
      const pts = catenary(-20 * s, y0, W + 20 * s, y1, (70 + i * 40) * s, Math.max(8, Math.round(W / (58 * s))));
      st.strings.push(pts.map((p, k) => ({ p, c: FLAGS[(k + i * 3) % FLAGS.length], ph: rng() * 6 })));
    }
    st.swallows = [];
    for (let i = 0; i < 6; i++) st.swallows.push({ x: rng() * W, y: rng.range(0.15, 0.45) * hy, a: rng() * 6, v: rng.range(140, 220) * s, turn: rng.range(-1.2, 1.2) });
    st.stars = [];
    for (let i = 0; i < 70; i++) st.stars.push({ x: rng() * W, y: rng() * hy * 0.45, r: rng.range(0.5, 1.4) * s, ph: rng() * 6 });
    return st;
  },

  bake(g, env, st) {
    const { W, H, s, rng, cx } = env;
    const { hy } = st;
    // dusk sky
    g.fillStyle = linear(g, 0, 0, 0, hy, [[0, '#1a1a4a'], [0.35, '#4a3a8a'], [0.62, '#c85a8a'], [0.82, '#ff8a5a'], [1, '#ffc070']]);
    g.fillRect(0, 0, W, hy + 2);
    glow(g, cx + W * 0.1, hy - 20 * s, 600 * s, '#ff9050', 0.4);
    // moon
    const mx = cx + Math.min(W * 0.36, 640 * s), my = hy * 0.22;
    glow(g, mx, my, 90 * s, '#ffe8d0', 0.35);
    g.fillStyle = css('#fff4e0');
    g.beginPath();
    g.arc(mx, my, 18 * s, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css('#4a3a8a');
    g.beginPath();
    g.arc(mx + 8 * s, my - 4 * s, 16 * s, 0, Math.PI * 2);
    g.fill();
    // streaky sunset clouds
    for (let i = 0; i < 7; i++) {
      const x = rng() * W, y = hy * rng.range(0.45, 0.8), w = rng.range(180, 420) * s;
      g.save();
      g.globalAlpha = 0.75;
      drawCloud(g, x, y, w, w * 0.12, rng, { light: '#ffb88a', mid: '#d86a8a', shade: '#7a4a8a', highlight: '#ffd0a0', lightDir: 0 });
      g.restore();
    }
    // mountains in layers with haze
    ridge(g, -10, W + 10, hy - 80 * s, 200 * s, rng, linear(g, 0, hy - 280 * s, 0, hy, [[0, '#6a4a9a'], [1, '#b86a9a']]), hy + 2, 1);
    ridge(g, -10, W + 10, hy - 40 * s, 140 * s, rng, linear(g, 0, hy - 180 * s, 0, hy, [[0, '#4a3a7a'], [1, '#8a4a7a']]), hy + 2, 0.8);
    g.fillStyle = linear(g, 0, hy - 140 * s, 0, hy, [[0, '#ff9a7a', 0], [1, '#ff9a7a', 0.35]]);
    g.fillRect(0, hy - 140 * s, W, 140 * s);
    // houses along the back of the plaza
    let x = -rng.range(0, 80) * s;
    const churchX0 = st.church.x - st.church.w / 2 - 70 * s, churchX1 = st.church.x + st.church.w / 2 + 90 * s;
    while (x < W) {
      const w = rng.range(120, 200) * s;
      if (x + w > churchX0 && x < churchX1) { x = churchX1; continue; }
      drawHouse(g, x, hy + 20 * s, w, rng.range(110, 190) * s, rng.pick(HOUSE), rng, s);
      x += w;
    }
    // church with bell tower
    drawChurch(g, env, st);
    // plaza pavement
    g.fillStyle = css('#8a6a6a');
    g.fillRect(0, hy + 18 * s, W, H);
    floorQuads(W, H, cx, st.ey, hy + 20 * s, 90 * s, (q, c, r) => {
      const v = ((c * 7 + r * 13) % 5) / 5;
      g.fillStyle = css(mix((c + r) % 2 ? '#b89088' : '#a07a78', '#6a4a5a', v * 0.25));
      fillQuad(g, q);
    });
    // decorative pattern: lighter band around the kiosk
    const k = st.kiosk;
    g.strokeStyle = css('#e8c8b0', 0.45);
    g.lineWidth = 6 * s;
    for (const rr of [1.9, 2.6]) {
      g.beginPath();
      g.ellipse(k.x, k.y + 10 * s, k.r * rr, k.r * rr * 0.26, 0, 0, Math.PI * 2);
      g.stroke();
    }
    // sunset glow reflected on the paving, darker in front
    g.fillStyle = linear(g, 0, hy, 0, H, [[0, '#ffa07a', 0.25], [0.4, '#4a2a5a', 0.1], [1, '#1a1030', 0.55]]);
    g.fillRect(0, hy + 18 * s, W, H);
    // trees, benches along the back of the plaza
    for (let i = -6; i <= 6; i++) {
      const tx = cx + i * 260 * s + 130 * s;
      if (tx < -100 * s || tx > W + 100 * s) continue;
      if (Math.abs(tx - k.x) < k.r * 1.2) continue;
      drawTree(g, tx, hy + 40 * s, 90 * s, rng, s);
      drawBench(g, tx + 70 * s, hy + 52 * s, 60 * s, s);
    }
    // kiosk (bandstand)
    drawKiosk(g, env, st);
    // lamp posts (light is animated on top)
    for (const l of st.lamps) if (!l.front) drawLampPost(g, l.x, l.base, l.h, s);
    env.grade(g);
  },

  // the two big lamp posts stand in front of the strollers
  bakeFront(g, env, st) {
    for (const l of st.lamps) if (l.front) drawLampPost(g, l.x, l.base, l.h, env.s);
    env.grade(g);
  },

  update(dt, env, st) {
    const { W, s, rng } = env;
    for (const w of st.walkers) {
      w.x += w.v * dt;
      w.ph += dt * w.cad;
      if (w.x < -80 * s || w.x > W + 80 * s) Object.assign(w, newWalker(env, st, rng, false));
    }
    for (const b of st.swallows) {
      b.turn += (rng() - 0.5) * dt * 3;
      b.turn = Math.max(-1.6, Math.min(1.6, b.turn));
      b.a += b.turn * dt;
      b.x += Math.cos(b.a) * b.v * dt;
      b.y += Math.sin(b.a) * b.v * dt * 0.6;
      if (b.y < 20 * s) b.a = Math.abs(b.a) % Math.PI;
      if (b.y > st.hy * 0.6) b.a = -Math.abs(b.a);
      if (b.x < -40 * s) b.x = W + 30 * s;
      if (b.x > W + 40 * s) b.x = -30 * s;
    }
  },

  drawMid(g, env, st) {
    const list = st.walkers.slice().sort((a, b) => a.y - b.y);
    for (const w of list) {
      if (w.kind === 'dog') drawDog(g, w.x, w.y, w.h, w.ph, w.look.body, w.look.dir);
      else if (w.kind === 'bike') drawCyclist(g, w.x, w.y, w.h, w.ph, w.look);
      else drawPerson(g, w.x, w.y, w.h, w.ph, 1, w.look);
    }
  },

  drawTop(g, env, st) {
    const { s, t } = env;
    // stars appear as the sky darkens
    for (const st2 of st.stars) {
      const a = (0.4 + 0.6 * Math.abs(Math.sin(t * 0.8 + st2.ph))) * (env.night ? 1 : 0.6);
      g.fillStyle = css('#ffffff', a);
      g.fillRect(st2.x, st2.y, st2.r, st2.r);
    }
    // street lamps flicker on one after another, then glow steadily
    for (const l of st.lamps) {
      const since = t - l.on;
      if (since < 0) continue;
      let k = since < 0.6 ? (Math.sin(since * 60 + l.ph) > 0 ? 0.8 : 0.1) : Math.min(1, 0.85 + since * 0.1);
      k *= 0.94 + 0.06 * Math.sin(t * 9 + l.ph);
      const gx = l.x, gy = l.base - l.h - 6 * s * (l.h / (150 * s));
      const sc = l.h / (150 * s);
      glow(g, gx, gy, 120 * s * sc * k, '#ffc060', 0.55 * k);
      glow(g, gx, gy, 14 * s * sc, '#fff4d0', k, true);
      glowEllipse(g, gx, l.base, 80 * s * sc, 16 * s * sc, '#ffb050', 0.3 * k);
    }
    // kiosk light string twinkles
    const kk = st.kiosk;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      if (Math.sin(a) < -0.1) continue;
      const x = kk.x + Math.cos(a) * kk.r * 1.05, y = kk.y - 150 * s + Math.sin(a) * kk.r * 0.22;
      glow(g, x, y, 10 * s * (0.8 + 0.2 * Math.sin(t * 4 + i)), FLAGS[i % FLAGS.length], 0.9, true);
    }
    // swallows
    for (const b of st.swallows) drawSwallow(g, b.x, b.y, 16 * s, b.a, t * 18 + b.x * 0.01, env.nc('#1a1020'));
    // papel picado bunting
    for (const str of st.strings) {
      g.strokeStyle = css('#2a1a2a', 0.8);
      g.lineWidth = 1.2 * s;
      g.beginPath();
      str.forEach((f, i) => (i ? g.lineTo(f.p[0], f.p[1]) : g.moveTo(f.p[0], f.p[1])));
      g.stroke();
      for (let i = 0; i < str.length - 1; i++) {
        const f = str[i];
        const sw = Math.sin(t * 2.2 + f.ph) * 0.18 + Math.sin(t * 5 + f.ph) * 0.05;
        drawPicado(g, f.p[0] - 12 * s, f.p[1], 24 * s, 30 * s, sw, env.nc(f.c), s);
      }
    }
  },
};

function newWalker(env, st, rng, anywhere) {
  const { W, s } = env;
  const dir = rng.sign();
  const depth = rng();
  const y = st.hy + 50 * s + depth * 110 * s;
  const sc = 0.55 + depth * 0.45;
  const r = rng();
  const kind = r < 0.15 ? 'dog' : r < 0.3 ? 'bike' : 'person';
  const look = {
    dir,
    body: env.nc(kind === 'dog' ? rng.pick(['#3a2a20', '#c8a070', '#1a1a1a', '#8a5a3a']) : rng.pick(['#d8443a', '#2f6aa0', '#f2c45a', '#3a8a6a', '#f4f0e8', '#8a3a8a', '#e87a3a'])),
    legs: env.nc(rng.pick(['#2a3a5a', '#3a3a3a', '#e8e0d0', '#5a3a2a'])),
    skin: env.nc(rng.pick(['#c68a5a', '#8a5a3a', '#e8b890', '#a86a40'])),
    hair: env.nc(rng.pick(['#1a1210', '#3a2418'])),
    frame: env.nc(rng.pick(['#c8302a', '#2a6aa8', '#2a2a2a'])),
    dress: rng() < 0.35, long: rng() < 0.4, hat: rng() < 0.35 ? env.nc(rng.pick(['#e8dcb0', '#3a2a1a'])) : null,
  };
  const base = kind === 'dog' ? 46 : kind === 'bike' ? 120 : 125;
  const speed = kind === 'bike' ? rng.range(70, 110) : kind === 'dog' ? rng.range(50, 80) : rng.range(22, 38);
  return {
    kind, look, y, h: base * s * sc,
    x: anywhere ? rng() * W : dir > 0 ? -70 * s : W + 70 * s,
    v: dir * speed * s * sc, ph: rng() * 6, cad: kind === 'bike' ? 6 : kind === 'dog' ? 10 : rng.range(4.5, 6),
  };
}

function drawHouse(g, x, base, w, h, color, rng, s) {
  const top = base - h;
  const c = mix(color, '#6a4a8a', 0.28); // dusk tint
  g.fillStyle = linear(g, 0, top, 0, base, [[0, lighten(c, 0.08)], [1, darken(c, 0.2)]]);
  g.fillRect(x, top, w + 1, h);
  // sunset rim from behind
  g.fillStyle = css('#ffb070', 0.35);
  g.fillRect(x, top, w + 1, 4 * s);
  const roof = rng.int(0, 2);
  if (roof === 0) {
    // terracotta tile roof
    g.fillStyle = css('#8a3a2a');
    g.beginPath();
    g.moveTo(x - 6 * s, top + 4 * s);
    g.lineTo(x + w * 0.15, top - 26 * s);
    g.lineTo(x + w * 0.85, top - 26 * s);
    g.lineTo(x + w + 6 * s, top + 4 * s);
    g.fill();
    g.strokeStyle = css('#5a2418', 0.7);
    g.lineWidth = s;
    for (let yy = top - 22 * s; yy < top + 4 * s; yy += 6 * s) {
      g.beginPath();
      g.moveTo(x, yy);
      g.lineTo(x + w, yy);
      g.stroke();
    }
  } else if (roof === 1) {
    // parapet with cornice
    g.fillStyle = css(lighten(c, 0.15));
    g.fillRect(x - 3 * s, top - 14 * s, w + 6 * s, 10 * s);
    g.fillRect(x + w * 0.35, top - 30 * s, w * 0.3, 18 * s);
  }
  // doors and windows with warm interior light
  const floors = h > 150 * s ? 2 : 1;
  const n = Math.max(2, Math.round(w / (60 * s)));
  for (let f = 0; f < floors; f++) {
    const wy = base - 70 * s - f * 70 * s;
    for (let i = 0; i < n; i++) {
      const wx = x + (w / n) * (i + 0.5) - 12 * s;
      const lit = rng() < 0.55;
      const isDoor = f === 0 && i === (n >> 1);
      const wh = isDoor ? 60 * s : 40 * s;
      const yy = isDoor ? base - 60 * s : wy;
      g.fillStyle = css(lit ? '#ffc060' : '#2a1a30');
      roundRect(g, wx, yy, 24 * s, wh, isDoor ? 12 * s : 3 * s);
      g.fill();
      if (lit) glow(g, wx + 12 * s, yy + wh / 2, 34 * s, '#ffa040', 0.35);
      g.fillStyle = css(darken(color, 0.45));
      if (!isDoor) {
        g.fillRect(wx - 5 * s, yy, 5 * s, wh);
        g.fillRect(wx + 24 * s, yy, 5 * s, wh);
        // wrought-iron window grille
        g.strokeStyle = css('#1a1018', 0.8);
        g.lineWidth = 1.2 * s;
        for (let k = 1; k < 4; k++) {
          g.beginPath();
          g.moveTo(wx + k * 6 * s, yy);
          g.lineTo(wx + k * 6 * s, yy + wh);
          g.stroke();
        }
      }
    }
  }
}

function drawChurch(g, env, st) {
  const { s } = env;
  const { hy } = st;
  const { x, w } = st.church;
  const base = hy + 22 * s;
  const fh = 270 * s, top = base - fh;
  const wall = mix('#f2d27a', '#7a5a9a', 0.22), trim = mix('#fff4e0', '#8a6aa0', 0.18);
  // nave roof behind + dome
  g.fillStyle = css(mix('#c8783a', '#6a4a8a', 0.3));
  g.beginPath();
  g.ellipse(x - w * 0.1, top + 20 * s, 70 * s, 80 * s, 0, Math.PI, 0);
  g.fill();
  g.fillStyle = css(trim);
  g.fillRect(x - w * 0.1 - 6 * s, top - 75 * s, 12 * s, 20 * s);
  // main facade with curved baroque gable
  g.fillStyle = linear(g, 0, top, 0, base, [[0, lighten(wall, 0.1)], [1, darken(wall, 0.18)]]);
  g.beginPath();
  g.moveTo(x - w / 2, base);
  g.lineTo(x - w / 2, top + 40 * s);
  g.quadraticCurveTo(x - w * 0.3, top + 30 * s, x - w * 0.2, top);
  g.quadraticCurveTo(x, top - 50 * s, x + w * 0.2, top);
  g.quadraticCurveTo(x + w * 0.3, top + 30 * s, x + w / 2, top + 40 * s);
  g.lineTo(x + w / 2, base);
  g.fill();
  g.strokeStyle = css(trim);
  g.lineWidth = 5 * s;
  g.stroke();
  // pilasters and cornices
  g.fillStyle = css(trim);
  for (const f of [-0.45, -0.18, 0.18, 0.45]) g.fillRect(x + f * w - 6 * s, top + 40 * s, 12 * s, fh - 40 * s);
  g.fillRect(x - w / 2 - 6 * s, top + 120 * s, w + 12 * s, 8 * s);
  // door + rose window + niche
  g.fillStyle = css('#3a2418');
  roundRect(g, x - 26 * s, base - 90 * s, 52 * s, 90 * s, 26 * s);
  g.fill();
  g.strokeStyle = css(trim);
  g.lineWidth = 4 * s;
  g.stroke();
  g.fillStyle = css('#ffb050');
  g.beginPath();
  g.arc(x, top + 75 * s, 22 * s, 0, Math.PI * 2);
  g.fill();
  glow(g, x, top + 75 * s, 50 * s, '#ffa040', 0.5);
  g.strokeStyle = css('#5a3a2a');
  g.lineWidth = 2 * s;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(x, top + 75 * s);
    g.lineTo(x + Math.cos(a) * 22 * s, top + 75 * s + Math.sin(a) * 22 * s);
    g.stroke();
  }
  // cross on the gable
  g.fillStyle = css(trim);
  g.fillRect(x - 2.5 * s, top - 62 * s, 5 * s, 26 * s);
  g.fillRect(x - 9 * s, top - 55 * s, 18 * s, 5 * s);
  // bell tower on the right
  const tx = x + w / 2 + 40 * s, tw = 74 * s;
  const levels = [[base, 230 * s], [base - 230 * s, 90 * s], [base - 320 * s, 76 * s]];
  levels.forEach(([b, h], i) => {
    const ww = tw * (1 - i * 0.14);
    g.fillStyle = linear(g, tx - ww / 2, 0, tx + ww / 2, 0, [[0, lighten(wall, 0.12)], [0.6, wall], [1, darken(wall, 0.25)]]);
    g.fillRect(tx - ww / 2, b - h, ww, h);
    g.fillStyle = css(trim);
    g.fillRect(tx - ww / 2 - 4 * s, b - h - 6 * s, ww + 8 * s, 8 * s);
    if (i > 0) {
      // belfry arch with a bell
      g.fillStyle = css('#2a1a2a');
      roundRect(g, tx - ww * 0.28, b - h + 18 * s, ww * 0.56, h - 26 * s, ww * 0.28);
      g.fill();
      g.fillStyle = css('#c8962a');
      g.beginPath();
      g.moveTo(tx - 10 * s, b - 16 * s);
      g.quadraticCurveTo(tx - 9 * s, b - h + 34 * s, tx, b - h + 30 * s);
      g.quadraticCurveTo(tx + 9 * s, b - h + 34 * s, tx + 10 * s, b - 16 * s);
      g.fill();
    } else {
      // clock
      g.fillStyle = css('#fff8e8');
      g.beginPath();
      g.arc(tx, b - h + 40 * s, 20 * s, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = css('#2a1a1a');
      g.lineWidth = 2 * s;
      g.beginPath();
      g.moveTo(tx, b - h + 40 * s);
      g.lineTo(tx, b - h + 26 * s);
      g.moveTo(tx, b - h + 40 * s);
      g.lineTo(tx + 10 * s, b - h + 44 * s);
      g.stroke();
    }
  });
  // tiled dome cupola + cross
  const cy = base - 396 * s;
  g.fillStyle = linear(g, tx - 30 * s, 0, tx + 30 * s, 0, [[0, '#5ab0b0'], [1, '#1a5a6a']]);
  g.beginPath();
  g.moveTo(tx - 30 * s, cy + 6 * s);
  g.quadraticCurveTo(tx - 30 * s, cy - 40 * s, tx, cy - 52 * s);
  g.quadraticCurveTo(tx + 30 * s, cy - 40 * s, tx + 30 * s, cy + 6 * s);
  g.fill();
  g.fillStyle = css(trim);
  g.fillRect(tx - 2.5 * s, cy - 80 * s, 5 * s, 30 * s);
  g.fillRect(tx - 9 * s, cy - 72 * s, 18 * s, 5 * s);
}

function drawTree(g, x, base, r, rng, s) {
  g.fillStyle = css('#000000', 0.25);
  g.beginPath();
  g.ellipse(x, base, r * 0.8, r * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#3a2418');
  g.fillRect(x - 6 * s, base - r * 1.1, 12 * s, r * 1.1);
  // painted white trunk base, typical in Latin American plazas
  g.fillStyle = css('#e8e0e8');
  g.fillRect(x - 6 * s, base - r * 0.35, 12 * s, r * 0.35);
  drawFoliage(g, x, base - r * 1.55, r, r * 0.72, rng, { dark: '#1a2a2a', mid: '#2a4a3a', light: '#8a7a5a' }, { leaf: 6 * s, max: 700 });
}

function drawBench(g, x, y, w, s) {
  g.fillStyle = css('#1a1418');
  g.fillRect(x - w / 2, y - 18 * s, w, 4 * s);
  g.fillRect(x - w / 2, y - 30 * s, w, 3 * s);
  g.fillRect(x - w / 2, y - 25 * s, w, 3 * s);
  g.fillRect(x - w / 2 + 3 * s, y - 30 * s, 3 * s, 30 * s);
  g.fillRect(x + w / 2 - 6 * s, y - 30 * s, 3 * s, 30 * s);
}

function drawKiosk(g, env, st) {
  const { s } = env;
  const { x, y, r } = st.kiosk;
  const white = '#ece4ee', green = '#2a7a5a';
  // octagonal platform with steps
  g.fillStyle = css('#8a7a8a');
  g.beginPath();
  g.ellipse(x, y + 12 * s, r * 1.15, r * 0.28, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = linear(g, x - r, 0, x + r, 0, [[0, '#d8ccd8'], [1, '#8a7a90']]);
  g.fillRect(x - r * 1.1, y - 20 * s, r * 2.2, 32 * s);
  g.fillStyle = css('#c8bcc8');
  g.beginPath();
  g.ellipse(x, y - 20 * s, r * 1.1, r * 0.26, 0, 0, Math.PI * 2);
  g.fill();
  // columns
  const top = y - 150 * s;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    if (Math.sin(a) < -0.2) continue;
    const cx = x + Math.cos(a) * r * 0.95;
    g.fillStyle = linear(g, cx - 4 * s, 0, cx + 4 * s, 0, [[0, white], [1, '#9a8aa0']]);
    g.fillRect(cx - 4 * s, top, 8 * s, y - 20 * s - top + Math.sin(a) * r * 0.2);
  }
  // railing
  g.strokeStyle = css(white);
  g.lineWidth = 2 * s;
  g.beginPath();
  g.ellipse(x, y - 52 * s, r * 0.97, r * 0.24, 0, 0, Math.PI);
  g.stroke();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI;
    const px = x + Math.cos(a) * r * 0.97, py = y - 52 * s + Math.sin(a) * r * 0.24;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px, py + 30 * s);
    g.stroke();
  }
  // roof: eave band + bell-shaped dome + finial
  g.fillStyle = css(white);
  g.beginPath();
  g.ellipse(x, top, r * 1.12, r * 0.25, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#c8bcc8');
  g.fillRect(x - r * 1.12, top - 4 * s, r * 2.24, 10 * s);
  g.fillStyle = linear(g, x - r, 0, x + r, 0, [[0, '#4aa080'], [0.45, green], [1, '#0e3a2a']]);
  g.beginPath();
  g.moveTo(x - r * 1.1, top - 2 * s);
  g.bezierCurveTo(x - r * 0.9, top - 30 * s, x - r * 0.3, top - 40 * s, x - 6 * s, top - 90 * s);
  g.lineTo(x + 6 * s, top - 90 * s);
  g.bezierCurveTo(x + r * 0.3, top - 40 * s, x + r * 0.9, top - 30 * s, x + r * 1.1, top - 2 * s);
  g.fill();
  // roof ribs
  g.strokeStyle = css('#a8d8c0', 0.5);
  g.lineWidth = 1.5 * s;
  for (const f of [-0.6, -0.25, 0.25, 0.6]) {
    g.beginPath();
    g.moveTo(x + f * r * 1.1, top - 2 * s);
    g.quadraticCurveTo(x + f * r * 0.5, top - 40 * s, x, top - 88 * s);
    g.stroke();
  }
  g.fillStyle = css('#e8c040');
  g.beginPath();
  g.arc(x, top - 96 * s, 7 * s, 0, Math.PI * 2);
  g.fill();
  g.fillRect(x - 1.5 * s, top - 118 * s, 3 * s, 20 * s);
  // shade under the roof
  g.fillStyle = radial(g, x, top + 20 * s, 0, r, [[0, '#2a1a3a', 0.5], [1, '#2a1a3a', 0]]);
  g.fillRect(x - r, top, r * 2, 60 * s);
}

function drawLampPost(g, x, base, h, s) {
  const k = h / (150 * s);
  g.fillStyle = css('#1a141c');
  g.fillRect(x - 3 * s * k, base - h, 6 * s * k, h);
  g.fillRect(x - 8 * s * k, base - 14 * s * k, 16 * s * k, 14 * s * k);
  g.fillRect(x - 6 * s * k, base - h * 0.4, 12 * s * k, 5 * s * k);
  // lantern
  g.beginPath();
  g.moveTo(x - 12 * s * k, base - h - 18 * s * k);
  g.lineTo(x + 12 * s * k, base - h - 18 * s * k);
  g.lineTo(x, base - h - 30 * s * k);
  g.fill();
  g.fillStyle = css('#f4e8c8', 0.85);
  g.beginPath();
  g.moveTo(x - 9 * s * k, base - h - 17 * s * k);
  g.lineTo(x + 9 * s * k, base - h - 17 * s * k);
  g.lineTo(x + 6 * s * k, base - h);
  g.lineTo(x - 6 * s * k, base - h);
  g.fill();
}

function drawPicado(g, x, y, w, h, sway, color, s) {
  g.save();
  g.translate(x, y);
  g.rotate(sway);
  g.transform(1, 0, sway * 0.6, 1, 0, 0); // flutter shear
  g.fillStyle = css(color, 0.92);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(w, 0);
  g.lineTo(w, h * 0.85);
  for (let i = 4; i >= 0; i--) g.quadraticCurveTo(w * (i + 0.5) / 5, h * 1.05, w * i / 5, h * 0.85);
  g.closePath();
  g.fill();
  // cut-out pattern
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.arc(w / 2, h * 0.42, w * 0.16, 0, Math.PI * 2);
  for (const [px, py] of [[0.22, 0.2], [0.78, 0.2], [0.22, 0.65], [0.78, 0.65]]) {
    g.moveTo(w * px + w * 0.06, h * py);
    g.arc(w * px, h * py, w * 0.06, 0, Math.PI * 2);
  }
  g.fill();
  g.restore();
}

function drawSwallow(g, x, y, size, ang, flap, color) {
  const f = Math.sin(flap);
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.fillStyle = css(color);
  g.beginPath();
  g.moveTo(size * 0.5, 0);
  g.quadraticCurveTo(size * 0.1, -size * 0.1, -size * 0.1, -size * (0.6 + f * 0.3));
  g.quadraticCurveTo(-size * 0.05, -size * 0.05, -size * 0.3, -size * 0.06);
  g.lineTo(-size * 0.7, -size * 0.25);
  g.lineTo(-size * 0.4, 0);
  g.lineTo(-size * 0.7, size * 0.25);
  g.lineTo(-size * 0.3, size * 0.06);
  g.quadraticCurveTo(-size * 0.05, size * 0.05, -size * 0.1, size * (0.6 + f * 0.3));
  g.quadraticCurveTo(size * 0.1, size * 0.1, size * 0.5, 0);
  g.fill();
  g.restore();
}
