// Faces: head shape, ears, eyes, eyelids, brows, nose, mouth and facial hair.
//
// Everything is drawn in the character's 400x500 design space with the eye
// line at y=150 and the face centred on x=200. Parts that animate (eyelids,
// brows, mouth) are produced by the *Path functions below, which the rig
// calls again whenever the expression changes.

import { f, mix, shade, rng } from './util.js';

export const HX = 200;
export const EYE_Y = 150;

const FACE_SHAPES = {
  oval: { tw: 49, cw: 52, jw: 40, chw: 13, jawY: 196, chinY: 216 },
  round: { tw: 51, cw: 57, jw: 47, chw: 19, jawY: 199, chinY: 213 },
  square: { tw: 51, cw: 54, jw: 50, chw: 23, jawY: 202, chinY: 216 },
  long: { tw: 46, cw: 48, jw: 38, chw: 14, jawY: 203, chinY: 224 },
  heart: { tw: 54, cw: 53, jw: 35, chw: 9, jawY: 193, chinY: 214 },
  diamond: { tw: 44, cw: 56, jw: 38, chw: 11, jawY: 196, chinY: 217 },
};

const EYE_SHAPES = {
  almond: { ew: 13.6, eh: 6.7, tilt: 1.8, lid: 0.86 },
  round: { ew: 13, eh: 7.9, tilt: 0.2, lid: 0.9 },
  hooded: { ew: 14, eh: 6.2, tilt: 0.6, lid: 0.76 },
  narrow: { ew: 14, eh: 5.3, tilt: 1.3, lid: 0.82 },
  down: { ew: 13.6, eh: 6.6, tilt: -1.8, lid: 0.84 },
};

const NOSES = {
  straight: { w: 9, tip: 178, r: 5.5, bump: 0, skew: 0 },
  button: { w: 8.2, tip: 175, r: 6.2, bump: -1, skew: 0 },
  roman: { w: 9.6, tip: 180, r: 5.2, bump: 2.5, skew: 0 },
  wide: { w: 12.5, tip: 177, r: 7, bump: 0, skew: 0 },
  broken: { w: 10.5, tip: 179, r: 6.4, bump: 1.8, skew: 2.6 },
  aquiline: { w: 9, tip: 181.5, r: 4.6, bump: 3, skew: 0 },
};

/** Derive the face geometry from traits. */
export function faceGeom(t) {
  const s = { ...(FACE_SHAPES[t.face] || FACE_SHAPES.oval) };
  s.jw = Math.min(s.jw * (t.jaw || 1), s.cw - 5);
  s.top = 84;
  const e = EYE_SHAPES[t.eyes] || EYE_SHAPES.almond;
  const n = { ...(NOSES[t.nose] || NOSES.straight) };
  n.w *= t.noseW || 1;
  const spacing = t.eyeGap || 24.5;
  const mouthY = 197 + (s.chinY - 216) * 0.35;
  return { ...s, eye: e, nose: n, spacing, mouthY, mouthW: 18 * (t.mouthW || 1) };
}

export function facePath(g) {
  const { tw, cw, jw, chw, jawY, chinY, top } = g;
  const R = (dx) => HX + dx, L = (dx) => HX - dx;
  return (
    `M${HX},${top}C${f(R(tw * 0.62))},${top},${R(tw)},${top + 22},${R(tw)},122` +
    `C${R(tw)},138,${R(cw)},146,${R(cw)},160` +
    `C${R(cw)},177,${f(R(jw + 4))},${jawY - 10},${f(R(jw))},${jawY}` +
    `C${f(R(jw - 6))},${jawY + 10},${R(chw + 7)},${chinY},${HX},${chinY}` +
    `C${L(chw + 7)},${chinY},${f(L(jw - 6))},${jawY + 10},${f(L(jw))},${jawY}` +
    `C${f(L(jw + 4))},${jawY - 10},${L(cw)},177,${L(cw)},160` +
    `C${L(cw)},146,${L(tw)},138,${L(tw)},122` +
    `C${L(tw)},${top + 22},${f(L(tw * 0.62))},${top},${HX},${top}Z`
  );
}

// ---- eyes ------------------------------------------------------------------

/** Geometry of one eye; side = -1 (screen left) or +1 (screen right). */
export function eyeGeom(g, side) {
  const e = g.eye;
  const ex = HX + side * g.spacing;
  const inner = [ex - side * e.ew, EYE_Y + 0.6];
  const outer = [ex + side * e.ew, EYE_Y - e.tilt];
  return { ex, ey: EYE_Y, ew: e.ew, eh: e.eh, inner, outer, side };
}

const xAt = (eg, k) => eg.inner[0] + (eg.outer[0] - eg.inner[0]) * k;

export function eyeShapePath(eg) {
  const { inner: a, outer: b, ey, eh } = eg;
  return (
    `M${f(a[0])},${f(a[1])}C${f(xAt(eg, 0.3))},${f(ey - eh * 1.4)},${f(xAt(eg, 0.75))},${f(ey - eh * 1.45)},${f(b[0])},${f(b[1])}` +
    `C${f(xAt(eg, 0.72))},${f(ey + eh * 1.05)},${f(xAt(eg, 0.25))},${f(ey + eh)},${f(a[0])},${f(a[1])}Z`
  );
}

/** Upper eyelid fill for openness o (1 = fully open, 0 = closed). */
export function lidPath(eg, o) {
  const { inner: a, outer: b, ey, eh } = eg;
  const yc = ey - eh * 1.45 + (eh * 2.5) * (1 - o);
  return (
    `M${f(a[0] - eg.side * 1.5)},${f(a[1] + 0.5)}C${f(xAt(eg, 0.3))},${f(ey - eh * 1.4 - 3)},${f(xAt(eg, 0.75))},${f(ey - eh * 1.45 - 3)},${f(b[0] + eg.side * 1.5)},${f(b[1])}` +
    `C${f(xAt(eg, 0.75))},${f(yc)},${f(xAt(eg, 0.3))},${f(yc - 0.4)},${f(a[0] - eg.side * 1.5)},${f(a[1] + 0.5)}Z`
  );
}

/** Lash line along the lid edge, with flicks at the outer corner. */
export function lashPath(eg, o, flick) {
  const { inner: a, outer: b, ey, eh, side } = eg;
  const yc = ey - eh * 1.45 + (eh * 2.5) * (1 - o);
  let d = `M${f(a[0])},${f(a[1])}C${f(xAt(eg, 0.3))},${f(yc - 0.4)},${f(xAt(eg, 0.75))},${f(yc)},${f(b[0])},${f(b[1])}`;
  if (flick) {
    const up = 1 - (1 - o) * 1.6; // flicks fold down as the lid closes
    d += `l${f(side * 4.5)},${f(-3.6 * up)}M${f(xAt(eg, 0.85))},${f(b[1] - eh * 0.55 * o)}l${f(side * 3.2)},${f(-3.4 * up)}`;
    d += `M${f(xAt(eg, 0.68))},${f(ey - eh * 0.95 * o + 0.6)}l${f(side * 2)},${f(-3.2 * up)}`;
  }
  return d;
}

/** Lower lid; squint q 0..1 pushes it up (smiles, anger, suspicion). */
export function lowerLidPath(eg, q) {
  const { inner: a, outer: b, ey, eh } = eg;
  const yc = ey + eh * 1.05 - eh * 0.95 * q;
  return (
    `M${f(a[0] - eg.side)},${f(a[1])}C${f(xAt(eg, 0.25))},${f(yc)},${f(xAt(eg, 0.72))},${f(yc + 0.3)},${f(b[0] + eg.side)},${f(b[1])}` +
    `C${f(xAt(eg, 0.72))},${f(ey + eh * 1.05 + 3)},${f(xAt(eg, 0.25))},${f(ey + eh + 3)},${f(a[0] - eg.side)},${f(a[1])}Z`
  );
}
export function lowerLidEdge(eg, q) {
  const { inner: a, outer: b, ey, eh } = eg;
  const yc = ey + eh * 1.05 - eh * 0.95 * q;
  return `M${f(a[0])},${f(a[1])}C${f(xAt(eg, 0.25))},${f(yc)},${f(xAt(eg, 0.72))},${f(yc + 0.3)},${f(b[0])},${f(b[1])}`;
}

/** Fine radial fibres in the iris. */
function irisStriations(eg) {
  const r0 = eg.eh * 0.42 + 1.6, r1 = eg.eh * 0.95 + 1.8;
  let d = '';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.07;
    d += `M${f(eg.ex + Math.cos(a) * r0)},${f(EYE_Y + Math.sin(a) * r0)}L${f(eg.ex + Math.cos(a) * r1)},${f(EYE_Y + Math.sin(a) * r1)}`;
  }
  return d;
}

// ---- brows -------------------------------------------------------------------

/** Filled, tapered eyebrow. raiseIn/raiseOut in px (positive = up). */
export function browPath(eg, raiseIn, raiseOut, thk, arch = 2) {
  const { ex, ey, side } = eg;
  const ix = ex - side * (eg.ew - 1.5), ox = ex + side * (eg.ew + 4), mx = ex + side * 3;
  const iy = ey - eg.eh * 1.45 - 9.5 - raiseIn, oy = ey - eg.eh * 1.1 - 9 - raiseOut;
  const my = (iy + oy) / 2 - 3.2 - arch - (raiseIn + raiseOut) * 0.1;
  const cx = 2 * mx - (ix + ox) / 2, cy = 2 * my - (iy + oy) / 2;
  const ti = 4.4 * thk, tm = 3.4 * thk, to = 1.3 * thk;
  return (
    `M${f(ix)},${f(iy + ti / 2)}C${f(ix - side * 1.6)},${f(iy + ti / 2)},${f(ix - side * 1.8)},${f(iy - ti / 2)},${f(ix)},${f(iy - ti / 2)}` +
    `Q${f(cx)},${f(cy - tm / 2)},${f(ox)},${f(oy - to / 2)}` +
    `Q${f(ox + side * 1.5)},${f(oy)},${f(ox)},${f(oy + to / 2)}` +
    `Q${f(cx)},${f(cy + tm * 0.7)},${f(ix)},${f(iy + ti / 2)}Z`
  );
}

// ---- mouth -------------------------------------------------------------------

/**
 * Lip and mouth-opening paths. m: {open 0..1, smL, smR -1..1, w width mult}.
 * Returns path strings plus offsets for teeth/tongue/highlight.
 */
export function mouthShapes(g, t, m) {
  const mx = HX, my = g.mouthY;
  const ut = 3.6 * (t.lipFull || 1), lt = 5.2 * (t.lipFull || 1);
  const sm = (m.smL + m.smR) / 2;
  const w = g.mouthW * m.w + Math.max(0, sm) * 2.6 - Math.max(0, -sm) * 0.8;
  const oh = m.open * 15;
  const Ly = my - m.smL * 4.6 + oh * 0.12, Ry = my - m.smR * 4.6 + oh * 0.12;
  const Lx = mx - w, Rx = mx + w;
  const curv = Math.max(0, sm) * 2.2 - Math.max(0, -sm) * 1.2;
  const uy = my + 1 - oh * 0.28 + curv; // upper opening control y
  const ly = my + 1 + oh + curv * 1.3; // lower opening control y
  // O-shapes (narrow width) get rounder openings
  const round = Math.max(0, 1 - m.w) * 1.8;
  const k = 0.62 - round * 0.12;
  const upperTop =
    `M${f(Lx)},${f(Ly)}C${f(Lx + w * 0.38)},${f(Ly - ut * 0.55)},${f(mx - 9)},${f(my - ut - 1.4)},${f(mx - 4.6)},${f(my - ut - 1.2)}` +
    `Q${f(mx - 1.6)},${f(my - ut - 1.1)},${mx},${f(my - ut + 0.4)}Q${f(mx + 1.6)},${f(my - ut - 1.1)},${f(mx + 4.6)},${f(my - ut - 1.2)}` +
    `C${f(mx + 9)},${f(my - ut - 1.4)},${f(Rx - w * 0.38)},${f(Ry - ut * 0.55)},${f(Rx)},${f(Ry)}`;
  const upperEdgeBack = `C${f(mx + w * k)},${f(uy)},${f(mx - w * k)},${f(uy)},${f(Lx)},${f(Ly)}`;
  const lowerEdge = `M${f(Lx)},${f(Ly)}C${f(mx - w * k)},${f(ly)},${f(mx + w * k)},${f(ly)},${f(Rx)},${f(Ry)}`;
  const lowerBack = `C${f(mx + w * 0.52)},${f(ly + lt * 1.4)},${f(mx - w * 0.52)},${f(ly + lt * 1.4)},${f(Lx)},${f(Ly)}`;
  // y where the opening edges actually pass the centre line (cubic: 0.75 of control offset)
  const cy = (Ly + Ry) / 2;
  const uyc = cy + (uy - cy) * 0.75, lyc = cy + (ly - cy) * 0.75;
  return {
    upper: upperTop + upperEdgeBack + 'Z',
    lower: lowerEdge + lowerBack + 'Z',
    inner: `M${f(Lx)},${f(Ly)}C${f(mx - w * k)},${f(uy)},${f(mx + w * k)},${f(uy)},${f(Rx)},${f(Ry)}C${f(mx + w * k)},${f(ly)},${f(mx - w * k)},${f(ly)},${f(Lx)},${f(Ly)}Z`,
    line: `M${f(Lx - 0.6)},${f(Ly)}C${f(mx - w * k)},${f(uy)},${f(mx + w * k)},${f(uy)},${f(Rx + 0.6)},${f(Ry)}`,
    teethDy: uyc - (my + 1),
    lowTeethDy: lyc - (my + 1),
    hiDy: lyc - (my + 1) + lt * 0.55,
    corners: [Lx, Ly, Rx, Ry],
    w,
  };
}

// ---- static head markup -------------------------------------------------------

/**
 * Build the head: returns { ears, face, features, overlay } markup strings.
 * Animated sub-parts carry data-p attributes picked up by the rig.
 * col: resolved colours; u: id prefix.
 */
export function buildFace(t, g, col, u) {
  const R = rng(t.seed * 7 + 3);
  const skin = col.skin;
  const out = {};
  const url = (n) => `url(#${u}${n})`;

  // ears (behind the face edge)
  const ear = (side) => {
    const x = HX + side * (g.cw - 2.5);
    const s = side;
    const pth = `M${x},139C${x + s * 9},130,${x + s * 15},146,${x + s * 12},160C${x + s * 10},171,${x + s * 6},178,${x - s * 1},175Z`;
    const inner = `M${x + s * 2},145C${x + s * 8},140,${x + s * 10},150,${x + s * 8},158C${x + s * 6},164,${x + s * 4},166,${x + s * 2},168`;
    let ring = '';
    if (t.acc.includes('earrings')) {
      ring = `<g data-p="earring${s < 0 ? 'L' : 'R'}"><circle cx="${x + s * 4}" cy="183" r="7" fill="none" stroke="${url('gold')}" stroke-width="2.2"/><circle cx="${x + s * 2}" cy="179" r="1.1" fill="#fff8d0" opacity=".8"/></g>`;
    } else if (t.acc.includes('studs')) {
      ring = `<circle cx="${x + s * 4}" cy="172" r="2.2" fill="${url('gold')}"/>`;
    }
    return `<path d="${pth}" fill="${url('skinS')}" stroke="${col.skinLine}" stroke-width="1"/>` +
      `<path d="${inner}" fill="none" stroke="${col.skinD}" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>` + ring;
  };
  out.ears = ear(-1) + ear(1);

  // face skin, contour, rim light
  const fp = facePath(g);
  let face = `<path d="${fp}" fill="${url('skin')}" stroke="${col.skinLine}" stroke-width="1.1"/>`;
  face += `<path d="${fp}" fill="${url('faceShade')}"/>`;
  // cheekbone highlight + forehead sheen
  face += `<path d="${fp}" fill="${url('sideShade')}"/>`;
  face += `<path d="${fp}" fill="none" stroke="${url('rim')}" stroke-width="2.4"/>`;
  face += `<ellipse cx="${HX - 30}" cy="165" rx="16" ry="10" fill="${url('soft')}" opacity=".7"/>`;
  face += `<ellipse cx="${HX - 8}" cy="112" rx="26" ry="13" fill="${url('soft')}" opacity=".6"/>`;
  face += `<path d="M${HX - g.jw + 2},${g.jawY - 4}C${HX - 20},${g.chinY + 2},${HX + 20},${g.chinY + 2},${HX + g.jw - 2},${g.jawY - 4}" stroke="${col.skinD}" stroke-width="5" fill="none" opacity=".12"/>`;
  // blush
  face += `<g data-p="blush" opacity="${f(t.blush ?? 0.35)}"><ellipse cx="${HX - 33}" cy="174" rx="13" ry="8" fill="${url('blush')}"/><ellipse cx="${HX + 33}" cy="174" rx="13" ry="8" fill="${url('blush')}"/></g>`;
  // jaw / chin definition
  face += `<path d="M${HX - 9},${g.chinY - 7}Q${HX},${g.chinY - 3},${HX + 9},${g.chinY - 7}" fill="none" stroke="${col.skinD}" stroke-width="1.4" opacity=".28" stroke-linecap="round"/>`;
  if (t.cleft) face += `<path d="M${HX},${g.chinY - 9}l0,5" stroke="${col.skinD}" stroke-width="1.3" opacity=".4" stroke-linecap="round"/>`;
  face += `<ellipse cx="${HX + 1}" cy="${g.chinY - 11}" rx="11" ry="5" fill="${url('soft')}" opacity=".5"/>`;
  out.face = face;

  // ---- features (eyes, brows, nose, mouth): translated for head yaw ----
  let fe = '';
  const age = t.age || 0;
  // age lines on the forehead (mostly hidden under hats/fringes)
  if (age > 0.45) {
    const a = f((age - 0.4) * 0.7);
    fe += `<g fill="none" stroke="${col.skinD}" stroke-linecap="round" opacity="${a}" stroke-width="1.2">` +
      `<path d="M${HX - 22},113Q${HX},108,${HX + 22},113"/><path d="M${HX - 18},121Q${HX},117,${HX + 18},121"/></g>`;
  }
  for (const side of [-1, 1]) {
    const eg = eyeGeom(g, side);
    const S = side < 0 ? 'L' : 'R';
    const ep = eyeShapePath(eg);
    // socket shadow
    fe += `<ellipse cx="${f(eg.ex + side * 1)}" cy="${EYE_Y - 3}" rx="${f(eg.ew + 5)}" ry="${f(eg.eh + 6)}" fill="${url('socket')}"/>`;
    // crease line
    fe += `<path d="M${f(eg.inner[0] + side * 1)},${f(EYE_Y - eg.eh - 3)}Q${f(eg.ex)},${f(EYE_Y - eg.eh * 2.3 - 3)},${f(eg.outer[0] + side * 1)},${f(eg.outer[1] - eg.eh * 0.9)}" fill="none" stroke="${col.skinD}" stroke-width="1.2" opacity=".42" stroke-linecap="round"/>`;
    if (age > 0.3) {
      // bags and crow's feet
      fe += `<path d="M${f(eg.inner[0])},${f(EYE_Y + eg.eh + 3)}Q${f(eg.ex)},${f(EYE_Y + eg.eh + 7)},${f(eg.outer[0])},${f(eg.outer[1] + eg.eh + 2)}" fill="none" stroke="${col.skinD}" stroke-width="1" opacity="${f(age * 0.45)}"/>`;
      const ox = eg.outer[0] + side * 3, oy = eg.outer[1];
      fe += `<g data-p="crow${S}" stroke="${col.skinD}" stroke-width=".9" fill="none" stroke-linecap="round" opacity="${f(age * 0.5)}"><path d="M${ox},${oy - 1}l${side * 5},-3"/><path d="M${ox + side},${oy + 2}l${side * 6},0.5"/><path d="M${ox},${oy + 5}l${side * 5},3"/></g>`;
    }
    fe += `<clipPath id="${u}clip${S}"><path d="${ep}"/></clipPath>`;
    fe += `<path d="${ep}" fill="${url('sclera')}"/>`;
    fe += `<g clip-path="url(#${u}clip${S})">` +
      `<g data-p="iris${S}"><circle cx="${f(eg.ex)}" cy="${EYE_Y}" r="${f(eg.eh * 0.95 + 2.4)}" fill="${url('iris')}"/>` +
      `<path d="${irisStriations(eg)}" stroke="#fff" stroke-width=".5" opacity=".22" fill="none"/>` +
      `<circle cx="${f(eg.ex)}" cy="${EYE_Y}" r="${f(eg.eh * 0.95 + 2.4)}" fill="none" stroke="#000" stroke-width="1" opacity=".35"/>` +
      `<circle data-p="pupil${S}" cx="${f(eg.ex)}" cy="${EYE_Y}" r="${f(eg.eh * 0.42 + 0.9)}" fill="${col.pupil}"/>` +
      `<circle cx="${f(eg.ex - 2.6)}" cy="${EYE_Y - 2.6}" r="1.9" fill="#fff" opacity=".95"/>` +
      `<circle cx="${f(eg.ex + 2.4)}" cy="${EYE_Y + 2.1}" r=".9" fill="#fff" opacity=".7"/></g>` +
      `<ellipse cx="${f(eg.ex)}" cy="${f(EYE_Y - eg.eh * 1.1)}" rx="${f(eg.ew + 2)}" ry="${f(eg.eh * 0.8)}" fill="#3a1a10" opacity=".22"/></g>`;
    fe += `<path d="${ep}" fill="none" stroke="${col.skinD}" stroke-width=".7" opacity=".5"/>`;
    fe += `<path data-p="llid${S}" d="${lowerLidPath(eg, 0)}" fill="${col.lid}"/>`;
    fe += `<path data-p="lledge${S}" d="${lowerLidEdge(eg, 0)}" fill="none" stroke="${col.skinD}" stroke-width="1" opacity=".55" stroke-linecap="round"/>`;
    fe += `<path data-p="lid${S}" d="${lidPath(eg, g.eye.lid)}" fill="${col.eyeshadow ? url('shadowLid') : col.lid}"/>`;
    fe += `<path data-p="lash${S}" d="${lashPath(eg, g.eye.lid, t.lashes)}" fill="none" stroke="${col.lash}" stroke-width="${t.lashes ? 2.4 : 1.8}" stroke-linecap="round" stroke-linejoin="round"/>`;
    fe += `<path data-p="brow${S}" d="${browPath(eg, 0, 0, t.brow || 1, t.arch ?? 2)}" fill="${url('brow')}"/>`;
  }

  // nose
  const n = g.nose;
  const nx = HX + n.skew, ty = n.tip;
  fe += `<path d="M${HX + 5},141C${HX + 6 + n.bump},${f(152)},${f(nx + 7 + n.bump * 0.6)},${f(ty - 12)},${f(nx + n.w * 0.7)},${f(ty - 2)}C${f(nx + n.w * 0.4)},${f(ty - 6)},${HX + 3},152,${HX + 1},141Z" fill="${url('noseSh')}" opacity=".9"/>`;
  fe += `<path d="M${HX - 2},140Q${f(HX - 2 + n.bump * 0.5)},${f((140 + ty) / 2)},${f(nx - 1.5)},${f(ty - 5)}" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".1"/>`;
  fe += `<ellipse cx="${f(nx)}" cy="${f(ty + 6.8)}" rx="${f(n.w + 1)}" ry="2.8" fill="${col.skinD}" opacity=".22"/>`;
  fe += `<ellipse cx="${f(nx)}" cy="${f(ty)}" rx="${f(n.r)}" ry="${f(n.r * 0.86)}" fill="${url('noseTip')}"/>`;
  for (const s of [-1, 1]) {
    const wx = nx + s * n.w;
    fe += `<path d="M${f(wx - s * 2.5)},${f(ty - 2)}C${f(wx + s * 2.5)},${f(ty - 3.5)},${f(wx + s * 2.6)},${f(ty + 4.5)},${f(wx - s * 2.6)},${f(ty + 4.6)}" fill="none" stroke="${col.skinD}" stroke-width="1.5" stroke-linecap="round" opacity=".55"/>`;
    fe += `<ellipse cx="${f(nx + s * n.w * 0.46)}" cy="${f(ty + 4.4)}" rx="2.6" ry="1.4" transform="rotate(${s * 18} ${f(nx + s * n.w * 0.46)} ${f(ty + 4.4)})" fill="${col.nostril}" opacity=".85"/>`;
  }
  fe += `<ellipse cx="${f(nx - 1.8)}" cy="${f(ty - 2.2)}" rx="2.6" ry="1.6" fill="#fff" opacity=".32"/>`;
  // nasolabial folds (stronger with age and smiles)
  fe += `<g data-p="folds" opacity="${f(0.15 + age * 0.4)}" fill="none" stroke="${col.skinD}" stroke-width="1.3" stroke-linecap="round">` +
    `<path d="M${f(nx - n.w - 2)},${f(ty + 1)}Q${f(HX - g.mouthW - 9)},${f(g.mouthY - 8)},${f(HX - g.mouthW - 5)},${f(g.mouthY + 4)}"/>` +
    `<path d="M${f(nx + n.w + 2)},${f(ty + 1)}Q${f(HX + g.mouthW + 9)},${f(g.mouthY - 8)},${f(HX + g.mouthW + 5)},${f(g.mouthY + 4)}"/></g>`;

  // freckles / mole / scar
  if (t.freckles) {
    let dots = '';
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const x = HX + side * (8 + R() * 30), y = 160 + R() * 16 - Math.abs(x - HX) * 0.1;
      dots += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.6 + R() * 0.7)}"/>`;
    }
    fe += `<g fill="${shade(skin, -0.35)}" opacity=".55">${dots}</g>`;
  }
  if (t.mole) fe += `<circle cx="${HX + 22}" cy="${f(g.mouthY - 6)}" r="1.6" fill="${shade(skin, -0.6)}"/>`;
  if (t.scar) fe += `<path d="M${HX + 30},132l-6,22" stroke="${shade(skin, -0.25)}" stroke-width="2" stroke-linecap="round" opacity=".7"/><path d="M${HX + 30},132l-6,22" stroke="#fff" stroke-width=".7" opacity=".25"/>`;

  // facial hair under the mouth (beards) – moustaches go over the mouth
  const fh = facialHair(t, g, col, u);
  fe += fh.under;

  // mouth
  const ms = mouthShapes(g, t, { open: 0, smL: 0.1, smR: 0.1, w: 1 });
  const my = g.mouthY;
  fe += `<g data-p="mouth">` +
    `<clipPath id="${u}mclip"><path data-p="mclip" d="${ms.inner}"/></clipPath>` +
    `<path data-p="minner" d="${ms.inner}" fill="${url('mouthIn')}"/>` +
    `<g clip-path="url(#${u}mclip)">` +
    `<g data-p="tongue"><ellipse cx="${HX}" cy="${my + 7}" rx="${f(g.mouthW * 0.6)}" ry="5" fill="${col.tongue}"/></g>` +
    `<g data-p="lteeth"><rect x="${f(HX - g.mouthW * 0.7)}" y="${my - 3}" width="${f(g.mouthW * 1.4)}" height="5" rx="2" fill="${url('teeth')}"/></g>` +
    `<g data-p="teeth"><rect x="${f(HX - g.mouthW * 0.9)}" y="${my - 2}" width="${f(g.mouthW * 1.8)}" height="7.5" rx="2.2" fill="${url('teeth')}"/>` +
    `<path d="M${HX},${my - 1}v6.5M${HX - 5},${my - 1}v5.5M${HX + 5},${my - 1}v5.5M${HX - 9.5},${my}v4M${HX + 9.5},${my}v4" stroke="#b9a99a" stroke-width=".6" opacity=".7"/>` +
    (t.goldTooth ? `<rect x="${HX + 5.3}" y="${my - 1.5}" width="4" height="6.6" rx="1" fill="${url('gold')}"/><circle cx="${HX + 6.5}" cy="${my + 0.5}" r=".9" fill="#fff"/>` : '') +
    `</g></g>` +
    `<path data-p="lupper" d="${ms.upper}" fill="${url('lipU')}"/>` +
    `<path data-p="llower" d="${ms.lower}" fill="${url('lipL')}"/>` +
    `<path data-p="mline" d="${ms.line}" fill="none" stroke="${col.mouthLine}" stroke-width="1.3" stroke-linecap="round" opacity=".85"/>` +
    `<g data-p="lhi"><ellipse cx="${HX + 3}" cy="${f(my + 3.6)}" rx="${f(g.mouthW * 0.32)}" ry="1.4" fill="#fff" opacity="${t.gloss ? 0.5 : 0.22}"/></g>` +
    `<ellipse cx="${HX}" cy="${f(my + 13)}" rx="8" ry="2.4" fill="${col.skinD}" opacity=".16"/>` +
    `</g>`;
  fe += fh.over;
  out.features = fe;
  out.jaw = fh.jaw;
  return out;
}

// ---- facial hair -------------------------------------------------------------

function strands(R, n, x0, x1, y0, y1, len, col, op, w = 0.8, slant = 0) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0);
    d += `M${f(x)},${f(y)}l${f(slant + (R() - 0.5) * 1.5)},${f(len * (0.6 + R() * 0.6))}`;
  }
  return `<path d="${d}" stroke="${col}" stroke-width="${w}" opacity="${op}" stroke-linecap="round" fill="none"/>`;
}

function facialHair(t, g, col, u) {
  const R = rng(t.seed * 13 + 5);
  const my = g.mouthY, mw = g.mouthW;
  const hc = col.beard, hd = shade(hc, -0.35), hl = shade(hc, 0.3);
  const url = (n) => `url(#${u}${n})`;
  let under = '', over = '', jaw = '';
  const stache = (thick, droop, curl) => {
    const y = my - 5;
    const d = `M${HX},${y - 4.5 - thick * 0.3}` +
      `C${HX + 8},${y - 7 - thick * 0.6},${HX + mw + 4},${y - 4},${HX + mw + 5 + curl},${y + droop}` +
      (curl ? `q4,-1,${curl * 0.6},-6` : '') +
      `C${HX + mw - 2},${y + 1 + thick * 0.2},${HX + 8},${y + 0.5},${HX},${y + 1.5}` +
      `C${HX - 8},${y + 0.5},${HX - mw + 2},${y + 1 + thick * 0.2},${HX - mw - 5 - curl},${y + droop}` +
      (curl ? `q-4,-1,${-curl * 0.6},-6` : '') +
      `C${HX - mw - 4},${y - 4},${HX - 8},${y - 7 - thick * 0.6},${HX},${y - 4.5 - thick * 0.3}Z`;
    return `<path d="${d}" fill="${url('hairG')}"/>` +
      strands(R, 26, HX - mw, HX + mw, y - 5, y - 1, 3.5, hl, 0.35, 0.7) +
      `<path d="M${HX - 6},${y - 3}Q${HX},${y - 5},${HX + 6},${y - 3}" stroke="${hl}" stroke-width="1.2" opacity=".35" fill="none"/>`;
  };
  const chinBeard = (w, h, full) => {
    const top = full ? 178 : my + 6;
    const d = full
      ? `M${HX - g.cw + 2},150C${HX - g.cw + 2},175,${HX - g.jw - 4},${g.jawY - 2},${HX - g.jw},${g.jawY + 4}` +
        `C${HX - g.jw + 2},${g.chinY + h * 0.6},${HX - w},${g.chinY + h},${HX},${g.chinY + h + 2}` +
        `C${HX + w},${g.chinY + h},${HX + g.jw - 2},${g.chinY + h * 0.6},${HX + g.jw},${g.jawY + 4}` +
        `C${HX + g.jw + 4},${g.jawY - 2},${HX + g.cw - 2},175,${HX + g.cw - 2},150` +
        `L${HX + g.cw - 6},152C${HX + g.cw - 9},172,${HX + mw + 10},${my - 6},${HX + mw + 2},${my - 2}` +
        `C${HX + mw + 4},${my + 9},${HX + 8},${my + 11},${HX},${my + 11}C${HX - 8},${my + 11},${HX - mw - 4},${my + 9},${HX - mw - 2},${my - 2}` +
        `C${HX - mw - 10},${my - 6},${HX - g.cw + 9},172,${HX - g.cw + 6},152Z`
      : `M${HX - w},${top}C${HX - w - 2},${g.chinY},${HX - w * 0.6},${g.chinY + h},${HX},${g.chinY + h + 1}` +
        `C${HX + w * 0.6},${g.chinY + h},${HX + w + 2},${g.chinY},${HX + w},${top}` +
        `C${HX + 6},${top + 4},${HX - 6},${top + 4},${HX - w},${top}Z`;
    return `<path d="${d}" fill="${url('hairG')}"/>` +
      strands(R, full ? 70 : 30, HX - (full ? g.jw : w), HX + (full ? g.jw : w), full ? 180 : top + 2, g.chinY + h - 4, 4, hl, 0.3, 0.8) +
      strands(R, full ? 40 : 14, HX - (full ? g.jw : w), HX + (full ? g.jw : w), full ? 185 : top + 4, g.chinY + h - 3, 4, hd, 0.45, 0.8);
  };
  switch (t.facial) {
    case 'stubble': {
      // individual dots, denser towards the jaw so the edge fades softly
      let d = '';
      for (let i = 0; i < 900; i++) {
        const x = HX + (R() * 2 - 1) * g.cw, y = 150 + R() * (g.chinY - 148);
        const k = (y - 150) / (g.chinY - 150);
        if (R() > k * k * 1.6) continue;
        const half = y < g.jawY ? g.cw - (y - 150) * ((g.cw - g.jw) / (g.jawY - 150)) : g.jw - (y - g.jawY) * ((g.jw - g.chw) / (g.chinY - g.jawY + 1));
        if (Math.abs(x - HX) > half - 2) continue;
        if (y < my + 9 && y > my - 9 && Math.abs(x - HX) < mw + 1) continue; // keep the lips clear
        if (y < g.nose.tip + 6 && Math.abs(x - HX) < g.nose.w + 6) continue;
        d += `M${f(x)},${f(y)}h.01`;
      }
      under += `<path d="${d}" stroke="${hd}" stroke-width="1" stroke-linecap="round" opacity=".42"/>`;
      break;
    }
    case 'moustache':
      over += stache(2.5, 3, 0);
      break;
    case 'handlebar':
      over += stache(2, 0, 5);
      break;
    case 'pencil':
      over += `<path d="M${HX - mw + 1},${my - 6.5}Q${HX - 6},${my - 9},${HX - 1.5},${my - 8.2}M${HX + 1.5},${my - 8.2}Q${HX + 6},${my - 9},${HX + mw - 1},${my - 6.5}" stroke="${hc}" stroke-width="1.9" stroke-linecap="round" fill="none"/>`;
      break;
    case 'goatee':
      over += stache(1.5, 5, 0);
      jaw += chinBeard(11, 9, false);
      break;
    case 'soulpatch':
      jaw += `<path d="M${HX - 3},${my + 9}Q${HX},${my + 16},${HX + 3},${my + 9}Z" fill="${hc}"/>`;
      break;
    case 'beard':
      under += chinBeard(26, 14, true);
      over += stache(3, 6, 0);
      break;
    case 'chinstrap':
      under += `<path d="M${HX - g.cw + 2},146C${HX - g.cw + 2},178,${HX - g.jw - 3},${g.jawY},${HX - g.jw + 2},${g.jawY + 8}C${HX - 14},${g.chinY + 6},${HX + 14},${g.chinY + 6},${HX + g.jw - 2},${g.jawY + 8}C${HX + g.jw + 3},${g.jawY},${HX + g.cw - 2},178,${HX + g.cw - 2},146L${HX + g.cw - 7},148C${HX + g.cw - 7},178,${HX + g.jw - 4},${g.jawY - 4},${HX + 12},${g.chinY - 4}C${HX + 4},${g.chinY - 2},${HX - 4},${g.chinY - 2},${HX - 12},${g.chinY - 4}C${HX - g.jw + 4},${g.jawY - 4},${HX - g.cw + 7},178,${HX - g.cw + 7},148Z" fill="${url('hairG')}"/>`;
      break;
    default:
  }
  return { under, over, jaw };
}

