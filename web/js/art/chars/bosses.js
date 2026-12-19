// Hand-crafted extras for the four bosses: auras, capes, crowns, feather
// headpieces, sparkles and glowing eyes. Each function returns markup
// strings for specific layers; animated nodes carry data-p attributes the
// rig drives (flames, sparkles, feathers, glow).

import { f, rng, shade } from './util.js';
import { HX } from './face.js';
import { tileMarkup } from './body.js';

/** 4-point star used for sparkles and glints. */
export const STAR = 'M0,-10L2,-2L10,0L2,2L0,10L-2,2L-10,0L-2,-2Z';

export function bossLayers(t, g, b, col, u) {
  const L = { aura: '', back: '', head: '', front: '', fx: '' };
  const url = (n) => `url(#${u}${n})`;
  switch (t.boss) {
    case 'shark': {
      // a cool spotlight halo and an occasional glint on the gold tooth
      L.aura = `<ellipse cx="${HX}" cy="230" rx="190" ry="210" fill="${url('halo')}"/>`;
      L.head = `<g data-p="glint" transform="translate(${HX + 7} ${g.mouthY + 1}) scale(0)"><path d="${STAR}" fill="#fffbe0"/></g>`;
      break;
    }
    case 'diva': {
      L.aura = `<ellipse data-p="pulse" cx="${HX}" cy="220" rx="200" ry="220" fill="${url('halo')}"/>`;
      // feather headpiece: plumes fanning out behind the head
      const R = rng(99);
      let fe = '';
      for (let i = 0; i < 11; i++) {
        const a = -70 + i * 14 + (R() - 0.5) * 4;
        const len = 92 + R() * 36 - Math.abs(a) * 0.3;
        const c = i % 3 === 0 ? col.accent : i % 3 === 1 ? '#f5e6ff' : '#d9a4ff';
        fe += `<g transform="rotate(${f(a)})"><path d="M0,0C-14,${f(-len * 0.3)},-12,${f(-len * 0.8)},0,${f(-len)}C12,${f(-len * 0.8)},14,${f(-len * 0.3)},0,0Z" fill="${c}" opacity=".92"/>` +
          `<path d="M0,0Q-2,${f(-len * 0.5)},0,${f(-len)}" stroke="#fff" stroke-width=".9" opacity=".7" fill="none"/>` +
          `<path d="M0,${f(-len * 0.2)}l-9,-10M0,${f(-len * 0.4)}l-10,-10M0,${f(-len * 0.6)}l-8,-9M0,${f(-len * 0.2)}l9,-10M0,${f(-len * 0.4)}l10,-10M0,${f(-len * 0.6)}l8,-9" stroke="${shade(c, -0.25)}" stroke-width=".7" opacity=".6"/></g>`;
      }
      L.back = `<g data-p="feathers" transform="translate(${HX} 84)">${fe}</g>`;
      // jewelled band
      L.head = `<path d="M${HX - g.tw - 4},104C${HX - 30},82,${HX + 30},82,${HX + g.tw + 4},104" stroke="${url('gold')}" stroke-width="6" fill="none"/>`;
      for (let i = 0; i < 7; i++) {
        const k = i / 6, x = HX - g.tw + k * g.tw * 2, y = 100 - Math.sin(k * Math.PI) * 15;
        L.head += `<circle cx="${f(x)}" cy="${f(y)}" r="${i === 3 ? 6 : 3.4}" fill="${i === 3 ? '#ff3ea5' : '#bff4ff'}" stroke="#fff" stroke-width=".8"/>`;
      }
      // sparkles over the gown and headpiece
      const spots = [[150, 330], [250, 360], [205, 420], [130, 450], [275, 455], [170, 390], [235, 310], [200, 40], [140, 60], [262, 58]];
      L.fx = spots.map(([x, y], i) => `<g data-p="spark" data-i="${i}" transform="translate(${x} ${y}) scale(0)"><path d="${STAR}" fill="#fff"/><circle r="2.5" fill="#fff"/></g>`).join('');
      break;
    }
    case 'smoke': {
      L.aura = `<ellipse cx="${HX}" cy="240" rx="200" ry="220" fill="${url('halo')}"/>`;
      for (const s of [-1, 1]) {
        L.head += `<circle data-p="eyeglow" cx="${HX + s * g.spacing}" cy="150" r="17" fill="${url('eyeGlow')}" opacity="0"/>`;
      }
      break;
    }
    case 'king': {
      // flaming aura: tongues of fire behind the body
      let fl = '';
      const R = rng(7);
      for (let i = 0; i < 17; i++) {
        const x = -20 + i * 27 + (R() - 0.5) * 10;
        const h = 240 + R() * 120 + Math.abs(x - HX) * 0.5;
        const w = 34 + R() * 18;
        const tongue = (w, h) => `M${f(-w)},0C${f(-w)},${f(-h * 0.35)},${f(-w * 0.15)},${f(-h * 0.45)},${f(-w * 0.35)},${f(-h * 0.7)}` +
          `C${f(-w * 0.45)},${f(-h * 0.85)},${f(-w * 0.05)},${f(-h * 0.9)},0,${f(-h)}C${f(w * 0.12)},${f(-h * 0.8)},${f(w * 0.6)},${f(-h * 0.7)},${f(w * 0.42)},${f(-h * 0.45)}` +
          `C${f(w * 0.9)},${f(-h * 0.3)},${f(w)},${f(-h * 0.15)},${f(w)},0Z`;
        fl += `<g data-p="flame" data-i="${i}" transform="translate(${f(x)} 500)"><path d="${tongue(w, h)}" fill="${url('flame')}"/>` +
          `<path d="${tongue(w * 0.55, h * 0.62)}" fill="${url('flameCore')}"/></g>`;
      }
      L.aura = `<ellipse data-p="pulse" cx="${HX}" cy="250" rx="210" ry="230" fill="${url('halo')}"/>` + fl;
      // cape with gold trim and a high collar
      L.back = `<path d="M${HX - b.sw - 6},270C${HX - b.sw - 70},330,${HX - b.sw - 80},440,${HX - b.sw - 70},500L${HX + b.sw + 70},500C${HX + b.sw + 80},440,${HX + b.sw + 70},330,${HX + b.sw + 6},270Z" fill="${url('cape')}"/>` +
        `<path d="M${HX - b.sw - 6},270C${HX - b.sw - 70},330,${HX - b.sw - 80},440,${HX - b.sw - 70},500M${HX + b.sw + 6},270C${HX + b.sw + 70},330,${HX + b.sw + 80},440,${HX + b.sw + 70},500" stroke="${url('gold')}" stroke-width="6" fill="none"/>` +
        `<path d="M${HX - 66},258C${HX - 110},230,${HX - 120},190,${HX - 104},160C${HX - 86},196,${HX - 60},220,${HX - 30},236ZM${HX + 66},258C${HX + 110},230,${HX + 120},190,${HX + 104},160C${HX + 86},196,${HX + 60},220,${HX + 30},236Z" fill="${url('cape')}" stroke="${url('gold')}" stroke-width="3"/>`;
      // crown of domino tiles
      let cr = '';
      const tiles = [[-44, [6, 6]], [-22, [5, 5]], [0, [6, 6]], [22, [4, 4]], [44, [3, 3]]];
      for (const [dx, p] of tiles) {
        cr += `<g transform="translate(${HX + dx} ${f(58 - (dx === 0 ? 10 : Math.abs(dx) === 22 ? 4 : 0))}) rotate(${f(dx * 0.35)})">${tileMarkup(22, 42, u, false, p)}</g>`;
      }
      L.head = `<g>${cr}<path d="M${HX - 58},86C${HX - 30},74,${HX + 30},74,${HX + 58},86L${HX + 56},100C${HX + 30},90,${HX - 30},90,${HX - 56},100Z" fill="${url('gold')}" stroke="#7a5212" stroke-width="1"/>` +
        [-36, -12, 12, 36].map((dx) => `<circle cx="${HX + dx}" cy="${88 - (Math.abs(dx) < 20 ? 3 : 1)}" r="4" fill="${dx % 24 ? '#e0182d' : '#1d8bff'}" stroke="#fff3b0" stroke-width="1"/>`).join('') + `</g>`;
      for (const s of [-1, 1]) {
        L.head += `<circle data-p="eyeglow" cx="${HX + s * g.spacing}" cy="150" r="18" fill="${url('eyeGlow')}" opacity=".6"/>`;
      }
      // rising embers
      L.fx = Array.from({ length: 14 }, (_, i) => `<circle data-p="ember" data-i="${i}" r="2.4" fill="#ffd36a" opacity="0"/>`).join('');
      break;
    }
    default:
  }
  return L;
}
