// Hair styles, hats and eyewear.
//
// Hair is split in two layers: `back` (drawn behind the torso, for long
// hair falling over the shoulders) and `front` (drawn over the face).
// Every style mixes a gradient base shape with dozens of individual strand
// strokes and a sheen highlight for an illustrated, glossy look.

import { f, rng, shade, mix } from './util.js';
import { HX } from './face.js';

/** Hair cap following the skull, with a hairline across the forehead. */
function capPath(g, lift = 4, hairY = 104, side = 150, widen = 4, peak = 0) {
  const tw = g.tw + widen;
  return (
    `M${HX - tw + 1},${side}C${HX - tw - 3},112,${f(HX - tw * 0.82)},${70 - lift},${HX},${68 - lift}` +
    `C${f(HX + tw * 0.82)},${70 - lift},${HX + tw + 3},112,${HX + tw - 1},${side}` +
    `L${HX + tw - 7},${side}C${HX + tw - 8},124,${f(HX + tw * 0.55)},${hairY + 2},${HX + 6},${hairY}` +
    `L${HX},${hairY + peak}L${HX - 6},${hairY}` +
    `C${f(HX - tw * 0.55)},${hairY + 2},${HX - tw + 8},124,${HX - tw + 7},${side}Z`
  );
}

/** Many thin strokes radiating from a hairline towards the crown. */
function combStrands(R, g, n, col, op, crownY, hairY, spread = 1, w = 0.9) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const k = (i / (n - 1)) * 2 - 1;
    const x0 = HX + k * (g.tw - 4) * spread + (R() - 0.5) * 3;
    const y0 = hairY + Math.abs(k) * 14 + R() * 4;
    const cx = HX + k * g.tw * 0.9 + (R() - 0.5) * 8;
    const x1 = HX + k * 18 + (R() - 0.5) * 10;
    d += `M${f(x0)},${f(y0)}Q${f(cx)},${f((y0 + crownY) / 2 - 6)},${f(x1)},${f(crownY + R() * 6)}`;
  }
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
}

/** Cluster of shaded circles (curls / afro texture). */
function curls(R, cx, cy, rx, ry, n, r0, r1, hc, u, inner = 0) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = inner + Math.sqrt(R()) * (1 - inner);
    const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
    const r = r0 + R() * (r1 - r0);
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${u}curl)" stroke="${shade(hc, -0.4)}" stroke-width=".8" stroke-opacity=".6"/>`;
    // ringlet: a spiral-ish highlight arc inside each curl
    s += `<path d="M${f(x - r * 0.55)},${f(y + r * 0.2)}a${f(r * 0.55)},${f(r * 0.5)} 0 1 1 ${f(r * 0.7)},${f(r * 0.35)}" stroke="${shade(hc, 0.45)}" stroke-width="${f(Math.max(0.8, r * 0.16))}" fill="none" opacity=".55" stroke-linecap="round"/>`;
  }
  return s;
}

const sheen = (d, op = 0.28) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="${op}" filter="none"/>`;

export function buildHair(t, g, col, u) {
  const R = rng(t.seed * 31 + 11);
  const hc = col.hair, hl = shade(hc, 0.32), hd = shade(hc, -0.45);
  const G = `url(#${u}hairG)`;
  let back = '', front = '';
  const tw = g.tw;
  switch (t.hair) {
    case 'bald':
      front += `<ellipse cx="${HX - 12}" cy="96" rx="18" ry="8" fill="#fff" opacity=".22"/>`;
      break;
    case 'balding': {
      for (const s of [-1, 1]) {
        front += `<path d="M${HX + s * (tw + 3)},152C${HX + s * (tw + 6)},130,${HX + s * (tw + 2)},110,${HX + s * (tw - 8)},100C${HX + s * (tw - 4)},115,${HX + s * (tw - 5)},130,${HX + s * (tw - 4)},152Z" fill="${G}"/>`;
      }
      front += combStrands(R, g, 10, hl, 0.4, 100, 140, 1.05, 0.8).replace('<path', '<path clip-path="none"');
      front += `<ellipse cx="${HX - 10}" cy="94" rx="20" ry="9" fill="#fff" opacity=".2"/>`;
      break;
    }
    case 'buzz':
      front += `<path d="${capPath(g, 1, 102, 146, 1.5)}" fill="${hc}" opacity=".9"/>`;
      front += `<path d="${capPath(g, 1, 102, 146, 1.5)}" fill="url(#${u}stubble)" opacity=".9"/>`;
      front += sheen(`M${HX - 30},84Q${HX},74,${HX + 20},80`, 0.12);
      break;
    case 'short':
    case 'flattop': {
      const flat = t.hair === 'flattop';
      const cap = flat
        ? `M${HX - tw - 2},150C${HX - tw - 6},112,${HX - tw - 4},76,${HX - tw + 8},70L${HX + tw - 8},70C${HX + tw + 4},76,${HX + tw + 6},112,${HX + tw + 2},150L${HX + tw - 6},150C${HX + tw - 7},124,${HX + 30},102,${HX},101C${HX - 30},102,${HX - tw + 7},124,${HX - tw + 6},150Z`
        : capPath(g, 6, 102, 148, 4);
      front += `<path d="${cap}" fill="${G}"/>`;
      front += combStrands(R, g, 34, hd, 0.5, flat ? 72 : 74, 104, 1, 1);
      front += combStrands(R, g, 26, hl, 0.45, flat ? 72 : 72, 104, 0.95, 0.8);
      if (!flat) front += `<path d="M${HX - 20},103Q${HX - 22},86,${HX - 14},70" stroke="${hd}" stroke-width="1.6" fill="none" opacity=".7"/>`;
      front += sheen(flat ? `M${HX - 32},76L${HX + 10},76` : `M${HX - 36},90Q${HX - 18},70,${HX + 12},72`, 0.2);
      break;
    }
    case 'slick': {
      front += `<path d="${capPath(g, 7, 100, 146, 3, 4)}" fill="${G}"/>`;
      let d = '';
      for (let i = 0; i < 20; i++) {
        const k = i / 19 - 0.5;
        d += `M${f(HX + k * 70)},${f(104 + Math.abs(k) * 30)}C${f(HX + k * 90)},90,${f(HX + k * 70 + 20)},70,${f(HX + k * 40 + 30)},64`;
      }
      front += `<path d="${d}" stroke="${hd}" stroke-width="1.1" fill="none" opacity=".55"/>`;
      front += sheen(`M${HX - 30},92C${HX - 18},76,${HX + 6},70,${HX + 30},72`, 0.42);
      front += sheen(`M${HX - 40},112C${HX - 38},98,${HX - 30},88,${HX - 20},82`, 0.25);
      break;
    }
    case 'pompadour': {
      front += `<path d="${capPath(g, 4, 104, 146, 3)}" fill="${G}"/>`;
      front += `<path d="M${HX - tw + 2},112C${HX - tw},70,${HX - 26},46,${HX + 6},42C${HX + 40},38,${HX + tw + 8},62,${HX + tw - 2},104C${HX + 26},82,${HX - 8},84,${HX - tw + 2},112Z" fill="${G}"/>`;
      let d = '';
      for (let i = 0; i < 18; i++) {
        const k = i / 17;
        d += `M${f(HX - tw + 4 + k * 20)},${f(110 - k * 10)}C${f(HX - 28 + k * 20)},${f(56 - k * 6)},${f(HX + 20 + k * 10)},${f(44 + k * 4)},${f(HX + tw - 2 - k * 8)},${f(96 - k * 20)}`;
      }
      front += `<path d="${d}" stroke="${hd}" stroke-width="1.2" fill="none" opacity=".5"/>`;
      front += sheen(`M${HX - 26},64C${HX - 12},50,${HX + 14},48,${HX + 30},58`, 0.4);
      break;
    }
    case 'curly': {
      back += `<ellipse cx="${HX}" cy="100" rx="${tw + 16}" ry="46" fill="${hd}"/>`;
      back += curls(R, HX, 100, tw + 14, 44, 70, 6, 10, hc, u);
      front += `<path d="${capPath(g, 8, 104, 140, 6)}" fill="${hd}"/>`;
      front += curls(R, HX, 90, tw + 4, 26, 70, 5, 8.5, hc, u);
      front += curls(R, HX, 104, tw - 4, 5, 16, 4.5, 7, hc, u);
      for (const sd of [-1, 1]) front += curls(R, HX + sd * (tw + 3), 126, 7, 22, 9, 4.5, 6.5, hc, u);
      break;
    }
    case 'afro': {
      back += `<ellipse cx="${HX}" cy="104" rx="${tw + 40}" ry="76" fill="${hd}"/>`;
      back += curls(R, HX, 104, tw + 38, 74, 170, 7, 12, hc, u, 0.2);
      front += curls(R, HX, 98, tw + 2, 16, 34, 6, 9, hc, u);
      break;
    }
    case 'bun': {
      back += `<circle cx="${HX + 4}" cy="56" r="22" fill="${G}"/>`;
      back += `<path d="M${HX - 14},48q16,-14,34,4M${HX - 16},60q18,-10,36,2M${HX - 10},70q14,-6,28,0" stroke="${hl}" stroke-width="1.4" fill="none" opacity=".5"/>`;
      front += `<path d="${capPath(g, 3, 103, 146, 2.5)}" fill="${G}"/>`;
      front += combStrands(R, g, 30, hd, 0.5, 68, 104, 1, 0.9);
      front += combStrands(R, g, 18, hl, 0.4, 68, 104, 0.9, 0.8);
      front += sheen(`M${HX - 32},92Q${HX - 16},74,${HX + 8},74`, 0.3);
      break;
    }
    case 'long':
    case 'wavy':
    case 'bob': {
      const long = t.hair === 'long', bob = t.hair === 'bob';
      const bottom = long ? 345 : bob ? 214 : 250;
      const spread = long ? 84 : bob ? 70 : 74;
      const wave = t.hair === 'wavy' || long ? 7 : 0;
      // back mass
      let d = `M${HX - tw - 6},96C${HX - tw - 20},140,${HX - spread - 4},${bottom - 80},${HX - spread},${bottom - 10}`;
      d += `C${HX - spread + 10},${bottom + 6},${HX - 40},${bottom + 4},${HX - 26},${bottom - 6}`;
      d += `L${HX + 26},${bottom - 6}C${HX + 40},${bottom + 4},${HX + spread - 10},${bottom + 6},${HX + spread},${bottom - 10}`;
      d += `C${HX + spread + 4},${bottom - 80},${HX + tw + 20},140,${HX + tw + 6},96Z`;
      back += `<path d="${d}" fill="${G}"/>`;
      back += `<path d="${d}" fill="url(#${u}hairShade)"/>`;
      let s = '';
      for (let i = 0; i < 34; i++) {
        const side = i % 2 ? 1 : -1;
        const x0 = HX + side * (tw * 0.6 + R() * 18);
        const x1 = HX + side * (spread * (0.55 + R() * 0.45));
        s += `M${f(x0)},${f(110 + R() * 20)}C${f(x0 + side * 22)},${f(150)},${f(x1 - side * wave)},${f(bottom - 70)},${f(x1 + side * wave * 0.5)},${f(bottom - 6 - R() * 18)}`;
      }
      back += `<path d="${s}" stroke="${hl}" stroke-width="1.1" fill="none" opacity=".35"/>`;
      back += `<path d="${s}" stroke="${hd}" stroke-width=".8" fill="none" opacity=".4" transform="translate(3 2)"/>`;
      // crown + framing locks
      front += `<path d="${capPath(g, 9, 102, 132, 7)}" fill="${G}"/>`;
      if (bob) {
        front += `<path d="M${HX - tw - 6},100C${HX - 30},84,${HX + 30},84,${HX + tw + 6},100L${HX + tw + 2},128C${HX + 30},120,${HX + 10},126,${HX},122C${HX - 14},126,${HX - 30},120,${HX - tw - 2},128Z" fill="${G}"/>`;
        let b = '';
        for (let i = 0; i < 22; i++) { const x = HX - tw + (i / 21) * tw * 2; b += `M${f(x)},${f(96 + R() * 4)}L${f(x + (R() - 0.5) * 3)},${f(122 + R() * 5)}`; }
        front += `<path d="${b}" stroke="${hd}" stroke-width="1" opacity=".5"/>`;
      } else {
        // centre/side parting with locks falling past the cheeks
        const px = HX - 10;
        front += `<path d="M${px},76C${HX - 40},84,${HX - tw - 8},110,${HX - tw - 10},150C${HX - tw - 12},${long ? 210 : 190},${HX - tw - 6},${long ? 250 : 220},${HX - tw + 2},${long ? 280 : 236}C${HX - tw + 8},${long ? 230 : 200},${HX - tw + 2},150,${HX - tw + 10},124C${HX - 34},102,${px - 4},96,${px},76Z" fill="${G}"/>`;
        front += `<path d="M${px},76C${HX + 30},78,${HX + tw + 10},104,${HX + tw + 10},146C${HX + tw + 12},${long ? 210 : 190},${HX + tw + 4},${long ? 250 : 220},${HX + tw - 4},${long ? 286 : 236}C${HX + tw - 6},${long ? 230 : 200},${HX + tw},150,${HX + tw - 12},120C${HX + 16},98,${px + 10},96,${px},76Z" fill="${G}"/>`;
        let l = '';
        for (let i = 0; i < 16; i++) {
          const side = i % 2 ? 1 : -1, k = R();
          l += `M${f(px + side * 4)},${f(80 + k * 4)}C${f(HX + side * (tw - 6 + k * 8))},${f(100)},${f(HX + side * (tw + 6 + k * 4))},150,${f(HX + side * (tw + 2 - k * 6))},${f((long ? 260 : 215) - k * 40)}`;
        }
        front += `<path d="${l}" stroke="${hd}" stroke-width="1" fill="none" opacity=".45"/>`;
        front += `<path d="${l}" stroke="${hl}" stroke-width=".8" fill="none" opacity=".35" transform="translate(-2 -1)"/>`;
      }
      front += sheen(`M${HX - 36},96C${HX - 24},80,${HX - 4},76,${HX + 16},78`, 0.35);
      break;
    }
    case 'ponytail': {
      back += `<path d="M${HX + 30},80C${HX + 80},90,${HX + 96},150,${HX + 84},230C${HX + 80},262,${HX + 64},290,${HX + 58},300C${HX + 64},250,${HX + 66},200,${HX + 54},150C${HX + 48},120,${HX + 38},100,${HX + 20},90Z" fill="${G}"/>`;
      back += `<path d="M${HX + 40},96C${HX + 76},130,${HX + 80},200,${HX + 64},280M${HX + 34},98C${HX + 66},140,${HX + 70},210,${HX + 60},270" stroke="${hl}" stroke-width="1.2" fill="none" opacity=".4"/>`;
      front += `<path d="${capPath(g, 4, 102, 144, 3)}" fill="${G}"/>`;
      front += combStrands(R, g, 30, hd, 0.5, 76, 104, 1, 0.9);
      front += `<rect x="${HX + 40}" y="86" width="10" height="7" rx="3" transform="rotate(40 ${HX + 45} 90)" fill="${col.accent}"/>`;
      front += sheen(`M${HX - 34},94Q${HX - 18},76,${HX + 8},74`, 0.3);
      break;
    }
    case 'braids': {
      front += `<path d="${capPath(g, 3, 103, 144, 2)}" fill="${G}"/>`;
      let rows = '';
      for (let i = -3; i <= 3; i++) rows += `M${HX + i * 11},104Q${HX + i * 13},84,${HX + i * 8},68`;
      front += `<path d="${rows}" stroke="${hd}" stroke-width="2" fill="none" opacity=".7"/>`;
      front += `<path d="${rows}" stroke="${hl}" stroke-width=".8" fill="none" opacity=".4" transform="translate(-2 0)"/>`;
      for (const s of [-1, 1]) {
        let b = '';
        for (let i = 0; i < 12; i++) {
          const y = 140 + i * 15, x = HX + s * (tw + 6) + Math.sin(i) * 1.5;
          b += `<ellipse cx="${f(x)}" cy="${y}" rx="6.5" ry="9" fill="${G}" transform="rotate(${(i % 2 ? 20 : -20) * s} ${f(x)} ${y})"/>`;
          b += `<path d="M${f(x - 4)},${y - 3}q4,-3,8,0" stroke="${hl}" stroke-width="1" fill="none" opacity=".45"/>`;
        }
        b += `<circle cx="${HX + s * (tw + 6)}" cy="322" r="4.5" fill="${col.accent}"/>`;
        front += b;
      }
      break;
    }
    default:
  }
  return { back, front };
}

// ---- hats --------------------------------------------------------------------

export function buildHat(t, g, col, u) {
  const R = rng(t.seed * 17 + 2);
  const hc = col.hat, hd = shade(hc, -0.35), hl = shade(hc, 0.3);
  const band = col.hatBand;
  const tw = g.tw;
  const shadow = (y, rx, op = 0.3) => `<ellipse cx="${HX}" cy="${y}" rx="${rx}" ry="12" fill="#1a0a04" opacity="${op}"/>`;
  switch (t.hat) {
    case 'fedora':
    case 'panama':
    case 'wide': {
      const wide = t.hat === 'wide';
      const bw = wide ? 112 : t.hat === 'panama' ? 86 : 80;
      const by = wide ? 92 : 94;
      let s = shadow(by + 14, tw + 6, 0.32);
      // back of brim
      s += `<path d="M${HX - bw},${by + 2}C${HX - bw + 10},${by - 22},${HX + bw - 10},${by - 22},${HX + bw},${by + 2}Z" fill="${hd}"/>`;
      // crown with pinch
      s += `<path d="M${HX - 50},${by}C${HX - 54},${by - 30},${HX - 46},${by - 52},${HX - 24},${by - 54}C${HX - 10},${by - 46},${HX + 10},${by - 46},${HX + 24},${by - 54}C${HX + 46},${by - 52},${HX + 54},${by - 30},${HX + 50},${by}Z" fill="url(#${u}hatG)"/>`;
      s += `<path d="M${HX - 16},${by - 48}C${HX - 6},${by - 38},${HX + 6},${by - 38},${HX + 16},${by - 48}" stroke="${hd}" stroke-width="1.6" fill="none" opacity=".35"/>`;
      s += `<path d="M${HX - 30},${by - 50}C${HX - 40},${by - 36},${HX - 42},${by - 18},${HX - 38},${by - 4}" stroke="${hl}" stroke-width="3" fill="none" opacity=".35" stroke-linecap="round"/>`;
      if (t.hat === 'panama') {
        let w = '';
        for (let i = 0; i < 9; i++) w += `M${HX - 50},${by - 4 - i * 5.5}L${HX + 50},${by - 4 - i * 5.5}`;
        s += `<path d="${w}" stroke="${hd}" stroke-width=".6" opacity=".35" clip-path="url(#${u}crownClip)"/>`;
        s += `<clipPath id="${u}crownClip"><path d="M${HX - 50},${by}C${HX - 54},${by - 30},${HX - 46},${by - 52},${HX - 24},${by - 54}C${HX - 10},${by - 46},${HX + 10},${by - 46},${HX + 24},${by - 54}C${HX + 46},${by - 52},${HX + 54},${by - 30},${HX + 50},${by}Z"/></clipPath>`;
      }
      // band
      s += `<path d="M${HX - 51},${by - 14}C${HX - 20},${by - 10},${HX + 20},${by - 10},${HX + 51},${by - 14}L${HX + 50},${by - 1}C${HX + 20},${by + 3},${HX - 20},${by + 3},${HX - 50},${by - 1}Z" fill="${band}"/>`;
      s += `<path d="M${HX - 51},${by - 12}C${HX - 20},${by - 8},${HX + 20},${by - 8},${HX + 51},${by - 12}" stroke="#fff" stroke-width="1" opacity=".2" fill="none"/>`;
      if (t.hatFeather) s += `<path d="M${HX + 36},${by - 8}C${HX + 50},${by - 30},${HX + 62},${by - 46},${HX + 58},${by - 60}C${HX + 50},${by - 44},${HX + 44},${by - 26},${HX + 36},${by - 8}Z" fill="${t.hatFeather}"/><path d="M${HX + 37},${by - 9}Q${HX + 52},${by - 34},${HX + 57},${by - 58}" stroke="#fff" stroke-width=".7" opacity=".5" fill="none"/>`;
      // front brim
      s += `<path d="M${HX - bw},${by + 2}C${HX - bw + 8},${by + 16},${HX - 40},${by + 20},${HX},${by + 18}C${HX + 40},${by + 20},${HX + bw - 8},${by + 16},${HX + bw},${by + 2}C${HX + bw - 20},${by - 6},${HX - bw + 20},${by - 6},${HX - bw},${by + 2}Z" fill="url(#${u}hatG)"/>`;
      s += `<path d="M${HX - bw + 2},${by + 3}C${HX - bw + 10},${by + 15},${HX - 40},${by + 19},${HX},${by + 17}C${HX + 40},${by + 19},${HX + bw - 10},${by + 15},${HX + bw - 2},${by + 3}" stroke="${hd}" stroke-width="1.6" fill="none" opacity=".6"/>`;
      return s;
    }
    case 'flatcap': {
      let s = shadow(108, tw, 0.25);
      s += `<path d="M${HX - tw - 6},108C${HX - tw - 10},76,${HX - 30},58,${HX + 6},58C${HX + 46},58,${HX + tw + 14},78,${HX + tw + 8},106C${HX + 30},96,${HX - 30},98,${HX - tw - 6},108Z" fill="url(#${u}hatG)"/>`;
      s += `<path d="M${HX - tw - 6},108C${HX - 30},98,${HX + 30},96,${HX + tw + 8},106C${HX + 40},122,${HX - 40},124,${HX - tw - 6},108Z" fill="${hd}"/>`;
      s += `<path d="M${HX - tw},96C${HX - 20},84,${HX + 30},84,${HX + tw + 4},94" stroke="${hd}" stroke-width="1.5" fill="none" opacity=".7"/>`;
      s += `<circle cx="${HX + 6}" cy="60" r="3.5" fill="${hd}"/>`;
      s += `<path d="${checkLines(HX - tw, 60, tw * 2 + 10, 48, 7)}" stroke="${hl}" stroke-width=".7" opacity=".3" clip-path="url(#${u}capClip)"/>`;
      s += `<clipPath id="${u}capClip"><path d="M${HX - tw - 6},108C${HX - tw - 10},76,${HX - 30},58,${HX + 6},58C${HX + 46},58,${HX + tw + 14},78,${HX + tw + 8},106C${HX + 30},96,${HX - 30},98,${HX - tw - 6},108Z"/></clipPath>`;
      return s;
    }
    case 'beret':
      return shadow(104, tw - 4, 0.2) +
        `<path d="M${HX - tw - 4},104C${HX - tw - 20},70,${HX - 10},54,${HX + 30},58C${HX + 70},62,${HX + tw + 22},84,${HX + tw + 2},102C${HX + 20},92,${HX - 30},94,${HX - tw - 4},104Z" fill="url(#${u}hatG)"/>` +
        `<path d="M${HX - tw - 4},104C${HX - 30},94,${HX + 20},92,${HX + tw + 2},102" stroke="${hd}" stroke-width="3" fill="none"/>` +
        `<path d="M${HX + 12},58l2,-7" stroke="${hd}" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'captain':
      return shadow(106, tw, 0.28) +
        `<path d="M${HX - tw - 2},98C${HX - tw - 12},70,${HX - 40},58,${HX},58C${HX + 40},58,${HX + tw + 12},70,${HX + tw + 2},98Z" fill="#f6f3ea"/>` +
        `<path d="M${HX - tw - 2},98C${HX - tw - 12},70,${HX - 40},58,${HX},58C${HX + 40},58,${HX + tw + 12},70,${HX + tw + 2},98Z" fill="url(#${u}clothShade)"/>` +
        `<rect x="${HX - tw}" y="88" width="${tw * 2}" height="14" rx="3" fill="#1d2433"/>` +
        `<path d="M${HX - tw},101C${HX - 30},120,${HX + 30},120,${HX + tw},101Z" fill="#11151f"/>` +
        `<path d="M${HX - tw + 6},104C${HX - 30},116,${HX + 30},116,${HX + tw - 6},104" stroke="#fff" stroke-width="1" opacity=".25" fill="none"/>` +
        `<path d="M${HX - tw},90H${HX + tw}" stroke="${shade('#d4a73a', 0.1)}" stroke-width="1.6"/>` +
        `<g transform="translate(${HX} 80)"><ellipse rx="9" ry="7" fill="#1d2433"/><path d="M0,-5v10M-4,-2h8M-5,2q5,5,10,0" stroke="url(#${u}gold)" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>`;
    case 'bandana': {
      let s = `<path d="M${HX - tw - 4},112C${HX - tw - 8},76,${HX - 30},62,${HX},62C${HX + 30},62,${HX + tw + 8},76,${HX + tw + 4},112C${HX + 20},102,${HX - 20},102,${HX - tw - 4},112Z" fill="url(#${u}hatG)"/>`;
      s += `<path d="M${HX - tw - 4},112C${HX - tw - 8},76,${HX - 30},62,${HX},62C${HX + 30},62,${HX + tw + 8},76,${HX + tw + 4},112C${HX + 20},102,${HX - 20},102,${HX - tw - 4},112Z" fill="url(#${u}dotsHat)" opacity=".9"/>`;
      s += `<path d="M${HX + tw},96l18,8l-6,18l-10,-12Z M${HX + tw},98l20,-6l4,14Z" fill="${hd}"/>`;
      s += `<circle cx="${HX + tw + 2}" cy="99" r="6" fill="${hc}"/>`;
      return s;
    }
    case 'chef': {
      let s = shadow(104, tw - 4, 0.18);
      s += `<path d="M${HX - tw + 2},104L${HX - tw + 4},66C${HX - tw - 18},60,${HX - tw - 10},20,${HX - 20},26C${HX - 16},4,${HX + 18},4,${HX + 22},24C${HX + tw + 10},18,${HX + tw + 16},60,${HX + tw - 4},66L${HX + tw - 2},104Z" fill="#fbfaf6"/>`;
      s += `<path d="M${HX - tw + 2},104L${HX - tw + 4},66C${HX - tw - 18},60,${HX - tw - 10},20,${HX - 20},26C${HX - 16},4,${HX + 18},4,${HX + 22},24C${HX + tw + 10},18,${HX + tw + 16},60,${HX + tw - 4},66L${HX + tw - 2},104Z" fill="url(#${u}clothShade)"/>`;
      s += `<path d="M${HX - 24},30q4,20,2,36M${HX + 4},20q2,24,0,46M${HX + 26},28q-2,20,0,38" stroke="#c9c3b8" stroke-width="1.4" fill="none"/>`;
      s += `<rect x="${HX - tw + 2}" y="84" width="${tw * 2 - 4}" height="20" fill="#f1eee6"/><path d="M${HX - tw + 2},86H${HX + tw - 2}" stroke="#d6d0c4" stroke-width="1"/>`;
      return s;
    }
    default:
      return '';
  }
  // (unreachable)
}

function checkLines(x, y, w, h, step) {
  let d = '';
  for (let i = 0; i <= w; i += step) d += `M${x + i},${y}v${h}`;
  for (let j = 0; j <= h; j += step) d += `M${x},${y + j}h${w}`;
  return d;
}

// ---- eyewear -----------------------------------------------------------------

export function buildEyewear(t, g, col, u) {
  const L = HX - g.spacing, Rr = HX + g.spacing, y = 151;
  const frame = col.frame;
  switch (t.eyewear) {
    case 'glasses':
      return `<g fill="none" stroke="${frame}" stroke-width="2.2">` +
        `<rect x="${L - 15}" y="${y - 11}" width="30" height="22" rx="9" fill="#bfe3ff" fill-opacity=".12"/>` +
        `<rect x="${Rr - 15}" y="${y - 11}" width="30" height="22" rx="9" fill="#bfe3ff" fill-opacity=".12"/>` +
        `<path d="M${L + 15},${y - 3}Q${HX},${y - 8},${Rr - 15},${y - 3}M${L - 15},${y - 4}L${HX - g.cw + 1},${y - 6}M${Rr + 15},${y - 4}L${HX + g.cw - 1},${y - 6}"/></g>` +
        `<path d="M${L - 9},${y - 6}l7,-3M${Rr - 9},${y - 6}l7,-3" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/>`;
    case 'reading':
      return `<g fill="none" stroke="${frame}" stroke-width="1.8">` +
        `<path d="M${L - 14},${y + 2}h28q0,12,-14,12q-14,0,-14,-12Z" fill="#dff1ff" fill-opacity=".18"/>` +
        `<path d="M${Rr - 14},${y + 2}h28q0,12,-14,12q-14,0,-14,-12Z" fill="#dff1ff" fill-opacity=".18"/>` +
        `<path d="M${L + 14},${y + 3}Q${HX},${y - 1},${Rr - 14},${y + 3}M${L - 14},${y + 2}L${HX - g.cw + 1},${y - 5}M${Rr + 14},${y + 2}L${HX + g.cw - 1},${y - 5}"/></g>`;
    case 'sunglasses':
    case 'aviators': {
      const av = t.eyewear === 'aviators';
      const lens = (cx) => av
        ? `M${cx - 16},${y - 9}Q${cx},${y - 13},${cx + 16},${y - 9}Q${cx + 17},${y + 6},${cx + 6},${y + 12}Q${cx - 4},${y + 15},${cx - 12},${y + 8}Q${cx - 18},${y + 2},${cx - 16},${y - 9}Z`
        : `M${cx - 17},${y - 10}H${cx + 17}Q${cx + 18},${y + 6},${cx + 8},${y + 11}Q${cx},${y + 13},${cx - 8},${y + 11}Q${cx - 18},${y + 6},${cx - 17},${y - 10}Z`;
      const lc = (cx) => cx < HX ? L : Rr;
      return `<g data-p="shades">` +
        `<path d="${lens(L)}" fill="url(#${u}lens)" stroke="${av ? `url(#${u}gold)` : frame}" stroke-width="${av ? 1.6 : 3}"/>` +
        `<path d="${lens(Rr)}" fill="url(#${u}lens)" stroke="${av ? `url(#${u}gold)` : frame}" stroke-width="${av ? 1.6 : 3}"/>` +
        `<path d="M${L + 16},${y - 7}Q${HX},${y - 12},${Rr - 16},${y - 7}${av ? `M${L + 14},${y - 10}Q${HX},${y - 15},${Rr - 14},${y - 10}` : ''}M${L - 16},${y - 8}L${HX - g.cw + 1},${y - 8}M${Rr + 16},${y - 8}L${HX + g.cw - 1},${y - 8}" stroke="${av ? `url(#${u}gold)` : frame}" stroke-width="2" fill="none"/>` +
        `<path d="M${lc(L) - 10},${y - 5}l10,-3M${lc(L) - 8},${y + 2}l14,-6M${Rr - 10},${y - 5}l10,-3M${Rr - 8},${y + 2}l14,-6" stroke="#fff" stroke-width="1.6" opacity=".35" stroke-linecap="round"/>` +
        `</g>`;
    }
    default:
      return '';
  }
}

