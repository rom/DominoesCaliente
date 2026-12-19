// Havana garden: colonial courtyard at golden hour.
// Layers: back = sky + distant city, mid = swaying royal palms + birds,
// front = pastel arcaded facades, tiled courtyard, fountain stonework,
// top = fountain water, lantern glow, sun rays, drifting petals & dust.

import {
  css, mix, lighten, darken, linear, radial, glow, makeCanvas, makeSprite, drawSprite, archPath,
  drawCloud, drawPalmCrown, drawFrond, drawTrunk, drawFoliage, drawBougainvillea, drawBird, roundRect,
} from './kit.js';

const SUN = '#ffd08a';
const WALLS = ['#eea7a2', '#7fc8c2', '#f2d07c', '#a9d9b4', '#bca8dc', '#f4b585', '#8fc3e2', '#f7e3b0'];
const SHUTTERS = ['#2f7d6b', '#2c6a9a', '#3c8f8a', '#6a4a8a', '#a8432f', '#f1efe6'];
const STONE = '#f3e7cf';
const IRON = '#2b2420';

export default {
  id: 'havana_garden',
  name: { en: 'Havana Garden', sv: 'Havannas trädgård' },
  mood: 'day',
  vignette: 0.5,

  setup(env) {
    const { W, H, s, rng } = env;
    const portrait = H > W;
    const hy = Math.round(H * (portrait ? 0.56 : 0.6));
    const ey = hy - 190 * s; // eye level (vanishing line)
    const facadeH = Math.min(hy - 60 * s, 400 * s);
    const top = hy - facadeH;
    const bw = 172 * s; // bay width
    const nb = Math.ceil(W / 2 / bw) + 1;
    const archBay = W / bw > 7 ? 2 : 1;
    const st = { hy, ey, top, bw, nb, archBay, portrait };
    st.sun = { x: W * (portrait ? 0.18 : 0.2), y: top - 40 * s };

    // royal palms behind the facades
    st.palms = [];
    const palmXs = portrait ? [-0.42, 0.38] : [-0.62, -0.3, 0.28, 0.55, 0.8];
    for (const fx of palmXs) {
      const x = env.cx + fx * Math.max(W, 700 * s) * 0.5 + rng.range(-30, 30) * s;
      const crownY = Math.max(90 * s, top - rng.range(110, 210) * s);
      st.palms.push({ x, crownY, lean: rng.range(-25, 25) * s, size: rng.range(150, 185) * s, ph: rng() * 6, sp: rng.range(0.5, 0.8) });
    }
    st.palmSprites = st.palms.map((p) =>
      makeSprite(p.size * 2.6, p.size * 2.2, p.size * 1.3, p.size * 0.9, env.dpr, (g) =>
        drawPalmCrown(g, rng, p.size, { leaf: env.nc('#3f7a3a'), light: env.nc('#9cc35a'), dark: env.nc('#1f3f25'), stem: env.nc('#6b8a3a') }, { fronds: 16 })));

    // fountain geometry
    st.fountain = { x: env.cx, y: hy + 70 * s, rx: 175 * s, ry: 34 * s, h: 44 * s, bowlY: hy - 70 * s, bowlR: 72 * s, topY: hy - 132 * s };

    // particles
    const pm = env.pm;
    st.petals = [];
    for (let i = 0; i < Math.round(36 * pm); i++) st.petals.push(newPetal(env, rng, true));
    st.motes = [];
    for (let i = 0; i < Math.round(60 * pm); i++) st.motes.push({ x: rng() * W, y: rng() * H, r: rng.range(0.6, 1.8) * s, ph: rng() * 6, sp: rng.range(4, 12) * s });
    st.drops = [];
    st.birds = [];
    for (let i = 0; i < 4; i++) st.birds.push(newBird(env, rng, true));
    // big foreground palm fronds framing the top corners (they sway gently)
    st.frame = [-1, 1].map((side) => {
      const size = 340 * s * (portrait ? 0.8 : 1.7);
      const sp = makeSprite(size * 1.3, size * 1.3, side < 0 ? size * 0.15 : size * 1.15, size * 0.15, env.dpr, (g) => {
        for (let k = 0; k < 4; k++) {
          const a0 = 0.15 + k * 0.32 + rng.range(-0.06, 0.06);
          const a = side < 0 ? a0 : Math.PI - a0;
          drawFrond(g, 0, 0, a, size * rng.range(0.8, 1), env.nc('#1c4424'), env.nc('#4a8a3a'), env.nc('#4a5a2a'),
            { droop: 0.55, width: 0.3, lw: Math.max(1, size * 0.01) });
        }
      });
      return { sp, x: side < 0 ? -size * 0.05 : W + size * 0.05, y: -size * 0.1, side, ph: rng() * 6 };
    });
    st.rays = env.quality > 0 && !env.night ? makeRays(env, st) : null;
    st.rng = rng;
    return st;
  },

  bake(g, env, st) {
    const { W, s, rng } = env;
    const { hy, top, sun } = st;
    // sky
    g.fillStyle = linear(g, 0, 0, 0, hy, [[0, '#3f6fa6'], [0.35, '#86aecb'], [0.62, '#f2c48c'], [0.85, '#ffcf8e'], [1, '#ffe2b0']]);
    g.fillRect(0, 0, W, hy + 2);
    glow(g, sun.x, sun.y, 520 * s, '#ff9a4a', 0.55);
    glow(g, sun.x, sun.y, 180 * s, '#fff0c0', 0.9);
    glow(g, sun.x, sun.y, 50 * s, '#ffffff', 1);
    // high wispy clouds lit from below by the low sun
    for (let i = 0; i < 6; i++) {
      const cx = rng() * W, cy = rng.range(0.08, 0.3) * hy;
      const w = rng.range(220, 420) * s;
      g.save();
      g.globalAlpha = 0.85;
      drawCloud(g, cx, cy, w, w * 0.22, rng, { light: '#fff4dc', mid: '#f7c9a2', shade: '#c79aa6', highlight: '#fff6e0', lightDir: -1 });
      g.restore();
    }
    // distant city roofs + dome in haze
    const base = top + 10 * s;
    g.fillStyle = css('#d9a98f', 0.8);
    let x = -20;
    while (x < W + 20) {
      const w = rng.range(40, 110) * s, h = rng.range(40, 130) * s;
      g.fillRect(x, base - h, w + 1, h + 200 * s);
      if (rng() < 0.3) g.fillRect(x + w * 0.4, base - h - 18 * s, 8 * s, 18 * s);
      x += w;
    }
    // capitol-like dome
    const dx = W * (st.portrait ? 0.78 : 0.68), dy = base - 120 * s;
    g.fillStyle = css('#cf9c86', 0.95);
    g.fillRect(dx - 70 * s, dy, 140 * s, 140 * s);
    g.beginPath();
    g.ellipse(dx, dy, 52 * s, 70 * s, 0, Math.PI, 0);
    g.fill();
    g.fillRect(dx - 6 * s, dy - 105 * s, 12 * s, 40 * s);
    g.beginPath();
    g.arc(dx, dy - 108 * s, 7 * s, 0, Math.PI * 2);
    g.fill();
    for (let i = -3; i <= 3; i++) g.fillRect(dx + i * 18 * s - 3 * s, dy - 6 * s, 6 * s, 40 * s);
    // haze over the distance
    g.fillStyle = linear(g, 0, base - 200 * s, 0, base, [[0, '#ffd9a8', 0], [1, '#ffd9a8', 0.55]]);
    g.fillRect(0, base - 200 * s, W, 200 * s + 2);
    // palm trunks (crowns are animated in drawMid)
    for (const p of st.palms) {
      drawTrunk(g, p.x, hy, p.x + p.lean, p.crownY + 30 * s, 26 * s, 18 * s,
        { light: '#efe2d0', mid: '#b9ab9a', dark: '#7d6f66' }, { bulge: true, bend: p.lean * 0.6, rings: 1 });
      // green crownshaft
      g.fillStyle = linear(g, p.x + p.lean - 12 * s, 0, p.x + p.lean + 12 * s, 0, [[0, '#8fb35a'], [0.5, '#5f8a3a'], [1, '#3a5a2a']]);
      roundRect(g, p.x + p.lean - 11 * s, p.crownY, 22 * s, 60 * s, 8 * s);
      g.fill();
    }
    env.grade(g);
  },

  bakeFront(g, env, st) {
    const { W, H, s, rng } = env;
    const { hy, top, bw, nb, archBay } = st;
    // --- facades: bays laid out from the centre outward
    const bays = [];
    for (let i = -nb; i <= nb; i++) bays.push(i);
    let colorIdx = rng.int(0, WALLS.length - 1);
    const houseColor = new Map();
    let run = 0;
    for (const i of bays) {
      if (run <= 0) {
        colorIdx = (colorIdx + rng.int(1, 3)) % WALLS.length;
        run = rng.int(2, 3);
      }
      run--;
      houseColor.set(i, colorIdx);
    }
    for (const i of bays) {
      const x = env.cx + (i - 0.5) * bw;
      const kind = i === archBay ? 'gate' : 'arcade';
      drawBay(g, env, st, x, bw, WALLS[houseColor.get(i)], kind, rng, i);
    }
    // parapet roofline per house + cornice already in bays; add a few roof extras
    // weathering: soft stains and peeled plaster patches
    g.save();
    g.beginPath();
    g.rect(0, top, W, hy - top);
    g.clip();
    for (let i = 0; i < Math.round((W / s) / 9); i++) {
      const x = rng() * W, y = rng.range(top, hy);
      g.fillStyle = radial(g, x, y, 0, 40 * s, [[0, '#6b4a3a', 0.09], [1, '#6b4a3a', 0]]);
      g.fillRect(x - 40 * s, y - 40 * s, 80 * s, 80 * s);
    }
    for (let i = 0; i < Math.round((W / s) / 150); i++) {
      const x = rng() * W, y = rng.range(top + 40 * s, top + (hy - top) * 0.45);
      peel(g, x, y, rng.range(7, 14) * s, rng, s);
    }
    // golden light from the left, fading to cool shade on the right
    g.globalCompositeOperation = 'soft-light';
    g.fillStyle = linear(g, 0, 0, W, 0, [[0, '#ffcf80', 0.7], [0.5, '#ffb070', 0.25], [1, '#5060a0', 0.4]]);
    g.fillRect(0, top, W, hy - top);
    g.restore();
    // bougainvillea cascading from parapets
    for (let i = 0; i < Math.round(W / (210 * s)) + 1; i++) {
      const x = rng() * W;
      if (Math.abs(x - (env.cx + archBay * bw)) < bw * 0.3) continue;
      drawBougainvillea(g, x, top - 6 * s, rng.range(50, 120) * s, rng.range(120, 260) * s, rng,
        { leaf: '#3f7a35', leafDark: '#24502a', flower: '#d6267a', flowerLight: '#ff5fb0', flowerDark: '#8e1550' });
    }

    // --- tiled courtyard floor in perspective
    drawFloor(g, env, st);
    // arcade shadow band on the floor
    g.fillStyle = linear(g, 0, hy, 0, hy + 40 * s, [[0, '#3a2018', 0.45], [1, '#3a2018', 0]]);
    g.fillRect(0, hy, W, 40 * s);

    // --- fountain stonework
    drawFountain(g, env, st);

    // --- potted plants in the foreground corners
    const potY = H - 10 * s;
    for (const side of [-1, 1]) {
      const px = env.cx + side * Math.min(W * 0.46, 860 * s);
      drawPot(g, px, potY, 95 * s, rng, s);
    }
    // smaller pots along the arcade
    for (let i = -nb; i <= nb; i++) {
      if (i === 0 || i === archBay || i === archBay + 1 || rng() < 0.4) continue;
      const x = env.cx + (i - 0.5) * bw;
      drawPot(g, x, hy + 14 * s, 34 * s, rng, s);
    }
    env.grade(g);
    if (env.night) {
      // warm interior lights glow through shutters at night
      for (let i = -nb; i <= nb; i++) {
        if (rng() < 0.5) continue;
        const x = env.cx + i * bw;
        const y = top + (hy - top) * 0.33;
        glow(g, x, y, 70 * s, '#ffb050', 0.55);
        g.fillStyle = css('#ffc070', 0.55);
        g.fillRect(x - 3 * s, y - 40 * s, 6 * s, 80 * s);
      }
    }
  },

  update(dt, env, st) {
    const { W, H, s, rng } = env;
    for (const p of st.palms) p.ph += dt * p.sp;
    for (const p of st.petals) {
      p.vy = 18 * s + Math.sin(env.t * 0.7 + p.ph) * 6 * s;
      p.x += (p.vx + Math.sin(env.t * 1.3 + p.ph) * 14 * s) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.flip += p.vf * dt;
      if (p.y > H + 10 || p.x > W + 20) Object.assign(p, newPetal(env, rng, false));
    }
    for (const m of st.motes) {
      m.y -= m.sp * dt * 0.3;
      m.x += Math.sin(env.t * 0.4 + m.ph) * m.sp * dt * 0.4;
      if (m.y < 0) m.y = H;
    }
    for (const b of st.birds) {
      b.x += b.v * dt;
      b.y += Math.sin(env.t * 0.8 + b.ph) * 6 * s * dt;
      b.ph += dt * b.flap;
      if (b.x > W + 50 * s || b.x < -50 * s) Object.assign(b, newBird(env, rng, false));
    }
    // fountain droplets spawn from the top spout
    const f = st.fountain;
    const want = Math.round(70 * env.pm);
    while (st.drops.length < want) {
      const a = -Math.PI / 2 + rng.range(-0.5, 0.5);
      const sp = rng.range(70, 95) * s;
      st.drops.push({ x: f.x, y: f.topY - 14 * s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0 });
    }
    for (let i = st.drops.length - 1; i >= 0; i--) {
      const d = st.drops[i];
      d.vy += 260 * s * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life += dt;
      if (d.y > f.bowlY - 4 * s && d.vy > 0) st.drops.splice(i, 1);
    }
  },

  drawMid(g, env, st) {
    const { s } = env;
    for (const b of st.birds) drawBird(g, b.x, b.y, b.size, b.ph, env.nc('#3a2a2a'), Math.sign(b.v));
    st.palms.forEach((p, i) => {
      const sway = Math.sin(p.ph) * 0.035 + Math.sin(p.ph * 2.3) * 0.012;
      drawSprite(g, st.palmSprites[i], p.x + p.lean + sway * 30 * s, p.crownY + 2 * s, sway);
    });
  },

  drawTop(g, env, st) {
    const { W, H, s, t } = env;
    const f = st.fountain;
    // water: falling curtain from the upper bowl into the basin
    g.save();
    g.globalCompositeOperation = 'lighter';
    const nStreams = 26;
    for (let i = 0; i < nStreams; i++) {
      const a = (i / nStreams) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      if (sa < -0.2) continue; // back side hidden behind the column
      const x0 = f.x + ca * f.bowlR, y0 = f.bowlY + sa * f.bowlR * 0.2;
      const x1 = f.x + ca * f.bowlR * 1.35, y1 = f.y - f.ry * 0.2 + sa * f.ry * 0.5;
      const ph = (t * 1.6 + i * 0.37) % 1;
      const gr = g.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, css('#d8f4ff', 0.35));
      gr.addColorStop(Math.max(0, ph - 0.1), css('#bfe8ff', 0.12));
      gr.addColorStop(ph, css('#ffffff', 0.45));
      gr.addColorStop(Math.min(1, ph + 0.1), css('#bfe8ff', 0.12));
      gr.addColorStop(1, css('#bfe8ff', 0.25));
      g.strokeStyle = gr;
      g.lineWidth = 2.2 * s;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(x0 + ca * 14 * s, y0 + 6 * s, x1, y1);
      g.stroke();
    }
    // jet droplets
    g.fillStyle = css('#e8f8ff', 0.8);
    for (const d of st.drops) g.fillRect(d.x - 1.2 * s, d.y - 1.2 * s, 2.4 * s, 2.4 * s);
    // ripples in the basin
    for (let k = 0; k < 3; k++) {
      const ph = ((t * 0.35 + k / 3) % 1);
      g.strokeStyle = css('#e0f6ff', 0.3 * (1 - ph));
      g.lineWidth = 1.2 * s;
      g.beginPath();
      g.ellipse(f.x, f.y - f.ry * 0.15, f.bowlR * (1.35 + ph * 0.7), f.ry * (0.45 + ph * 0.35), 0, 0, Math.PI * 2);
      g.stroke();
    }
    // sparkles on the water
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4 + t * 0.3;
      const tw = Math.max(0, Math.sin(t * 5 + i * 1.7));
      glow(g, f.x + Math.cos(a) * f.rx * 0.75, f.y - f.ry * 0.15 + Math.sin(a) * f.ry * 0.45, 6 * s * tw + 1, '#ffffff', 0.8 * tw, true);
    }
    g.restore();

    // hanging lanterns flicker in the arcade
    for (let i = -st.nb; i <= st.nb; i++) {
      if (i === st.archBay) continue;
      const x = env.cx + i * st.bw;
      const y = st.hy - (st.hy - st.top) * 0.36;
      const fl = 0.75 + 0.15 * Math.sin(t * 9 + i * 3.1) + 0.1 * Math.sin(t * 23 + i);
      glow(g, x, y, (env.night ? 90 : 55) * s * fl, '#ffb14a', env.night ? 0.9 : 0.55);
      glow(g, x, y, 12 * s, '#fff0c0', 0.9 * fl, true);
    }

    // sun rays slanting from the upper left (pre-rendered, gently pulsing)
    if (st.rays) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.8 + 0.2 * Math.sin(t * 0.3);
      g.drawImage(st.rays, 0, 0, W, H);
      g.restore();
    }
    // dust motes in the light
    g.fillStyle = css('#fff0c8', 0.55);
    for (const m of st.motes) {
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.8 + m.ph));
      g.globalAlpha = tw * 0.6;
      g.fillRect(m.x, m.y, m.r, m.r);
    }
    g.globalAlpha = 1;
    // petals
    for (const p of st.petals) {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.scale(1, Math.cos(p.flip));
      g.fillStyle = css(env.nc(p.c));
      g.beginPath();
      g.ellipse(0, 0, p.r, p.r * 0.7, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    for (const fr of st.frame) {
      const sw = Math.sin(t * 0.6 + fr.ph) * 0.02 + Math.sin(t * 1.7 + fr.ph) * 0.006;
      drawSprite(g, fr.sp, fr.x, fr.y, sw * fr.side);
    }
  },
};

/** God rays from the low sun, rendered once at reduced resolution. */
function makeRays(env, st) {
  const { W, H, s } = env;
  const k = 0.5; // half resolution: the rays are soft anyway
  const c = makeCanvas(W * k, H * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const a = 0.45 + i * 0.12;
    g.save();
    g.translate(st.sun.x, st.sun.y);
    g.rotate(-a);
    g.fillStyle = linear(g, 0, 0, 0, H * 1.4, [[0, '#ffe0a0', 0.04 + 0.012 * (i % 2)], [1, '#ffe0a0', 0]]);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-30 * s - i * 10 * s, H * 1.4);
    g.lineTo(40 * s + i * 14 * s, H * 1.4);
    g.closePath();
    g.fill();
    g.restore();
  }
  return c;
}

function newPetal(env, rng, anywhere) {
  const { W, H, s } = env;
  return {
    x: anywhere ? rng() * W : rng.range(-0.2, 1) * W,
    y: anywhere ? rng() * H : -10 * s - rng() * H * 0.2,
    vx: rng.range(8, 24) * s, vy: 0, r: rng.range(3, 6) * s,
    rot: rng() * 6, vr: rng.range(-2, 2), flip: rng() * 6, vf: rng.range(2, 5),
    ph: rng() * 6, c: rng.pick(['#e0287f', '#ff5fae', '#c41d68', '#ff86c2']),
  };
}

function newBird(env, rng, anywhere) {
  const { W, s } = env;
  const dir = rng.sign();
  return {
    x: anywhere ? rng() * W : dir > 0 ? -40 * s : W + 40 * s,
    y: rng.range(0.05, 0.3) * env.H, v: dir * rng.range(50, 90) * s,
    size: rng.range(14, 24) * s, ph: rng() * 6, flap: rng.range(9, 13),
  };
}

/** One facade bay: pilaster, arcade (or open gate), balcony window, cornice. */
function drawBay(g, env, st, x, w, wall, kind, rng, idx) {
  const { s } = env;
  const { hy, top } = st;
  const H = hy - top;
  const y1 = hy - H * 0.47; // floor band
  const lit = mix(wall, SUN, 0.18);
  // wall
  g.fillStyle = linear(g, 0, top, 0, hy, [[0, lighten(lit, 0.08)], [0.5, lit], [1, darken(lit, 0.12)]]);
  g.fillRect(x - 0.5, top, w + 1, H);
  // rusticated ground floor lines
  g.strokeStyle = css(darken(lit, 0.18), 0.5);
  g.lineWidth = Math.max(0.5, s);
  for (let y = y1 + 26 * s; y < hy; y += 26 * s) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + w, y);
    g.stroke();
  }
  // ---- ground floor opening
  const ax = x + w * 0.13, aw = w * 0.74;
  const ay = y1 + 16 * s;
  if (kind === 'gate') {
    drawStreetThroughGate(g, env, st, x + w * 0.08, y1 + 6 * s, w * 0.84, hy - y1 - 6 * s, rng);
  } else {
    g.save();
    archPath(g, ax, ay, aw, hy - ay);
    g.clip();
    g.fillStyle = linear(g, 0, ay, 0, hy, [[0, '#3c2a26'], [1, '#5a3b2e']]);
    g.fillRect(ax, ay, aw, hy - ay);
    // inner door / window of the back of the arcade
    const dw = aw * 0.42, dh = (hy - ay) * 0.62;
    g.fillStyle = css('#2a1a16');
    roundRect(g, ax + (aw - dw) / 2, hy - dh, dw, dh, dw * 0.5);
    g.fill();
    g.fillStyle = css(rng() < 0.5 ? '#6a3a24' : '#3a4a5a');
    g.fillRect(ax + (aw - dw) / 2 + 3 * s, hy - dh * 0.8, dw - 6 * s, dh * 0.8);
    g.strokeStyle = css('#2a1a16');
    g.lineWidth = 1.5 * s;
    for (let k = 1; k < 4; k++) {
      g.beginPath();
      g.moveTo(ax + (aw - dw) / 2 + 3 * s, hy - dh * 0.8 * (k / 4));
      g.lineTo(ax + (aw + dw) / 2 - 3 * s, hy - dh * 0.8 * (k / 4));
      g.stroke();
    }
    // light falling across the inner wall from the left
    g.fillStyle = linear(g, ax, 0, ax + aw, 0, [[0, '#ffb070', 0.25], [0.5, '#ffb070', 0.05], [1, '#000000', 0.2]]);
    g.fillRect(ax, ay, aw, hy - ay);
    g.restore();
    // lantern chain + body (glow is animated)
    const lx = x + w / 2, ly = hy - H * 0.36;
    g.strokeStyle = css(IRON);
    g.lineWidth = 1.2 * s;
    g.beginPath();
    g.moveTo(lx, ay);
    g.lineTo(lx, ly - 14 * s);
    g.stroke();
    g.fillStyle = css(IRON);
    g.beginPath();
    g.moveTo(lx - 9 * s, ly - 10 * s);
    g.lineTo(lx + 9 * s, ly - 10 * s);
    g.lineTo(lx, ly - 18 * s);
    g.fill();
    g.fillStyle = css('#ffd48a');
    g.fillRect(lx - 6 * s, ly - 10 * s, 12 * s, 20 * s);
    g.strokeStyle = css(IRON);
    g.strokeRect(lx - 6 * s, ly - 10 * s, 12 * s, 20 * s);
    g.beginPath();
    g.moveTo(lx, ly - 10 * s);
    g.lineTo(lx, ly + 10 * s);
    g.stroke();
    g.fillRect(lx - 8 * s, ly + 10 * s, 16 * s, 3 * s);
  }
  // archivolt
  if (kind !== 'gate') {
    g.strokeStyle = css(lighten(STONE, 0.1));
    g.lineWidth = 7 * s;
    g.beginPath();
    g.moveTo(ax, hy);
    g.lineTo(ax, ay + aw / 2);
    g.arc(ax + aw / 2, ay + aw / 2, aw / 2, Math.PI, 0);
    g.lineTo(ax + aw, hy);
    g.stroke();
    g.strokeStyle = css(darken(STONE, 0.25), 0.6);
    g.lineWidth = 1.5 * s;
    g.stroke();
    // keystone
    g.fillStyle = css(STONE);
    g.beginPath();
    g.moveTo(ax + aw / 2 - 8 * s, ay - 6 * s);
    g.lineTo(ax + aw / 2 + 8 * s, ay - 6 * s);
    g.lineTo(ax + aw / 2 + 5 * s, ay + 10 * s);
    g.lineTo(ax + aw / 2 - 5 * s, ay + 10 * s);
    g.fill();
  }
  // ---- floor band (cornice between storeys)
  band(g, x, y1, w, 12 * s, s);
  // ---- upper floor: French window with shutters + balcony
  const ww = w * 0.36, wx = x + (w - ww) / 2, wy = top + H * 0.17, wh = y1 - wy - 34 * s;
  // pediment / lintel shadow
  g.fillStyle = css(darken(lit, 0.3), 0.35);
  g.fillRect(wx - 6 * s, wy - 8 * s, ww + 18 * s, wh + 14 * s);
  g.fillStyle = css(STONE);
  g.fillRect(wx - 10 * s, wy - 14 * s, ww + 20 * s, 8 * s);
  if (idx % 2 === 0) {
    g.beginPath();
    g.moveTo(wx - 12 * s, wy - 14 * s);
    g.lineTo(wx + ww / 2, wy - 34 * s);
    g.lineTo(wx + ww + 12 * s, wy - 14 * s);
    g.closePath();
    g.fill();
    g.strokeStyle = css(darken(STONE, 0.3), 0.5);
    g.lineWidth = s;
    g.stroke();
  } else {
    g.beginPath();
    g.ellipse(wx + ww / 2, wy - 14 * s, ww / 2 + 10 * s, 16 * s, 0, Math.PI, 0);
    g.fill();
  }
  g.fillStyle = css('#2a1d1a');
  g.fillRect(wx, wy, ww, wh);
  // stained-glass fanlight (mediopunto) above the window
  const fy = wy + 2 * s, fr = ww / 2 - 2 * s;
  const glassCols = ['#e0463c', '#2f8fd0', '#f2c230', '#3aa870'];
  for (let k = 0; k < 6; k++) {
    g.fillStyle = css(mix(glassCols[(((k + idx) % 4) + 4) % 4], '#d8c8b0', 0.35), 0.9);
    g.beginPath();
    g.moveTo(wx + ww / 2, fy + fr);
    g.arc(wx + ww / 2, fy + fr, fr, Math.PI + (k / 6) * Math.PI, Math.PI + ((k + 1) / 6) * Math.PI);
    g.closePath();
    g.fill();
  }
  g.strokeStyle = css('#f4efe0');
  g.lineWidth = 1.2 * s;
  g.beginPath();
  g.arc(wx + ww / 2, fy + fr, fr, Math.PI, 0);
  g.stroke();
  // shutters (louvered), sometimes open
  const sc = SHUTTERS[(((idx * 7 + 3) % SHUTTERS.length) + SHUTTERS.length) % SHUTTERS.length];
  const open = rng() < 0.35;
  const sy = fy + fr + 2 * s, sh = wy + wh - sy;
  const leaf = ww / 2;
  for (const side of [0, 1]) {
    let lx = wx + side * leaf, lw = leaf;
    if (open) {
      lw = leaf * 0.55;
      lx = side ? wx + ww + 2 * s : wx - lw - 2 * s;
    }
    g.fillStyle = css(mix(sc, SUN, 0.12));
    g.fillRect(lx + 1 * s, sy, lw - 2 * s, sh);
    g.strokeStyle = css(darken(sc, 0.35));
    g.lineWidth = Math.max(0.6, 0.9 * s);
    for (let y = sy + 5 * s; y < sy + sh - 3 * s; y += 5 * s) {
      g.beginPath();
      g.moveTo(lx + 4 * s, y);
      g.lineTo(lx + lw - 4 * s, y);
      g.stroke();
    }
    g.strokeRect(lx + 1 * s, sy, lw - 2 * s, sh);
  }
  if (open) {
    // dark interior with a hint of furniture and curtain
    g.fillStyle = linear(g, wx, 0, wx + ww, 0, [[0, '#4a2c24'], [1, '#1e1412']]);
    g.fillRect(wx, sy, ww, sh);
    g.fillStyle = css('#f2e6d0', 0.75);
    g.beginPath();
    g.moveTo(wx, sy);
    g.quadraticCurveTo(wx + ww * 0.35, sy + sh * 0.5, wx + ww * 0.12, sy + sh);
    g.lineTo(wx, sy + sh);
    g.fill();
  }
  // ---- balcony
  const by = wy + wh;
  const bx0 = wx - ww * 0.28, bx1 = wx + ww * 1.28;
  // cast shadow of balcony on wall (sun from upper left)
  g.fillStyle = css(darken(lit, 0.45), 0.35);
  g.beginPath();
  g.moveTo(bx0 + 4 * s, by + 8 * s);
  g.lineTo(bx1 + 4 * s, by + 8 * s);
  g.lineTo(bx1 + 22 * s, by + 30 * s);
  g.lineTo(bx0 + 22 * s, by + 30 * s);
  g.fill();
  // slab with corbels
  g.fillStyle = css(STONE);
  g.fillRect(bx0, by, bx1 - bx0, 8 * s);
  g.fillStyle = css(darken(STONE, 0.2));
  g.fillRect(bx0, by + 8 * s, bx1 - bx0, 3 * s);
  for (const cxr of [0.12, 0.88]) {
    const cx = bx0 + (bx1 - bx0) * cxr;
    g.fillStyle = css(STONE);
    g.beginPath();
    g.moveTo(cx - 6 * s, by + 10 * s);
    g.lineTo(cx + 6 * s, by + 10 * s);
    g.quadraticCurveTo(cx + 6 * s, by + 26 * s, cx, by + 30 * s);
    g.quadraticCurveTo(cx - 6 * s, by + 26 * s, cx - 6 * s, by + 10 * s);
    g.fill();
  }
  // wrought iron railing
  const rh = 36 * s;
  g.strokeStyle = css(IRON);
  g.lineWidth = 2 * s;
  g.strokeRect(bx0 + 2 * s, by - rh, bx1 - bx0 - 4 * s, rh);
  g.lineWidth = 1.1 * s;
  const step = 9 * s;
  for (let x2 = bx0 + 2 * s + step; x2 < bx1 - 4 * s; x2 += step) {
    g.beginPath();
    g.moveTo(x2, by - rh);
    g.lineTo(x2, by);
    g.stroke();
  }
  // scroll band
  for (let x2 = bx0 + 2 * s + step / 2; x2 < bx1 - 6 * s; x2 += step * 2) {
    g.beginPath();
    g.arc(x2 + step / 2, by - rh + 7 * s, 4 * s, 0, Math.PI * 2);
    g.stroke();
  }
  // potted geraniums on some balconies
  if (rng() < 0.5) {
    for (let k = 0; k < 3; k++) {
      const px = bx0 + (bx1 - bx0) * (0.2 + k * 0.3);
      g.fillStyle = css('#b8582e');
      g.fillRect(px - 6 * s, by - 12 * s, 12 * s, 12 * s);
      drawFoliage(g, px, by - 18 * s, 12 * s, 9 * s, rng, { dark: '#1f4a22', mid: '#3e7a35', light: '#7ab04a' },
        { leaf: 3 * s, flowers: { colors: ['#e8323c', '#ff6a5a'], density: 0.35 } });
    }
  }
  // ---- cornice + parapet
  band(g, x, top, w, 18 * s, s, true);
  g.fillStyle = css(lighten(lit, 0.05));
  g.fillRect(x - 0.5, top - 34 * s, w + 1, 34 * s);
  // balustrade in the parapet
  g.fillStyle = css(darken(lit, 0.35), 0.4);
  g.fillRect(x + w * 0.18, top - 28 * s, w * 0.64, 20 * s);
  g.fillStyle = css(STONE);
  for (let x2 = x + w * 0.2; x2 < x + w * 0.8; x2 += 8 * s) {
    g.beginPath();
    g.ellipse(x2 + 3 * s, top - 18 * s, 3 * s, 9 * s, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillRect(x + w * 0.16, top - 32 * s, w * 0.68, 4 * s);
  // ---- pilaster on the left edge with capital and urn
  const pw = w * 0.09;
  g.fillStyle = linear(g, x - pw / 2, 0, x + pw / 2, 0, [[0, lighten(STONE, 0.15)], [0.6, STONE], [1, darken(STONE, 0.2)]]);
  g.fillRect(x - pw / 2, top - 34 * s, pw, H + 34 * s);
  g.fillStyle = css(darken(STONE, 0.15));
  g.fillRect(x - pw / 2 - 3 * s, y1 - 4 * s, pw + 6 * s, 6 * s);
  g.fillRect(x - pw / 2 - 3 * s, hy - 14 * s, pw + 6 * s, 14 * s);
  // urn finial
  g.fillStyle = css(STONE);
  g.beginPath();
  g.ellipse(x, top - 44 * s, 9 * s, 11 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.fillRect(x - 6 * s, top - 36 * s, 12 * s, 4 * s);
  g.fillRect(x - 2 * s, top - 60 * s, 4 * s, 8 * s);
}

/** Moulded horizontal band with a shadow beneath. */
function band(g, x, y, w, h, s, big) {
  g.fillStyle = css(lighten(STONE, 0.12));
  g.fillRect(x - 1, y - h * 0.5, w + 2, h * 0.5);
  g.fillStyle = css(STONE);
  g.fillRect(x - 1, y, w + 2, h * 0.4);
  g.fillStyle = css(darken(STONE, 0.25));
  g.fillRect(x - 1, y + h * 0.4, w + 2, h * 0.15);
  g.fillStyle = linear(g, 0, y + h * 0.55, 0, y + h * (big ? 1.8 : 1.4), [[0, '#3a2a20', 0.35], [1, '#3a2a20', 0]]);
  g.fillRect(x - 1, y + h * 0.55, w + 2, h * (big ? 1.25 : 0.85));
}

/** Patch of fallen plaster revealing bricks. */
function peel(g, x, y, r, rng, s) {
  g.save();
  g.beginPath();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * rng.range(0.6, 1.1);
    const px = x + Math.cos(a) * rr * 1.4, py = y + Math.sin(a) * rr * 0.8;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fillStyle = css('#b2684a');
  g.fill();
  g.clip();
  g.strokeStyle = css('#e3c3a0', 0.7);
  g.lineWidth = Math.max(0.5, 0.8 * s);
  for (let yy = y - r; yy < y + r; yy += 5 * s) {
    g.beginPath();
    g.moveTo(x - r * 1.5, yy);
    g.lineTo(x + r * 1.5, yy);
    g.stroke();
    const off = ((yy / (5 * s)) | 0) % 2 ? 0 : 6 * s;
    for (let xx = x - r * 1.5 + off; xx < x + r * 1.5; xx += 12 * s) {
      g.beginPath();
      g.moveTo(xx, yy);
      g.lineTo(xx, yy + 5 * s);
      g.stroke();
    }
  }
  g.restore();
  g.strokeStyle = css('#ffffff', 0.35);
  g.lineWidth = s;
  g.stroke();
}

/** The open gateway: sunlit street with a 1950s car parked outside. */
function drawStreetThroughGate(g, env, st, x, y, w, h, rng) {
  const { s } = env;
  g.save();
  archPath(g, x, y, w, h);
  g.clip();
  // street sky and opposite building
  g.fillStyle = linear(g, 0, y, 0, y + h, [[0, '#f6d29a'], [1, '#f3c98d']]);
  g.fillRect(x, y, w, h);
  const sy = st.hy - 8 * s; // street level a bit higher (further away)
  g.fillStyle = css('#e9b97b');
  g.fillRect(x, y + h * 0.18, w, sy - y - h * 0.18);
  // windows of the far building
  for (let k = 0; k < 4; k++) {
    g.fillStyle = css('#6a4630');
    g.fillRect(x + w * (0.1 + k * 0.24), y + h * 0.3, w * 0.1, h * 0.22);
    g.fillStyle = css('#2e6a5e');
    g.fillRect(x + w * (0.1 + k * 0.24) - 3 * s, y + h * 0.3, 3 * s, h * 0.22);
  }
  // shadow across the far street
  g.fillStyle = css('#7a4a5a', 0.25);
  g.beginPath();
  g.moveTo(x, sy - h * 0.45);
  g.lineTo(x + w, sy - h * 0.2);
  g.lineTo(x + w, sy);
  g.lineTo(x, sy);
  g.fill();
  // cobbled street
  g.fillStyle = css('#a88a72');
  g.fillRect(x, sy, w, h);
  g.fillStyle = css('#8e7260');
  for (let yy = sy + 2 * s; yy < y + h; yy += 5 * s) for (let xx = x + ((yy / s) % 2) * 3 * s; xx < x + w; xx += 9 * s) g.fillRect(xx, yy, 6 * s, 2.5 * s);
  // the car, seen from the side
  drawClassicCar(g, x + w * 0.5, sy + 6 * s, w * 1.15, rng, s);
  // gate depth shadow on the inside of the opening
  g.fillStyle = linear(g, x, 0, x + w, 0, [[0, '#3a2018', 0.55], [0.15, '#3a2018', 0], [0.85, '#3a2018', 0], [1, '#3a2018', 0.4]]);
  g.fillRect(x, y, w, h);
  g.restore();
  // heavy wooden doors swung open against the jambs
  for (const side of [-1, 1]) {
    const dx = side < 0 ? x - w * 0.08 : x + w + w * 0.0;
    g.fillStyle = css('#6a3a22');
    g.fillRect(dx, y + w * 0.2, w * 0.08, h - w * 0.2);
    g.fillStyle = css('#4a2414');
    for (let k = 1; k < 5; k++) g.fillRect(dx, y + w * 0.2 + (h - w * 0.2) * k / 5, w * 0.08, 2 * s);
  }
  g.strokeStyle = css(lighten(STONE, 0.1));
  g.lineWidth = 8 * s;
  archPath(g, x, y, w, h);
  g.stroke();
}

/** Two-tone 1950s American sedan with chrome and tail fins (side view). */
function drawClassicCar(g, cx, groundY, L, rng, s) {
  const u = L / 100;
  const body = '#38b3a8', roof = '#f4f1e8', chrome = '#e8eef2';
  g.save();
  g.translate(cx, groundY);
  // shadow
  g.fillStyle = css('#000000', 0.3);
  g.beginPath();
  g.ellipse(0, 0, 50 * u, 3 * u, 0, 0, Math.PI * 2);
  g.fill();
  // lower body
  g.fillStyle = linear(g, 0, -26 * u, 0, -4 * u, [[0, lighten(body, 0.25)], [0.5, body], [1, darken(body, 0.35)]]);
  g.beginPath();
  g.moveTo(-48 * u, -8 * u);
  g.lineTo(-49 * u, -18 * u);
  g.lineTo(-44 * u, -21 * u); // tail fin
  g.lineTo(-30 * u, -20 * u);
  g.lineTo(32 * u, -20 * u);
  g.quadraticCurveTo(46 * u, -19 * u, 48 * u, -14 * u);
  g.lineTo(48 * u, -8 * u);
  g.closePath();
  g.fill();
  // cabin
  g.fillStyle = css(roof);
  g.beginPath();
  g.moveTo(-26 * u, -20 * u);
  g.lineTo(-18 * u, -31 * u);
  g.lineTo(14 * u, -31 * u);
  g.lineTo(24 * u, -20 * u);
  g.closePath();
  g.fill();
  // windows
  g.fillStyle = linear(g, 0, -30 * u, 0, -21 * u, [[0, '#9cc8d8'], [1, '#2e4a5a']]);
  g.beginPath();
  g.moveTo(-22 * u, -21 * u);
  g.lineTo(-16.5 * u, -29 * u);
  g.lineTo(-2 * u, -29 * u);
  g.lineTo(-2 * u, -21 * u);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(1 * u, -21 * u);
  g.lineTo(1 * u, -29 * u);
  g.lineTo(12.5 * u, -29 * u);
  g.lineTo(20 * u, -21 * u);
  g.closePath();
  g.fill();
  // two-tone sweep + chrome strip
  g.fillStyle = css(roof);
  g.beginPath();
  g.moveTo(-44 * u, -16 * u);
  g.quadraticCurveTo(-10 * u, -18 * u, 30 * u, -13 * u);
  g.lineTo(30 * u, -11.5 * u);
  g.quadraticCurveTo(-10 * u, -15.5 * u, -44 * u, -14 * u);
  g.fill();
  g.fillStyle = css(chrome);
  g.fillRect(-49 * u, -9.5 * u, 98 * u, 2.6 * u);
  // wheels with whitewalls
  for (const wx of [-30, 30]) {
    g.fillStyle = css(darken(body, 0.55));
    g.beginPath();
    g.arc(wx * u, -8 * u, 9.5 * u, Math.PI, 0);
    g.fill();
    g.fillStyle = css('#151515');
    g.beginPath();
    g.arc(wx * u, -6 * u, 7 * u, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css('#f2f2ee');
    g.beginPath();
    g.arc(wx * u, -6 * u, 4.6 * u, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css('#c9d2d8');
    g.beginPath();
    g.arc(wx * u, -6 * u, 3 * u, 0, Math.PI * 2);
    g.fill();
  }
  // tail light & headlight
  g.fillStyle = css('#e2332a');
  g.fillRect(-49.5 * u, -18 * u, 2.5 * u, 6 * u);
  g.fillStyle = css('#fff6d0');
  g.beginPath();
  g.arc(47 * u, -15 * u, 2 * u, 0, Math.PI * 2);
  g.fill();
  // reflections
  g.fillStyle = css('#ffffff', 0.35);
  g.fillRect(-40 * u, -19 * u, 60 * u, 1.2 * u);
  g.restore();
}

/** Terracotta/cream tile floor in one-point perspective. */
function drawFloor(g, env, st) {
  const { W, H, s } = env;
  const { hy, ey } = st;
  const Zf = 10;
  const f = (hy - ey) * Zf;
  const tile = 70 * s;
  const Tw = tile / (hy - ey);
  const Zmin = f / (H - ey + 1);
  const proj = (X, Z) => [env.cx + (f * X) / Z, ey + f / Z];
  g.fillStyle = css('#c9774f');
  g.fillRect(0, hy, W, H - hy);
  const xr = ((W / 2) * Zf) / f + Tw; // widest at the far row
  let row = 0;
  for (let Z = Zf; Z > Zmin - Tw; Z -= Tw, row++) {
    const Z1 = Math.max(Zmin * 0.9, Z - Tw);
    let col = Math.floor(-xr / Tw);
    for (let X = col * Tw; X < xr; X += Tw, col++) {
      const a = proj(X, Z), b = proj(X + Tw, Z), c = proj(X + Tw, Z1), d = proj(X, Z1);
      const light = (col + row) % 2 === 0;
      // terracotta with variation and cream insets
      const base = light ? '#d98a5f' : '#b9603e';
      const v = ((col * 7919 + row * 104729) % 17) / 17;
      g.fillStyle = css(mix(base, '#7a3a24', v * 0.18));
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.lineTo(c[0], c[1]);
      g.lineTo(d[0], d[1]);
      g.closePath();
      g.fill();
      // small glazed diamond at the corner (classic Spanish pattern)
      if (light) {
        const q = Tw * 0.16;
        const p1 = proj(X - q, Z), p2 = proj(X, Z + q), p3 = proj(X + q, Z), p4 = proj(X, Z - q);
        g.fillStyle = css((col + row) % 4 === 0 ? '#2f7f86' : '#f1dcb8', 0.9);
        g.beginPath();
        g.moveTo(p1[0], p1[1]);
        g.lineTo(p2[0], p2[1]);
        g.lineTo(p3[0], p3[1]);
        g.lineTo(p4[0], p4[1]);
        g.closePath();
        g.fill();
      }
    }
  }
  // grout lines
  g.strokeStyle = css('#efd5b5', 0.55);
  g.lineWidth = Math.max(0.6, s);
  for (let Z = Zf; Z > Zmin; Z -= Tw) {
    const y = ey + f / Z;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  for (let X = Math.floor(-xr / Tw) * Tw; X < xr; X += Tw) {
    const a = proj(X, Zf), b = proj(X, Zmin);
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  }
  // warm light from the left and sheen
  g.fillStyle = linear(g, 0, 0, W, 0, [[0, '#ffc070', 0.28], [0.6, '#ffc070', 0.05], [1, '#302050', 0.3]]);
  g.fillRect(0, hy, W, H - hy);
  g.fillStyle = linear(g, 0, hy, 0, H, [[0, '#ffe2b0', 0.15], [1, '#2a1410', 0.35]]);
  g.fillRect(0, hy, W, H - hy);
}

/** Two-tier stone fountain; water itself is animated in drawTop. */
function drawFountain(g, env, st) {
  const { s } = env;
  const f = st.fountain;
  const stoneL = '#f4ead8', stoneM = '#d8c8ae', stoneD = '#9a8a74';
  // shadow on the floor (sun from the left)
  g.fillStyle = css('#3a1a10', 0.3);
  g.beginPath();
  g.ellipse(f.x + 40 * s, f.y + 6 * s, f.rx * 1.08, f.ry * 1.3, 0, 0, Math.PI * 2);
  g.fill();
  // basin wall
  const sideGrad = linear(g, f.x - f.rx, 0, f.x + f.rx, 0, [[0, stoneL], [0.4, stoneM], [1, stoneD]]);
  g.fillStyle = sideGrad;
  g.beginPath();
  g.ellipse(f.x, f.y, f.rx, f.ry, 0, 0, Math.PI);
  g.lineTo(f.x - f.rx, f.y - f.h);
  g.ellipse(f.x, f.y - f.h, f.rx, f.ry, 0, Math.PI, 0, false);
  g.closePath();
  g.fill();
  // carved mouldings on the basin wall
  g.lineWidth = 1.5 * s;
  for (const [dy, c] of [[0.25, stoneD], [0.32, stoneL], [0.85, stoneD]]) {
    g.strokeStyle = css(c, 0.7);
    g.beginPath();
    g.ellipse(f.x, f.y - f.h * dy, f.rx, f.ry, 0, 0.05, Math.PI - 0.05);
    g.stroke();
  }
  // rim
  g.fillStyle = css(stoneL);
  g.beginPath();
  g.ellipse(f.x, f.y - f.h, f.rx + 8 * s, f.ry + 4 * s, 0, 0, Math.PI * 2);
  g.fill();
  // water surface
  g.fillStyle = linear(g, 0, f.y - f.h - f.ry, 0, f.y - f.h + f.ry, [[0, '#2f7a8a'], [1, '#6cc0c8']]);
  g.beginPath();
  g.ellipse(f.x, f.y - f.h, f.rx - 4 * s, f.ry - 3 * s, 0, 0, Math.PI * 2);
  g.fill();
  // reflection of the warm sky
  g.fillStyle = css('#ffd9a0', 0.25);
  g.beginPath();
  g.ellipse(f.x - f.rx * 0.3, f.y - f.h - f.ry * 0.2, f.rx * 0.4, f.ry * 0.3, 0, 0, Math.PI * 2);
  g.fill();
  // central column (baluster profile)
  const colTop = f.bowlY + 6 * s, colBot = f.y - f.h;
  const prof = [[0, 16], [0.1, 22], [0.2, 14], [0.45, 10], [0.6, 18], [0.75, 12], [0.9, 10], [1, 16]];
  g.fillStyle = linear(g, f.x - 22 * s, 0, f.x + 22 * s, 0, [[0, stoneL], [0.45, stoneM], [1, stoneD]]);
  g.beginPath();
  prof.forEach(([t, r], i) => {
    const y = colBot + (colTop - colBot) * t;
    if (i === 0) g.moveTo(f.x - r * s, y); else g.lineTo(f.x - r * s, y);
  });
  for (let i = prof.length - 1; i >= 0; i--) {
    const [t, r] = prof[i];
    g.lineTo(f.x + r * s, colBot + (colTop - colBot) * t);
  }
  g.closePath();
  g.fill();
  // upper bowl
  g.fillStyle = sideGrad;
  g.beginPath();
  g.ellipse(f.x, f.bowlY, f.bowlR, f.bowlR * 0.2, 0, 0, Math.PI);
  g.quadraticCurveTo(f.x - f.bowlR * 0.4, f.bowlY + 34 * s, f.x, f.bowlY + 36 * s);
  g.quadraticCurveTo(f.x + f.bowlR * 0.4, f.bowlY + 34 * s, f.x + f.bowlR, f.bowlY);
  g.fill();
  g.fillStyle = linear(g, f.x - f.bowlR, 0, f.x + f.bowlR, 0, [[0, stoneL], [0.5, stoneM], [1, stoneD]]);
  g.beginPath();
  g.moveTo(f.x - f.bowlR, f.bowlY);
  g.quadraticCurveTo(f.x - f.bowlR * 0.5, f.bowlY + 38 * s, f.x, f.bowlY + 38 * s);
  g.quadraticCurveTo(f.x + f.bowlR * 0.5, f.bowlY + 38 * s, f.x + f.bowlR, f.bowlY);
  g.ellipse(f.x, f.bowlY, f.bowlR, f.bowlR * 0.2, 0, 0, Math.PI, false);
  g.fill();
  g.fillStyle = css(stoneL);
  g.beginPath();
  g.ellipse(f.x, f.bowlY, f.bowlR, f.bowlR * 0.2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = css('#5aaab4');
  g.beginPath();
  g.ellipse(f.x, f.bowlY, f.bowlR - 5 * s, f.bowlR * 0.2 - 3 * s, 0, 0, Math.PI * 2);
  g.fill();
  // finial / spout
  g.fillStyle = linear(g, f.x - 10 * s, 0, f.x + 10 * s, 0, [[0, stoneL], [1, stoneD]]);
  g.beginPath();
  g.moveTo(f.x - 8 * s, f.bowlY);
  g.quadraticCurveTo(f.x - 14 * s, f.topY + 20 * s, f.x - 5 * s, f.topY + 4 * s);
  g.lineTo(f.x + 5 * s, f.topY + 4 * s);
  g.quadraticCurveTo(f.x + 14 * s, f.topY + 20 * s, f.x + 8 * s, f.bowlY);
  g.fill();
  g.beginPath();
  g.arc(f.x, f.topY, 7 * s, 0, Math.PI * 2);
  g.fill();
}

/** Terracotta pot with a leafy areca-style plant. */
function drawPot(g, x, y, r, rng, s) {
  // plant fronds
  const fronds = 9;
  for (let i = 0; i < fronds; i++) {
    const a = -Math.PI / 2 + (i / (fronds - 1) - 0.5) * 2.2 + rng.range(-0.1, 0.1);
    const len = r * rng.range(1.6, 2.4);
    const ex = x + Math.cos(a) * len, ey = y - r * 1.1 + Math.sin(a) * len * 0.9 + len * 0.25;
    const cx = x + Math.cos(a) * len * 0.45, cy = y - r * 1.1 + Math.sin(a) * len * 0.8;
    const n = 14;
    for (let k = 1; k <= n; k++) {
      const t = k / n, it = 1 - t;
      const px = it * it * x + 2 * it * t * cx + t * t * ex;
      const py = it * it * (y - r * 1.1) + 2 * it * t * cy + t * t * ey;
      const ll = r * 0.55 * Math.sin(Math.PI * t) + 2 * s;
      g.strokeStyle = css(mix('#4f8f3a', '#1d4422', 0.2 + 0.5 * Math.max(0, Math.cos(a)) * t));
      g.lineWidth = Math.max(1, r * 0.05);
      g.lineCap = 'round';
      for (const sd of [-1, 1]) {
        g.beginPath();
        g.moveTo(px, py);
        g.quadraticCurveTo(px + sd * ll * 0.5, py + ll * 0.1, px + sd * ll * 0.8, py + ll * 0.55);
        g.stroke();
      }
    }
    g.strokeStyle = css('#3e6a2a');
    g.lineWidth = Math.max(1, r * 0.04);
    g.beginPath();
    g.moveTo(x, y - r * 1.1);
    g.quadraticCurveTo(cx, cy, ex, ey);
    g.stroke();
  }
  // pot
  g.fillStyle = linear(g, x - r, 0, x + r, 0, [[0, '#e08a58'], [0.4, '#c0623a'], [1, '#7a3620']]);
  g.beginPath();
  g.moveTo(x - r, y - r * 1.2);
  g.lineTo(x + r, y - r * 1.2);
  g.lineTo(x + r * 0.72, y);
  g.lineTo(x - r * 0.72, y);
  g.closePath();
  g.fill();
  g.fillStyle = css('#d97c4c');
  roundRect(g, x - r * 1.08, y - r * 1.32, r * 2.16, r * 0.22, r * 0.05);
  g.fill();
  g.fillStyle = css('#000000', 0.25);
  g.beginPath();
  g.ellipse(x + r * 0.3, y, r * 1.1, r * 0.14, 0, 0, Math.PI * 2);
  g.fill();
  // painted band
  g.strokeStyle = css('#f0d6a8', 0.7);
  g.lineWidth = Math.max(1, r * 0.04);
  g.beginPath();
  g.moveTo(x - r * 0.9, y - r * 0.85);
  g.lineTo(x + r * 0.9, y - r * 0.85);
  g.stroke();
}

