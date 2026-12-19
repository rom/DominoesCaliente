// Florida garden: seaside backyard on a bright afternoon.
// back = sky, sea, far key with lighthouse, beach; mid = drifting clouds,
// sun glitter, waves, sailboat, pelican; front = dunes, lawn, palmettos,
// hibiscus, wooden deck; top = flamingos, swaying palm crowns, string lights.

import {
  css, mix, lighten, darken, linear, glow, glowEllipse, makeSprite, drawSprite, drawCloud, drawPalmCrown,
  drawTrunk, drawFoliage, drawBird, catenary, strokePts, roundRect,
} from './kit.js';

export default {
  id: 'florida_garden',
  name: { en: 'Florida Garden', sv: 'Floridaträdgård' },
  mood: 'day',
  vignette: 0.42,

  setup(env) {
    const { W, H, s, rng, cx } = env;
    const portrait = H > W;
    const hy = Math.round(H * (portrait ? 0.4 : 0.46));
    const shore = hy + 105 * s;
    const lawn = shore + 42 * s;
    const deck = Math.max(lawn + 120 * s, H * (portrait ? 0.74 : 0.8));
    const st = { portrait, hy, shore, lawn, deck };
    st.sun = { x: W * (portrait ? 0.7 : 0.74), y: hy * 0.32 };

    // palmettos at the sides (the table sits in the middle)
    st.palms = [];
    const half = Math.max(W / 2, 300 * s);
    for (const side of [-1, 1]) {
      const n = portrait ? 1 : 2 + (W / s > 2400 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const x = cx + side * (half * (0.72 + i * 0.22) + rng.range(-20, 20) * s) - side * i * 30 * s;
        const baseY = lawn + rng.range(70, 110) * s + i * 30 * s;
        const topY = Math.max(110 * s, hy - rng.range(230, 330) * s) + i * 40 * s;
        const size = rng.range(160, 195) * s * (1 - i * 0.1);
        st.palms.push({ x, baseY, topY, lean: side * rng.range(10, 45) * s, size, ph: rng() * 6, sp: rng.range(0.6, 0.9) });
      }
    }
    st.palmSprites = st.palms.map((p) =>
      makeSprite(p.size * 2.6, p.size * 2.2, p.size * 1.3, p.size * 0.9, env.dpr, (g) => {
        drawPalmCrown(g, rng, p.size, { leaf: env.nc('#3f8a3a'), light: env.nc('#b4d86a'), dark: env.nc('#1c3f22'), stem: env.nc('#7a9a40') }, { fronds: 17 });
        // coconuts under the crown
        for (let k = 0; k < 4; k++) {
          g.fillStyle = css(env.nc(k % 2 ? '#6a5a2a' : '#8a7a3a'));
          g.beginPath();
          g.arc((k - 1.5) * p.size * 0.06, p.size * 0.07 + (k % 2) * p.size * 0.03, p.size * 0.05, 0, Math.PI * 2);
          g.fill();
        }
      }));

    // string lights between the two inner palms
    const inner = [...st.palms].sort((a, b) => Math.abs(a.x - cx) - Math.abs(b.x - cx));
    const pl = inner.find((p) => p.x < cx), pr = inner.find((p) => p.x > cx);
    st.cable = catenary(pl ? pl.x + pl.lean * 0.7 : -10, (pl ? pl.topY : hy * 0.3) + 60 * s,
      pr ? pr.x + pr.lean * 0.7 : W + 10, (pr ? pr.topY : hy * 0.3) + 60 * s, 90 * s, 60);
    st.bulbs = [];
    for (let i = 2; i < st.cable.length - 1; i += 2) st.bulbs.push({ p: st.cable[i], ph: rng() * 6, c: rng.pick(['#ffd27a', '#ffb35a', '#fff0b0']) });

    // clouds: sprites drifting slowly
    st.clouds = [];
    for (let i = 0; i < (portrait ? 4 : 6); i++) {
      const w = rng.range(200, 420) * s, h = w * rng.range(0.3, 0.42);
      const sp = makeSprite(w * 1.7, h * 2.2, w * 0.85, h * 1.9, env.dpr, (g) =>
        drawCloud(g, 0, 0, w, h, rng, { light: env.nc('#ffffff'), mid: env.nc('#eef3fa'), shade: env.nc('#b8c6dc'), highlight: env.nc('#ffffff'), lightDir: 1 }));
      st.clouds.push({ sp, x: rng() * (W + w) - w / 2, y: rng.range(0.15, 0.75) * hy + h * 0.5, v: rng.range(3, 8) * s, w });
    }
    // sun glitter
    st.glints = [];
    for (let i = 0; i < Math.round(160 * env.pm); i++) {
      const d = Math.pow(rng(), 1.6);
      const y = hy + 2 * s + d * (st.shore - hy - 10 * s);
      const spread = (12 + d * 140) * s;
      st.glints.push({ x: st.sun.x + rng.range(-1, 1) * spread * rng(), y, ph: rng() * 6, sp: rng.range(2, 5), r: (1 + d * 3) * s });
    }
    st.boat = { x: rng() * W, v: 6 * s };
    st.pelican = { x: -100 * s, y: hy * 0.55, v: 55 * s, ph: 0 };
    st.gulls = [0, 1, 2].map(() => ({ x: rng() * W, y: rng.range(0.2, 0.6) * hy, v: rng.range(25, 40) * s * rng.sign(), ph: rng() * 6 }));
    // flamingos on the lawn, kept clear of the middle
    st.flamingos = [];
    const fy = (lawn + deck) / 2;
    const fx = portrait ? [0.1, 0.88] : [0.12, 0.22, 0.8, 0.9];
    fx.forEach((f, i) => st.flamingos.push({
      x: f * W, y: fy + rng.range(-10, 20) * s, h: rng.range(140, 165) * s, dir: f < 0.5 ? 1 : -1,
      lift: i === 1 || (portrait && i === 0), ph: rng() * 10, neck: rng() * 6,
    }));
    st.foamPh = 0;
    return st;
  },

  bake(g, env, st) {
    const { W, H, s, rng } = env;
    const { hy, shore, sun } = st;
    g.fillStyle = linear(g, 0, 0, 0, hy, [[0, '#2f7fd0'], [0.55, '#7fc1ea'], [0.88, '#cfe9f2'], [1, '#fbe9cc']]);
    g.fillRect(0, 0, W, hy + 1);
    glow(g, sun.x, sun.y, 420 * s, '#fff2c0', 0.5);
    glow(g, sun.x, sun.y, 120 * s, '#ffffff', 0.9);
    glow(g, sun.x, sun.y, 36 * s, '#ffffff', 1, true);
    // ocean
    g.fillStyle = linear(g, 0, hy, 0, shore, [[0, '#1d5f9c'], [0.25, '#1e7fae'], [0.7, '#27a8b8'], [1, '#6fd6c8']]);
    g.fillRect(0, hy, W, shore - hy + 2);
    // sky reflection band near the horizon
    g.fillStyle = linear(g, 0, hy, 0, hy + 30 * s, [[0, '#cfe9f2', 0.45], [1, '#cfe9f2', 0]]);
    g.fillRect(0, hy, W, 30 * s);
    // gentle swell lines
    for (let i = 0; i < 70; i++) {
      const d = rng();
      const y = hy + 4 * s + d * d * (shore - hy - 20 * s);
      const len = (20 + d * 140) * s;
      const x = rng() * W;
      g.strokeStyle = css(rng() < 0.5 ? '#0f4f84' : '#8fe0e8', 0.25 + d * 0.2);
      g.lineWidth = (0.6 + d * 1.6) * s;
      g.beginPath();
      g.moveTo(x - len / 2, y);
      g.quadraticCurveTo(x, y - 2 * s * d, x + len / 2, y);
      g.stroke();
    }
    // far key with lighthouse and tiny palms
    const kx = W * (st.portrait ? 0.08 : 0.12), kw = 380 * s;
    g.fillStyle = css('#4d7f78');
    g.beginPath();
    g.moveTo(kx - kw / 2, hy + 1);
    g.quadraticCurveTo(kx, hy - 16 * s, kx + kw / 2, hy + 1);
    g.fill();
    for (let i = 0; i < 9; i++) {
      const px = kx - kw * 0.35 + i * kw * 0.08, py = hy - 8 * s;
      g.strokeStyle = css('#3d6a62');
      g.lineWidth = 1.2 * s;
      g.beginPath();
      g.moveTo(px, py + 6 * s);
      g.lineTo(px + 1 * s, py - 12 * s);
      g.stroke();
      g.fillStyle = css('#3d6a62');
      for (let k = 0; k < 5; k++) {
        const a = Math.PI + (k / 4) * Math.PI;
        g.beginPath();
        g.ellipse(px + 1 * s + Math.cos(a) * 4 * s, py - 12 * s + Math.sin(a) * 2 * s + 2 * s, 4 * s, 1.2 * s, a, 0, Math.PI * 2);
        g.fill();
      }
    }
    const lx = kx + kw * 0.3, ly = hy - 6 * s;
    g.fillStyle = linear(g, lx - 6 * s, 0, lx + 6 * s, 0, [[0, '#ffffff'], [1, '#c9d4dc']]);
    g.beginPath();
    g.moveTo(lx - 6 * s, ly);
    g.lineTo(lx - 4 * s, ly - 46 * s);
    g.lineTo(lx + 4 * s, ly - 46 * s);
    g.lineTo(lx + 6 * s, ly);
    g.fill();
    g.fillStyle = css('#d23b3b');
    for (const b of [0.25, 0.6]) g.fillRect(lx - 5.5 * s, ly - 46 * s * b - 4 * s, 11 * s, 6 * s);
    g.fillStyle = css('#333');
    g.fillRect(lx - 5 * s, ly - 54 * s, 10 * s, 8 * s);
    g.fillStyle = css('#fff3b0');
    g.fillRect(lx - 3 * s, ly - 53 * s, 6 * s, 5 * s);
    // atmospheric haze on the horizon
    g.fillStyle = linear(g, 0, hy - 40 * s, 0, hy + 10 * s, [[0, '#fbe9cc', 0], [1, '#fbe9cc', 0.4]]);
    g.fillRect(0, hy - 40 * s, W, 50 * s);
    // beach
    g.fillStyle = linear(g, 0, shore - 6 * s, 0, st.lawn + 20 * s, [[0, '#d9c49a'], [0.3, '#f1dfb4'], [1, '#e9d2a0']]);
    g.fillRect(0, shore - 6 * s, W, st.lawn - shore + 30 * s);
    g.fillStyle = linear(g, 0, shore - 6 * s, 0, shore + 22 * s, [[0, '#b89c70', 0.8], [1, '#b89c70', 0]]);
    g.fillRect(0, shore - 6 * s, W, 28 * s);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = css(rng() < 0.5 ? '#c9b083' : '#fff3d0', 0.5);
      g.fillRect(rng() * W, rng.range(shore, st.lawn + 20 * s), 1.4 * s, 1.4 * s);
    }
    env.grade(g);
  },

  bakeFront(g, env, st) {
    const { W, H, s, rng, cx } = env;
    const { lawn, deck } = st;
    // dunes with sea oats
    g.fillStyle = linear(g, 0, lawn - 20 * s, 0, lawn + 30 * s, [[0, '#cdb889'], [1, '#8fa75a']]);
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20 * s) g.lineTo(x, lawn - 8 * s - Math.sin(x / (90 * s)) * 8 * s - Math.sin(x / (37 * s)) * 4 * s);
    g.lineTo(W, H);
    g.fill();
    // lawn
    g.fillStyle = linear(g, 0, lawn, 0, deck, [[0, '#7fae4a'], [0.5, '#5f9a3a'], [1, '#3f7a2c']]);
    g.fillRect(0, lawn + 6 * s, W, deck - lawn);
    // mowing stripes
    for (let i = -20; i < 20; i++) {
      if (i % 2) continue;
      const x0 = env.cx + i * 90 * s;
      g.fillStyle = css('#b8e070', 0.08);
      g.beginPath();
      g.moveTo(x0, lawn + 6 * s);
      g.lineTo(x0 + 90 * s, lawn + 6 * s);
      g.lineTo(env.cx + (x0 + 90 * s - env.cx) * 2.2, deck);
      g.lineTo(env.cx + (x0 - env.cx) * 2.2, deck);
      g.fill();
    }
    // grass texture
    for (let i = 0; i < Math.min(9000, (W * (deck - lawn)) / (30 * s * s)); i++) {
      const x = rng() * W, y = rng.range(lawn + 6 * s, deck);
      const d = (y - lawn) / (deck - lawn);
      g.strokeStyle = css(rng() < 0.5 ? '#9cc860' : '#2f6a28', 0.5);
      g.lineWidth = (0.6 + d) * s;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + rng.range(-2, 2) * s, y - (3 + d * 6) * s);
      g.stroke();
    }
    // sea oats along the dune crest
    for (let x = 0; x < W; x += rng.range(6, 16) * s) {
      if (Math.abs(x - cx) < 140 * s && rng() < 0.7) continue;
      const y = lawn - 4 * s - Math.sin(x / (90 * s)) * 8 * s;
      const h = rng.range(26, 60) * s;
      const bend = rng.range(-12, 12) * s;
      g.strokeStyle = css(rng() < 0.5 ? '#b9a45f' : '#8a8a46');
      g.lineWidth = 1.2 * s;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + bend * 0.3, y - h * 0.6, x + bend, y - h);
      g.stroke();
      if (rng() < 0.5) {
        g.fillStyle = css('#d8c27a');
        for (let k = 0; k < 4; k++) {
          g.beginPath();
          g.ellipse(x + bend + k * 1.5 * s, y - h + k * 4 * s, 1.5 * s, 3 * s, 0.4, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    // palm trunks (sabal, criss-cross boots)
    for (const p of st.palms) {
      drawTrunk(g, p.x, p.baseY, p.x + p.lean, p.topY, 30 * s, 18 * s, { light: '#c9b494', mid: '#9a8464', dark: '#5a4a38' }, { bend: -p.lean * 0.5, rings: 1 });
      g.fillStyle = css('#000000', 0.25);
      g.beginPath();
      g.ellipse(p.x - 30 * s, p.baseY, 70 * s, 10 * s, 0, 0, Math.PI * 2);
      g.fill();
    }
    // hibiscus bushes around the palms and lawn edges
    const bushes = [];
    for (const p of st.palms) bushes.push([p.x + rng.range(-60, 60) * s, p.baseY - 30 * s, rng.range(80, 120) * s]);
    for (let x = rng.range(0, 80) * s; x < W; x += rng.range(160, 260) * s) {
      if (Math.abs(x - cx) < 260 * s) continue;
      bushes.push([x, lawn + 26 * s, rng.range(50, 80) * s]);
    }
    bushes.sort((a, b) => a[1] - b[1]);
    for (const [x, y, r] of bushes) {
      drawFoliage(g, x, y, r, r * 0.7, rng, { dark: '#173d1c', mid: '#2f6a2a', light: '#6aa040' }, { leaf: 9 * s, max: 900 });
      const n = Math.round(r / (9 * s));
      for (let k = 0; k < n; k++) {
        const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * 0.85;
        drawHibiscus(g, x + Math.cos(a) * r * d, y + Math.sin(a) * r * 0.7 * d, rng.range(8, 13) * s, rng.pick(['#e8213a', '#ff4f6a', '#ff8a3a', '#f25c9a', '#ffd23a']), rng);
      }
    }
    // wooden deck in perspective
    drawDeck(g, env, st);
    env.grade(g);
  },

  update(dt, env, st) {
    const { W, s, t } = env;
    for (const c of st.clouds) {
      c.x += c.v * dt;
      if (c.x - c.w > W) c.x = -c.w;
    }
    for (const p of st.palms) p.ph += dt * p.sp;
    st.boat.x += st.boat.v * dt;
    if (st.boat.x > W + 60 * s) st.boat.x = -60 * s;
    const pe = st.pelican;
    pe.x += pe.v * dt;
    pe.ph += dt;
    if (pe.x > W + 200 * s) { pe.x = -200 * s; pe.y = st.hy * (0.35 + 0.3 * Math.abs(Math.sin(t))); }
    for (const b of st.gulls) {
      b.x += b.v * dt;
      b.ph += dt * 7;
      if (b.x > W + 30 * s) b.x = -30 * s;
      if (b.x < -30 * s) b.x = W + 30 * s;
    }
  },

  drawMid(g, env, st) {
    const { W, s, t } = env;
    for (const c of st.clouds) drawSprite(g, c.sp, c.x, c.y);
    // sun glitter
    if (!env.night) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (const gl of st.glints) {
        const a = Math.sin(t * gl.sp + gl.ph);
        if (a <= 0.2) continue;
        g.fillStyle = css('#fff8e0', (a - 0.2) * 0.9);
        g.fillRect(gl.x - gl.r * 1.5, gl.y - gl.r * 0.25, gl.r * 3, gl.r * 0.5);
      }
      g.restore();
    } else {
      glowEllipse(g, st.sun.x, (st.hy + st.shore) / 2, 60 * s, (st.shore - st.hy) / 2, '#a0b8ff', 0.2);
    }
    // sailboat
    const bx = st.boat.x, by = st.hy + 10 * s + Math.sin(t * 1.3) * 1 * s;
    drawSailboat(g, bx, by, 46 * s, Math.sin(t * 1.1) * 0.03, env);
    // waves washing up the beach
    const { shore } = st;
    for (let k = 0; k < 3; k++) {
      const ph = (t * 0.18 + k / 3) % 1;
      const y = shore - 26 * s + ph * 34 * s;
      const alpha = Math.sin(ph * Math.PI) * 0.8;
      g.fillStyle = css(env.nc('#bff0ea'), alpha * 0.45);
      g.strokeStyle = css(env.nc('#ffffff'), Math.min(1, alpha * 1.2));
      g.lineWidth = (1.8 + ph * 2) * s;
      g.beginPath();
      for (let x = -20; x <= W + 20; x += 24 * s) {
        const yy = y + Math.sin(x / (70 * s) + k * 2 + t * 0.6) * 4 * s + Math.sin(x / (23 * s) + k) * 1.5 * s;
        if (x <= -20) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.stroke();
      g.lineTo(W + 20, y - 14 * s);
      g.lineTo(-20, y - 14 * s);
      g.closePath();
      g.fill();
    }
    // birds
    for (const b of st.gulls) drawBird(g, b.x, b.y, 16 * s, b.ph, env.nc('#f4f4f4'), Math.sign(b.v));
    drawPelican(g, st.pelican.x, st.pelican.y + Math.sin(t * 0.7) * 8 * s, 120 * s, st.pelican.ph, env);
  },

  drawTop(g, env, st) {
    const { s, t } = env;
    for (const f of st.flamingos) drawFlamingo(g, f, t, s, env);
    // palm crowns (fan palms) swaying
    st.palms.forEach((p, i) => {
      const sway = Math.sin(p.ph) * 0.04 + Math.sin(p.ph * 2.7) * 0.01;
      drawSprite(g, st.palmSprites[i], p.x + p.lean + sway * 20 * s, p.topY, sway);
    });
    // string lights
    g.strokeStyle = css('#2a2a2a', 0.8);
    g.lineWidth = 1.2 * s;
    strokePts(g, st.cable);
    for (const b of st.bulbs) {
      const tw = 0.75 + 0.25 * Math.sin(t * 2 + b.ph);
      g.fillStyle = css('#333');
      g.fillRect(b.p[0] - 1.5 * s, b.p[1], 3 * s, 4 * s);
      g.fillStyle = css(lighten(b.c, 0.4));
      g.beginPath();
      g.ellipse(b.p[0], b.p[1] + 8 * s, 3.6 * s, 5 * s, 0, 0, Math.PI * 2);
      g.fill();
      glow(g, b.p[0], b.p[1] + 8 * s, (env.night ? 40 : 18) * s * tw, b.c, env.night ? 0.9 : 0.55);
    }
  },
};

function drawHibiscus(g, x, y, r, color, rng) {
  const rot = rng() * Math.PI * 2;
  for (let k = 0; k < 5; k++) {
    const a = rot + (k / 5) * Math.PI * 2;
    g.fillStyle = css(mix(color, '#ffffff', 0.1 * (k % 2)));
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.6, r * 0.45, a, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = css(darken(color, 0.45));
  g.beginPath();
  g.arc(x, y, r * 0.28, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = css('#ffe27a');
  g.lineWidth = Math.max(0.8, r * 0.1);
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + Math.cos(rot) * r * 0.9, y + Math.sin(rot) * r * 0.9);
  g.stroke();
}

function drawDeck(g, env, st) {
  const { W, H, s, rng, cx } = env;
  const y0 = st.deck;
  const vy = st.hy - 140 * s; // vanishing point above the horizon (looking down)
  // deck front fascia
  g.fillStyle = linear(g, 0, y0 - 4 * s, 0, y0 + 14 * s, [[0, '#a0643a'], [1, '#6a3a1e']]);
  g.fillRect(0, y0 - 4 * s, W, 18 * s);
  // planks run towards the viewer
  const plank = 46 * s;
  const n = Math.ceil(W / plank) + 40;
  const k = (H - vy) / (y0 - vy);
  for (let i = -n; i <= n; i++) {
    const x0 = cx + i * plank;
    const x1 = cx + (x0 - cx) * k;
    const x0b = cx + (x0 + plank - cx), x1b = cx + (x0b - cx) * k;
    if (Math.max(x0, x1) < -plank * k && Math.max(x0b, x1b) < 0) continue;
    if (Math.min(x0, x1) > W + plank * k) continue;
    const c = mix('#c98a52', '#9a5e34', rng());
    g.fillStyle = linear(g, 0, y0 + 14 * s, 0, H, [[0, lighten(c, 0.05)], [1, darken(c, 0.15)]]);
    g.beginPath();
    g.moveTo(x0, y0 + 14 * s);
    g.lineTo(x0b, y0 + 14 * s);
    g.lineTo(x1b, H);
    g.lineTo(x1, H);
    g.closePath();
    g.fill();
    // grain
    g.strokeStyle = css('#6a3a1e', 0.25);
    g.lineWidth = 0.8 * s;
    for (let q = 0; q < 3; q++) {
      const f = rng.range(0.2, 0.8);
      g.beginPath();
      g.moveTo(x0 + (x0b - x0) * f, y0 + 14 * s);
      g.lineTo(x1 + (x1b - x1) * f, H);
      g.stroke();
    }
    g.strokeStyle = css('#4a2612', 0.8);
    g.lineWidth = 1.5 * s;
    g.beginPath();
    g.moveTo(x0, y0 + 14 * s);
    g.lineTo(x1, H);
    g.stroke();
  }
  // shade from the palms and sun-warmed sheen
  g.fillStyle = linear(g, 0, 0, W, 0, [[0, '#1a0a00', 0.25], [0.5, '#ffd090', 0.08], [1, '#1a0a00', 0.15]]);
  g.fillRect(0, y0, W, H - y0);
  // railing with a gap for the steps in the middle
  const postH = 70 * s;
  g.lineCap = 'butt';
  for (const side of [-1, 1]) {
    const xa = side < 0 ? -10 : cx + 230 * s, xb = side < 0 ? cx - 230 * s : W + 10;
    if (xb <= xa) continue;
    g.fillStyle = css('#f4efe6');
    g.fillRect(xa, y0 - postH, xb - xa, 7 * s);
    g.fillStyle = css('#c8c0b0');
    g.fillRect(xa, y0 - postH + 7 * s, xb - xa, 2 * s);
    for (let x = xa; x <= xb; x += 14 * s) {
      g.fillStyle = css('#ece6da');
      g.fillRect(x, y0 - postH + 8 * s, 4 * s, postH - 8 * s);
      g.fillStyle = css('#000000', 0.15);
      g.fillRect(x + 4 * s, y0 - postH + 8 * s, 1.5 * s, postH - 8 * s);
    }
    for (const x of [xa + 4 * s, xb - 14 * s]) {
      g.fillStyle = css('#ffffff');
      g.fillRect(x, y0 - postH - 8 * s, 12 * s, postH + 8 * s);
      roundRect(g, x - 2 * s, y0 - postH - 14 * s, 16 * s, 8 * s, 2 * s);
      g.fill();
    }
  }
}

function drawSailboat(g, x, y, L, tilt, env) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.fillStyle = css(env.nc('#f8f8f4'));
  g.beginPath();
  g.moveTo(-L * 0.5, -L * 0.08);
  g.lineTo(L * 0.5, -L * 0.08);
  g.lineTo(L * 0.35, L * 0.06);
  g.lineTo(-L * 0.38, L * 0.06);
  g.fill();
  g.fillStyle = css(env.nc('#2a4a7a'));
  g.fillRect(-L * 0.42, -L * 0.02, L * 0.84, L * 0.03);
  g.strokeStyle = css(env.nc('#555555'));
  g.lineWidth = L * 0.02;
  g.beginPath();
  g.moveTo(0, -L * 0.08);
  g.lineTo(0, -L * 1.05);
  g.stroke();
  g.fillStyle = css(env.nc('#ffffff'));
  g.beginPath();
  g.moveTo(L * 0.02, -L * 1.02);
  g.quadraticCurveTo(L * 0.34, -L * 0.5, L * 0.38, -L * 0.12);
  g.lineTo(L * 0.02, -L * 0.12);
  g.fill();
  g.fillStyle = css(env.nc('#e8eef6'));
  g.beginPath();
  g.moveTo(-L * 0.02, -L * 0.9);
  g.quadraticCurveTo(-L * 0.25, -L * 0.45, -L * 0.42, -L * 0.12);
  g.lineTo(-L * 0.02, -L * 0.12);
  g.fill();
  g.restore();
  // reflection
  g.fillStyle = css(env.nc('#ffffff'), 0.15);
  g.fillRect(x - L * 0.3, y + L * 0.08, L * 0.6, L * 0.25);
}

function drawPelican(g, x, y, span, ph, env) {
  const flap = Math.max(0, Math.sin(ph * 2.2)) > 0.92 ? Math.sin(ph * 14) : 0; // occasional flaps
  const u = span / 100;
  const body = env.nc('#8a8070'), dark = env.nc('#3a342c'), light = env.nc('#d8d0c0');
  g.save();
  g.translate(x, y);
  // wings (broad, slightly drooping, darker tips)
  for (const side of [-1, 1]) {
    g.fillStyle = css(side < 0 ? darken(body, 0.15) : body);
    g.beginPath();
    g.moveTo(-6 * u, -2 * u);
    g.quadraticCurveTo(-4 * u, side * 30 * u - flap * 10 * u, -12 * u, side * 50 * u - flap * 14 * u);
    g.lineTo(-20 * u, side * 48 * u - flap * 12 * u);
    g.quadraticCurveTo(-18 * u, side * 20 * u, -18 * u, 2 * u);
    g.closePath();
    g.fill();
    g.fillStyle = css(dark);
    g.beginPath();
    g.moveTo(-12 * u, side * 50 * u - flap * 14 * u);
    g.lineTo(-20 * u, side * 48 * u - flap * 12 * u);
    g.lineTo(-17 * u, side * 36 * u - flap * 10 * u);
    g.closePath();
    g.fill();
  }
  g.restore();
  // side view body over the wings (perspective: wings spread up and down)
  g.save();
  g.translate(x, y);
  g.fillStyle = css(body);
  g.beginPath();
  g.ellipse(-8 * u, 0, 22 * u, 7 * u, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css(light);
  g.beginPath();
  g.ellipse(12 * u, -4 * u, 7 * u, 6 * u, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css(env.nc('#e0a040'));
  g.beginPath();
  g.moveTo(16 * u, -6 * u);
  g.lineTo(42 * u, -2 * u);
  g.lineTo(16 * u, 0);
  g.fill();
  g.fillStyle = css(dark);
  g.fillRect(-32 * u, -2 * u, 6 * u, 4 * u);
  g.restore();
}

/** Flamingo standing on the lawn; one of them shifts to one leg now and then. */
function drawFlamingo(g, f, t, s, env) {
  const pink = env.nc('#f2789a'), light = env.nc('#ffb6c8'), dark = env.nc('#c94a72');
  const h = f.h, u = h / 100, d = f.dir;
  // leg lift cycle: stand on two legs, then tuck one up
  const cyc = f.lift ? (Math.sin(t * 0.35 + f.ph) + 1) / 2 : 0;
  const lift = Math.min(1, Math.max(0, (cyc - 0.4) * 3));
  const bob = Math.sin(t * 0.9 + f.ph) * u * 0.8;
  const bodyY = f.y - 58 * u + bob;
  g.save();
  g.translate(f.x, 0);
  g.scale(d, 1);
  // shadow
  g.fillStyle = css('#000000', 0.2);
  g.beginPath();
  g.ellipse(4 * u, f.y, 22 * u, 4 * u, 0, 0, Math.PI * 2);
  g.fill();
  // legs
  g.strokeStyle = css(dark);
  g.lineCap = 'round';
  g.lineWidth = 2.2 * u;
  g.beginPath();
  g.moveTo(0, bodyY + 6 * u);
  g.lineTo(1 * u, f.y - 26 * u);
  g.lineTo(0, f.y);
  g.stroke();
  // second leg: down, or tucked with knee bent backward
  g.beginPath();
  g.moveTo(4 * u, bodyY + 6 * u);
  const kx = 6 * u + lift * 10 * u, ky = f.y - 26 * u - lift * 8 * u;
  g.lineTo(kx, ky);
  g.lineTo(6 * u - lift * 6 * u, f.y - lift * 30 * u);
  g.stroke();
  g.fillStyle = css(dark);
  g.fillRect(-4 * u, f.y - 1.5 * u, 8 * u, 2 * u);
  // body
  g.fillStyle = linear(g, 0, bodyY - 12 * u, 0, bodyY + 10 * u, [[0, light], [0.6, pink], [1, dark]]);
  g.beginPath();
  g.ellipse(2 * u, bodyY, 20 * u, 11 * u, -0.15, 0, Math.PI * 2);
  g.fill();
  // tail feathers
  g.fillStyle = css(dark);
  g.beginPath();
  g.moveTo(-14 * u, bodyY - 4 * u);
  g.lineTo(-26 * u, bodyY + 2 * u);
  g.lineTo(-14 * u, bodyY + 5 * u);
  g.fill();
  g.fillStyle = css(env.nc('#2a2a2a'));
  g.beginPath();
  g.moveTo(-18 * u, bodyY - 1 * u);
  g.lineTo(-26 * u, bodyY + 2 * u);
  g.lineTo(-18 * u, bodyY + 3 * u);
  g.fill();
  // wing coverts
  g.fillStyle = css(mix(pink, light, 0.4));
  g.beginPath();
  g.ellipse(-2 * u, bodyY - 2 * u, 13 * u, 6 * u, -0.2, 0, Math.PI * 2);
  g.fill();
  // S-shaped neck
  const nk = Math.sin(t * 0.5 + f.neck) * 2 * u;
  const hx = 14 * u + nk, hy = bodyY - 42 * u;
  g.strokeStyle = css(pink);
  g.lineWidth = 4.5 * u;
  g.beginPath();
  g.moveTo(16 * u, bodyY - 6 * u);
  g.bezierCurveTo(30 * u, bodyY - 18 * u, 0, bodyY - 30 * u, hx, hy);
  g.stroke();
  // head and bent beak
  g.fillStyle = css(light);
  g.beginPath();
  g.ellipse(hx + 2 * u, hy - 1 * u, 5 * u, 4 * u, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css(env.nc('#f4e6d8'));
  g.beginPath();
  g.moveTo(hx + 5 * u, hy - 3 * u);
  g.quadraticCurveTo(hx + 13 * u, hy - 2 * u, hx + 12 * u, hy + 6 * u);
  g.lineTo(hx + 9 * u, hy + 5 * u);
  g.quadraticCurveTo(hx + 9 * u, hy + 1 * u, hx + 4 * u, hy + 1 * u);
  g.fill();
  g.fillStyle = css(env.nc('#1a1a1a'));
  g.beginPath();
  g.moveTo(hx + 12.5 * u, hy + 1 * u);
  g.lineTo(hx + 12 * u, hy + 6 * u);
  g.lineTo(hx + 9 * u, hy + 5 * u);
  g.lineTo(hx + 10 * u, hy + 1.5 * u);
  g.fill();
  g.fillStyle = css('#111');
  g.beginPath();
  g.arc(hx + 3 * u, hy - 2 * u, 0.9 * u, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

