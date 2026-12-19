// Big city by night: a Miami / modern-Havana skyline over a bay, seen from a
// rooftop terrace.
// back = night sky, moon, three depths of towers with lit windows, bay with
// reflections, cable-stayed bridge; mid = twinkling stars and windows,
// colour-cycling crown lights, blinking beacons, bridge traffic, water
// shimmer, plane & helicopter; front = rooftop terrace with glass railing,
// planters, palms, lanterns; top = lantern glow.

import {
  css, mix, lighten, darken, linear, radial, glow, glowEllipse, makeCanvas, makeSprite, drawSprite,
  drawPalmCrown, drawTrunk, floorQuads, fillQuad, roundRect,
} from './kit.js';

const WARM = ['#ffd890', '#ffe8b0', '#ffc070', '#fff4d8'];
const COOL = ['#bfe0ff', '#d8f0ff', '#a0d0ff'];
const CROWN = ['#ff3aa8', '#30e0ff', '#a050ff', '#40ffa0', '#ffb030'];

export default {
  id: 'big_city_night',
  name: { en: 'City Lights', sv: 'Storstadsnatt' },
  mood: 'night',
  vignette: 0.55,

  setup(env) {
    const { W, H, s, rng, cx } = env;
    const portrait = H > W;
    const hy = Math.round(H * (portrait ? 0.48 : 0.55));
    const st = { portrait, hy };
    st.bridgeY = hy + 70 * s;
    st.terraceY = hy + (portrait ? 160 : 210) * s;
    st.moon = { x: cx + Math.min(W * 0.36, 700 * s), y: hy * 0.24, r: 44 * s };
    // generate the skyline (3 depth layers)
    st.layers = [buildLayer(env, st, 0), buildLayer(env, st, 1), buildLayer(env, st, 2)];
    // twinkling windows: a sample of window positions toggled over time
    st.twinkle = [];
    for (const layer of st.layers) for (const b of layer) {
      for (let i = 0; i < b.wins.length; i += 23) st.twinkle.push({ w: b.wins[i], ph: rng() * 100, sp: rng.range(0.05, 0.2) });
    }
    // beacons on antennas, crown lights
    st.beacons = [];
    st.crowns = [];
    for (const layer of st.layers) for (const b of layer) {
      if (b.antenna) st.beacons.push({ x: b.x + b.w / 2, y: b.top - b.antenna, ph: rng() * 6 });
      if (b.crown) st.crowns.push({ b, c: rng.int(0, CROWN.length - 1), ph: rng() * 10 });
    }
    // stars only where the sky is visible above the skyline
    st.stars = [];
    for (let i = 0; i < Math.round(220 * env.pm) + 40; i++) {
      const x = rng() * W, y = rng() * hy * 0.85;
      if (y > skylineTop(st, x) - 6 * s) continue;
      st.stars.push({ x, y, r: rng.range(0.6, 1.8) * s, ph: rng() * 6, sp: rng.range(1, 3) });
    }
    // bridge traffic: two lanes, headlights one way and tail lights the other
    st.cars = [];
    for (let i = 0; i < Math.round(36 * Math.max(0.5, env.pm)); i++) st.cars.push({ x: rng() * W, lane: i % 2, v: rng.range(80, 140) * s });
    st.plane = { x: rng() * W, y: hy * 0.18, v: 30 * s };
    st.heli = { x: W * 0.2, y: hy * 0.45, t: 0 };
    st.shimmer = [];
    for (let i = 0; i < Math.round(120 * env.pm); i++) st.shimmer.push({ x: rng() * W, y: rng(), w: rng.range(6, 26) * s, ph: rng() * 6 });
    // terrace lanterns
    st.lanterns = [];
    for (const side of [-1, 1]) st.lanterns.push({ x: cx + side * Math.min(W * 0.33, 600 * s), y: H - 60 * s, ph: rng() * 6 });
    return st;
  },

  bake(g, env, st) {
    const { W, s, rng } = env;
    const { hy } = st;
    // sky with city glow near the horizon
    g.fillStyle = linear(g, 0, 0, 0, hy, [[0, '#03061a'], [0.45, '#0e1440'], [0.78, '#3a1e5a'], [0.93, '#8a3a6a'], [1, '#d86a5a']]);
    g.fillRect(0, 0, W, hy + 2);
    // milky haze band
    glowEllipse(g, W * 0.3, hy * 0.25, W * 0.5, hy * 0.12, '#3a4a8a', 0.25);
    // moon
    const m = st.moon;
    glow(g, m.x, m.y, m.r * 6, '#8aa0e0', 0.35);
    glow(g, m.x, m.y, m.r * 2.2, '#e8eeff', 0.5);
    g.fillStyle = radial(g, m.x - m.r * 0.3, m.y - m.r * 0.3, 0, m.r * 1.2, [[0, '#ffffff'], [0.7, '#e8e8f0'], [1, '#c8c8d8']]);
    g.beginPath();
    g.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = css('#a8a8c0', 0.45);
    for (const [dx, dy, r] of [[-0.3, -0.2, 0.22], [0.25, 0.1, 0.16], [-0.05, 0.4, 0.12], [0.35, -0.35, 0.1]]) {
      g.beginPath();
      g.arc(m.x + dx * m.r, m.y + dy * m.r, r * m.r, 0, Math.PI * 2);
      g.fill();
    }
    // skyline layers, far to near
    st.layers.forEach((layer, li) => {
      for (const b of layer) drawTower(g, b, li, s, rng);
      // atmospheric haze between layers
      if (li < 2) {
        g.fillStyle = linear(g, 0, hy - 400 * s, 0, hy, [[0, '#6a3a7a', 0], [1, '#c86a7a', li === 0 ? 0.35 : 0.18]]);
        g.fillRect(0, hy - 400 * s, W, 400 * s);
      }
    });
    // bay water + mirrored skyline
    const water0 = hy, water1 = st.terraceY + 40 * s;
    g.fillStyle = linear(g, 0, water0, 0, water1, [[0, '#2a1a4a'], [0.3, '#0e1030'], [1, '#04061a']]);
    g.fillRect(0, water0, W, water1 - water0);
    const refl = makeCanvas(g.canvas.width, g.canvas.height);
    refl.getContext('2d').drawImage(g.canvas, 0, 0);
    const dpr = env.dpr;
    const rh = Math.min(hy, water1 - water0);
    g.save();
    g.beginPath();
    g.rect(0, water0, W, water1 - water0);
    g.clip();
    g.globalAlpha = 0.45;
    g.translate(0, water0 * 2);
    g.scale(1, -1);
    g.drawImage(refl, 0, (water0 - rh) * dpr, refl.width, rh * dpr, 0, water0 - rh, W, rh);
    g.restore();
    // ripple bands break up the reflection
    for (let y = water0; y < water1; y += rng.range(2, 6) * s) {
      g.fillStyle = css('#060820', rng.range(0.15, 0.5));
      g.fillRect(0, y, W, rng.range(1, 2.5) * s);
    }
    g.fillStyle = linear(g, 0, water0, 0, water1, [[0, '#ff7a6a', 0.12], [0.5, '#000010', 0.2], [1, '#000010', 0.5]]);
    g.fillRect(0, water0, W, water1 - water0);
    // moon path on the water
    for (let i = 0; i < 40; i++) {
      const y = water0 + 4 * s + i * (water1 - water0) / 40;
      const w = (8 + i * 2.2) * s * rng.range(0.4, 1.2);
      g.fillStyle = css('#d8e0ff', 0.28 - i * 0.005);
      g.fillRect(m.x - w / 2 + rng.range(-6, 6) * s, y, w, 1.5 * s);
    }
    // cable-stayed bridge across the bay
    drawBridge(g, env, st);
    env.grade(g);
  },

  bakeFront(g, env, st) {
    const { W, H, s, rng, cx } = env;
    const ty = st.terraceY;
    // terrace floor: large porcelain tiles reflecting the city glow
    floorQuads(W, H, cx, st.hy - 60 * s, ty, 110 * s, (q, c, r) => {
      g.fillStyle = css(mix('#2a2638', '#3a3448', ((c * 13 + r * 7) % 5) / 5));
      fillQuad(g, q);
      g.strokeStyle = css('#14121e', 0.9);
      g.lineWidth = Math.max(0.7, s);
      g.stroke();
    });
    g.fillStyle = linear(g, 0, ty, 0, H, [[0, '#d86a8a', 0.18], [0.5, '#000000', 0.1], [1, '#000000', 0.45]]);
    g.fillRect(0, ty, W, H - ty);
    // glass balustrade with steel posts and handrail
    const rh = 86 * s, top = ty - rh;
    g.fillStyle = css('#a0c8ff', 0.1);
    g.fillRect(0, top, W, rh);
    g.fillStyle = linear(g, 0, top, 0, ty, [[0, '#ffffff', 0.08], [1, '#ffffff', 0]]);
    g.fillRect(0, top, W, rh * 0.3);
    for (let x = (cx % (170 * s)) - 170 * s; x < W + 10; x += 170 * s) {
      g.fillStyle = linear(g, x - 4 * s, 0, x + 4 * s, 0, [[0, '#8a8aa0'], [0.5, '#d8d8e8'], [1, '#4a4a5a']]);
      g.fillRect(x - 3 * s, top, 6 * s, rh);
      // reflection streak on each glass panel
      g.fillStyle = css('#ffffff', 0.07);
      g.beginPath();
      g.moveTo(x + 30 * s, top);
      g.lineTo(x + 60 * s, top);
      g.lineTo(x + 30 * s, ty);
      g.lineTo(x, ty);
      g.fill();
    }
    g.fillStyle = linear(g, 0, top - 6 * s, 0, top + 4 * s, [[0, '#f0f0ff'], [1, '#6a6a80']]);
    g.fillRect(0, top - 6 * s, W, 9 * s);
    g.fillStyle = css('#1a1826');
    g.fillRect(0, ty - 6 * s, W, 8 * s);
    // planters with palms and agaves at both sides
    for (const side of [-1, 1]) {
      const px = cx + side * Math.min(W * 0.46, 860 * s);
      drawPlanter(g, env, px, H - 30 * s, side, rng);
    }
    // lantern bodies (glow animated)
    for (const l of st.lanterns) {
      g.fillStyle = css('#0e0c14');
      roundRect(g, l.x - 16 * s, l.y - 50 * s, 32 * s, 50 * s, 5 * s);
      g.fill();
      g.fillStyle = css('#ffcf80', 0.85);
      g.fillRect(l.x - 10 * s, l.y - 42 * s, 20 * s, 34 * s);
      g.fillStyle = css('#0e0c14');
      g.fillRect(l.x - 1.5 * s, l.y - 42 * s, 3 * s, 34 * s);
      g.fillRect(l.x - 20 * s, l.y - 56 * s, 40 * s, 7 * s);
    }
    env.grade(g);
  },

  update(dt, env, st) {
    const { W, s } = env;
    for (const c of st.cars) {
      c.x += (c.lane ? -1 : 1) * c.v * dt;
      if (c.x > W + 20 * s) c.x = -20 * s;
      if (c.x < -20 * s) c.x = W + 20 * s;
    }
    st.plane.x += st.plane.v * dt;
    if (st.plane.x > W + 40 * s) st.plane.x = -40 * s;
    st.heli.t += dt;
    st.heli.x = W * (0.5 + 0.42 * Math.sin(st.heli.t * 0.05));
    st.heli.y = st.hy * (0.42 + 0.05 * Math.sin(st.heli.t * 0.3));
  },

  drawMid(g, env, st) {
    const { s, t } = env;
    const { hy } = st;
    // stars
    for (const p of st.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(t * p.sp + p.ph));
      g.fillStyle = css('#ffffff', a);
      g.fillRect(p.x, p.y, p.r, p.r);
    }
    // plane (blinking) and helicopter with searchlight
    const pl = st.plane;
    g.fillStyle = css('#ff3030', Math.sin(t * 6) > 0.6 ? 1 : 0.25);
    g.fillRect(pl.x, pl.y, 2.5 * s, 2.5 * s);
    g.fillStyle = css('#ffffff', Math.sin(t * 6 + 2) > 0.8 ? 1 : 0.2);
    g.fillRect(pl.x + 10 * s, pl.y + 1 * s, 2 * s, 2 * s);
    const h = st.heli;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = linear(g, 0, h.y, 0, hy, [[0, '#e8f0ff', 0.1], [1, '#e8f0ff', 0]]);
    g.beginPath();
    g.moveTo(h.x - 2 * s, h.y);
    g.lineTo(h.x + 2 * s, h.y);
    g.lineTo(h.x + 60 * s + Math.sin(t * 0.7) * 40 * s, hy);
    g.lineTo(h.x - 20 * s + Math.sin(t * 0.7) * 40 * s, hy);
    g.fill();
    g.restore();
    g.fillStyle = css('#05050c');
    g.beginPath();
    g.ellipse(h.x, h.y, 9 * s, 4 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(h.x - 22 * s, h.y - 1 * s, 14 * s, 2 * s);
    g.fillRect(h.x - 16 * s + Math.sin(t * 40) * 14 * s, h.y - 5.5 * s, 2 * s, 1.5 * s);
    g.fillRect(h.x - 14 * s, h.y - 6 * s, 28 * s, 1 * s);
    glow(g, h.x + 6 * s, h.y + 2 * s, 8 * s, '#ff3030', Math.sin(t * 5) > 0 ? 0.9 : 0.2, true);
    // windows switching on and off
    for (const tw of st.twinkle) {
      const on = Math.sin(t * tw.sp + tw.ph) > 0;
      g.fillStyle = on ? css(tw.w[4]) : css('#0a0c1e', 0.9);
      g.fillRect(tw.w[0], tw.w[1], tw.w[2], tw.w[3]);
    }
    // colour-cycling crown lights (Miami style)
    for (const c of st.crowns) {
      const b = c.b;
      const k = Math.floor((t * 0.25 + c.ph)) % CROWN.length;
      const col = CROWN[(c.c + k) % CROWN.length];
      const pulse = 0.7 + 0.3 * Math.sin(t * 1.5 + c.ph);
      g.save();
      g.strokeStyle = css(col, 0.9 * pulse);
      g.lineWidth = 2 * s;
      crownPath(g, b);
      g.stroke();
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = css(col, 0.25 * pulse);
      g.lineWidth = 8 * s;
      g.stroke();
      g.restore();
      // reflected colour on the water
      glowEllipse(g, b.x + b.w / 2, hy + (hy - b.top) * 0.35, b.w * 0.6, 40 * s, col, 0.12 * pulse);
    }
    // antenna beacons
    for (const bc of st.beacons) {
      const on = Math.sin(t * 2.2 + bc.ph) > 0.4;
      if (on) glow(g, bc.x, bc.y, 9 * s, '#ff2a2a', 0.95, true);
    }
    // water shimmer
    g.save();
    g.globalCompositeOperation = 'lighter';
    const w0 = hy, w1 = st.bridgeY - 8 * s;
    for (const sh of st.shimmer) {
      const a = Math.sin(t * 1.5 + sh.ph);
      if (a < 0.3) continue;
      const y = w0 + sh.y * (st.terraceY - w0);
      if (y > w1 && y < st.bridgeY + 10 * s) continue;
      g.fillStyle = css('#ffd8b0', (a - 0.3) * 0.35);
      g.fillRect(sh.x + Math.sin(t * 0.5 + sh.ph) * 10 * s, y, sh.w, 1.4 * s);
    }
    g.restore();
    // traffic light-trails on the bridge
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const c of st.cars) {
      const y = st.bridgeY - (c.lane ? 3 : 7) * s;
      const dir = c.lane ? -1 : 1;
      const col = c.lane ? '#ff3a2a' : '#fff4d0';
      g.fillStyle = linear(g, c.x - dir * 40 * s, 0, c.x, 0, [[0, col, 0], [1, col, 0.85]]);
      g.fillRect(Math.min(c.x, c.x - dir * 40 * s), y - 1 * s, 40 * s, 2.2 * s);
      glow(g, c.x, y, 6 * s, col, 0.8, true);
    }
    g.restore();
  },

  drawTop(g, env, st) {
    const { s, t } = env;
    for (const l of st.lanterns) {
      const fl = 0.9 + 0.1 * Math.sin(t * 8 + l.ph) * Math.sin(t * 3 + l.ph);
      glow(g, l.x, l.y - 25 * s, 160 * s * fl, '#ffb050', 0.4);
      glowEllipse(g, l.x, l.y + 4 * s, 120 * s, 18 * s, '#ffb050', 0.35 * fl);
    }
  },
};

/** Generate one skyline layer: 0 = far, 1 = mid (downtown), 2 = near sides. */
function buildLayer(env, st, li) {
  const { W, s, rng, cx } = env;
  const { hy } = st;
  const out = [];
  let x = -rng.range(0, 60) * s;
  const scale = [0.55, 1, 1.25][li];
  while (x < W + 40 * s) {
    const w = rng.range(46, 110) * s * scale;
    // downtown cluster: taller near a focal point right of centre
    const d = (x + w / 2 - (cx + W * 0.08)) / Math.max(W * 0.5, 500 * s);
    const bump = Math.exp(-d * d * 2.5);
    let h = (li === 0 ? rng.range(60, 180) : li === 1 ? rng.range(90, 230) + bump * rng.range(120, 300) : rng.range(160, 380)) * s;
    if (li === 2 && Math.abs(x + w / 2 - cx) < Math.min(W * 0.28, 520 * s)) { x += w; continue; } // keep the centre open
    h = Math.min(h, hy - 30 * s);
    const type = rng.int(0, 5);
    const b = {
      x, w, top: hy - h, type, li,
      base: mix(li === 0 ? '#2a2450' : li === 1 ? '#161638' : '#0c0c22', '#3a2a5a', rng() * 0.3),
      antenna: rng() < (li === 2 ? 0.3 : 0.2) ? rng.range(20, 60) * s : 0,
      crown: li > 0 && rng() < 0.28,
      wins: [],
    };
    // windows: punched grid, lit floor bands (glass towers) or vertical slits
    const style = li === 0 ? 0 : rng.int(0, 2);
    const cw = (li === 0 ? 5 : 7) * s * scale, rhgt = (li === 0 ? 7 : 9) * s * scale;
    const pLit = li === 0 ? 0.22 : rng.range(0.2, 0.5);
    const warm = rng() < 0.65;
    const col = () => (warm ? rng.pick(WARM) : rng.pick(COOL));
    const y0 = b.top + rhgt * (b.type === 0 ? 1.6 : 1 + w / rhgt * 0.55);
    for (let yy = y0; yy < hy - rhgt; yy += rhgt) {
      if (style === 1) {
        if (rng() > pLit + 0.15) continue;
        const segs = rng.int(1, 4);
        const sw = (w - cw) / segs;
        const c = col();
        for (let k = 0; k < segs; k++) if (rng() < 0.75) b.wins.push([x + cw / 2 + k * sw, yy, sw - 1.5 * s, rhgt * 0.38, c]);
      } else {
        const ww = style === 2 ? cw * 0.25 : cw * 0.5, wh = style === 2 ? rhgt * 0.8 : rhgt * 0.5;
        for (let xx = x + cw * 0.6; xx < x + w - cw * 0.6; xx += cw) {
          if (rng() > pLit) continue;
          b.wins.push([xx, yy, ww, wh, col()]);
        }
      }
    }
    if (li > 0 && rng() < 0.3) b.base = mix(b.base, '#1a4a6a', 0.5); // glass tower tint
    out.push(b);
    x += w + (li === 2 ? rng.range(20, 120) * s : rng.range(-6, 10) * s);
  }
  return out;
}

function skylineTop(st, x) {
  let top = st.hy;
  for (const layer of st.layers) for (const b of layer) if (x >= b.x && x <= b.x + b.w) top = Math.min(top, b.top - b.antenna);
  return top;
}

function crownPath(g, b) {
  const { x, w, top, type } = b;
  g.beginPath();
  if (type === 1) {
    // stepped art-deco top
    g.moveTo(x, top + w * 0.3);
    g.lineTo(x + w * 0.15, top + w * 0.3);
    g.lineTo(x + w * 0.15, top + w * 0.12);
    g.lineTo(x + w * 0.35, top + w * 0.12);
    g.lineTo(x + w * 0.35, top);
    g.lineTo(x + w * 0.65, top);
    g.lineTo(x + w * 0.65, top + w * 0.12);
    g.lineTo(x + w * 0.85, top + w * 0.12);
    g.lineTo(x + w * 0.85, top + w * 0.3);
    g.lineTo(x + w, top + w * 0.3);
  } else if (type === 2) {
    g.moveTo(x, top + w * 0.5);
    g.lineTo(x + w / 2, top);
    g.lineTo(x + w, top + w * 0.5);
  } else if (type === 3) {
    g.moveTo(x, top + w * 0.4);
    g.lineTo(x + w, top);
  } else if (type === 4) {
    g.moveTo(x, top + w * 0.5);
    g.quadraticCurveTo(x + w / 2, top - w * 0.3, x + w, top + w * 0.5);
  } else {
    g.moveTo(x, top);
    g.lineTo(x + w, top);
    g.moveTo(x, top + 14);
    g.lineTo(x + w, top + 14);
  }
}

function drawTower(g, b, li, s, rng) {
  const { x, w, top, type } = b;
  const hyBase = 4000; // draw to well below the horizon; water covers the rest
  g.fillStyle = linear(g, x, 0, x + w, 0, [[0, lighten(b.base, 0.12)], [0.25, b.base], [1, darken(b.base, 0.35)]]);
  g.beginPath();
  if (type === 1) {
    g.moveTo(x, hyBase);
    g.lineTo(x, top + w * 0.3);
    g.lineTo(x + w * 0.15, top + w * 0.3);
    g.lineTo(x + w * 0.15, top + w * 0.12);
    g.lineTo(x + w * 0.35, top + w * 0.12);
    g.lineTo(x + w * 0.35, top);
    g.lineTo(x + w * 0.65, top);
    g.lineTo(x + w * 0.65, top + w * 0.12);
    g.lineTo(x + w * 0.85, top + w * 0.12);
    g.lineTo(x + w * 0.85, top + w * 0.3);
    g.lineTo(x + w, top + w * 0.3);
    g.lineTo(x + w, hyBase);
  } else if (type === 2) {
    g.moveTo(x, hyBase);
    g.lineTo(x, top + w * 0.5);
    g.lineTo(x + w / 2, top);
    g.lineTo(x + w, top + w * 0.5);
    g.lineTo(x + w, hyBase);
  } else if (type === 3) {
    g.moveTo(x, hyBase);
    g.lineTo(x, top + w * 0.4);
    g.lineTo(x + w, top);
    g.lineTo(x + w, hyBase);
  } else if (type === 4) {
    g.moveTo(x, hyBase);
    g.lineTo(x, top + w * 0.5);
    g.quadraticCurveTo(x + w / 2, top - w * 0.3, x + w, top + w * 0.5);
    g.lineTo(x + w, hyBase);
  } else {
    g.rect(x, top, w, hyBase - top);
  }
  g.fill();
  // spire for type 2 tops
  if (type === 2 && li > 0) {
    g.fillStyle = css(b.base);
    g.fillRect(x + w / 2 - 1.5 * s, top - 50 * s, 3 * s, 52 * s);
  }
  if (b.antenna) {
    g.strokeStyle = css('#3a3a5a');
    g.lineWidth = 1.5 * s;
    g.beginPath();
    g.moveTo(x + w / 2, top);
    g.lineTo(x + w / 2, top - b.antenna);
    g.stroke();
  }
  // windows
  for (const wn of b.wins) {
    g.fillStyle = css(wn[4], li === 0 ? 0.6 : 0.9);
    g.fillRect(wn[0], wn[1], wn[2], wn[3]);
  }
  if (li > 0) {
    // window glow bleeding on a few floors, moonlit rim on the right edge
    for (let k = 0; k < 2; k++) {
      if (!b.wins.length) break;
      const wn = b.wins[rng.int(0, b.wins.length - 1)];
      glow(g, wn[0], wn[1], 30 * s, wn[4], 0.15);
    }
    g.fillStyle = css('#8aa0e0', 0.25);
    g.fillRect(x + w - 2 * s, top + 4 * s, 2 * s, 3000);
  }
}

function drawBridge(g, env, st) {
  const { W, s, cx } = env;
  const y = st.bridgeY;
  const pylons = [cx - Math.min(W * 0.3, 560 * s), cx + Math.min(W * 0.3, 560 * s)];
  const ph = 190 * s;
  // cables
  g.strokeStyle = css('#c8d0f0', 0.5);
  g.lineWidth = 1 * s;
  for (const px of pylons) {
    for (let k = 1; k <= 9; k++) {
      for (const d of [-1, 1]) {
        g.beginPath();
        g.moveTo(px, y - ph + k * 6 * s);
        g.lineTo(px + d * k * 34 * s, y - 4 * s);
        g.stroke();
      }
    }
  }
  // deck with lights
  g.fillStyle = css('#0a0a1a');
  g.fillRect(0, y - 4 * s, W, 10 * s);
  g.fillStyle = css('#3a3a5a');
  g.fillRect(0, y - 5 * s, W, 1.5 * s);
  for (let x = 0; x < W; x += 34 * s) glow(g, x, y - 12 * s, 10 * s, '#ffd890', 0.6, true);
  for (let x = 0; x < W; x += 34 * s) {
    g.fillStyle = css('#1a1a2a');
    g.fillRect(x - 0.6 * s, y - 12 * s, 1.2 * s, 8 * s);
  }
  // piers
  for (let x = (cx % (220 * s)); x < W; x += 220 * s) {
    g.fillStyle = css('#08081a');
    g.fillRect(x - 5 * s, y + 6 * s, 10 * s, 40 * s);
  }
  // pylons (A-frame), lit from below
  for (const px of pylons) {
    g.fillStyle = linear(g, 0, y - ph, 0, y + 40 * s, [[0, '#b8c0e8'], [1, '#4a4a7a']]);
    g.beginPath();
    g.moveTo(px - 18 * s, y + 40 * s);
    g.lineTo(px - 3 * s, y - ph);
    g.lineTo(px + 3 * s, y - ph);
    g.lineTo(px + 18 * s, y + 40 * s);
    g.lineTo(px + 10 * s, y + 40 * s);
    g.lineTo(px, y - ph + 40 * s);
    g.lineTo(px - 10 * s, y + 40 * s);
    g.fill();
    glow(g, px, y - ph - 4 * s, 8 * s, '#ff3030', 0.9, true);
  }
}

function drawPlanter(g, env, x, y, side, rng) {
  const { s, dpr } = env;
  // palm behind
  drawTrunk(g, x + side * 30 * s, y - 70 * s, x + side * 10 * s, y - 420 * s, 18 * s, 12 * s, { light: '#3a3448', mid: '#24202e', dark: '#100e18' }, { rings: 1, bend: -side * 20 * s });
  const crown = makeSprite(500 * s, 400 * s, 250 * s, 160 * s, dpr, (cg) =>
    drawPalmCrown(cg, rng, 190 * s, { leaf: '#1a2a2a', light: '#3a5a5a', dark: '#0a1214', stem: '#1a2422' }, { fronds: 15 }));
  drawSprite(g, crown, x + side * 10 * s, y - 420 * s);
  // agave / spiky plant
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (i / 15 - 0.5) * 2.6;
    const len = rng.range(60, 110) * s;
    g.fillStyle = css(mix('#2a4a4a', '#0e1a1c', rng()));
    g.beginPath();
    g.moveTo(x - side * 60 * s - 6 * s, y - 80 * s);
    g.quadraticCurveTo(x - side * 60 * s + Math.cos(a) * len * 0.5, y - 80 * s + Math.sin(a) * len * 0.6, x - side * 60 * s + Math.cos(a) * len, y - 80 * s + Math.sin(a) * len * 0.9);
    g.lineTo(x - side * 60 * s + 6 * s, y - 80 * s);
    g.fill();
  }
  // concrete planter box
  g.fillStyle = linear(g, x - 130 * s, 0, x + 130 * s, 0, [[0, '#3a3644'], [0.5, '#4a4656'], [1, '#22202a']]);
  g.fillRect(x - 130 * s, y - 90 * s, 260 * s, 90 * s);
  g.fillStyle = css('#5a5668');
  g.fillRect(x - 134 * s, y - 94 * s, 268 * s, 8 * s);
  g.fillStyle = linear(g, 0, y - 86 * s, 0, y - 60 * s, [[0, '#ffb050', 0.25], [1, '#ffb050', 0]]);
  g.fillRect(x - 130 * s, y - 86 * s, 260 * s, 26 * s);
}
