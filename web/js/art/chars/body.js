// Torso, outfits, arms, hands, accessories and table props.
//
// Arms are a two-bone chain (upper arm + forearm) posed by the rig with an
// analytic IK solver; each segment is drawn in its own local frame where
// the bone runs from (0,0) down the +y axis. Hands are drawn in a frame
// with the wrist at the origin and the fingers pointing along +y; several
// hand shapes exist and the rig shows one at a time.

import { f, rng, shade, mix } from './util.js';
import { HX } from './face.js';

const BUILDS = {
  slim: { sw: 88, ww: 68, nw: 19, r0: 17.5, r1: 14.5, fr0: 14, fr1: 10.5, hs: 1.08 },
  average: { sw: 98, ww: 78, nw: 21.5, r0: 19.5, r1: 16.5, fr0: 16, fr1: 12, hs: 1.16 },
  broad: { sw: 112, ww: 88, nw: 25, r0: 23, r1: 19, fr0: 18.5, fr1: 13.5, hs: 1.26 },
  heavy: { sw: 108, ww: 102, nw: 25, r0: 23, r1: 19, fr0: 18, fr1: 13.5, hs: 1.24 },
  curvy: { sw: 88, ww: 66, nw: 18, r0: 16.5, r1: 14, fr0: 13.5, fr1: 10, hs: 1.04 },
};

export function bodyGeom(t) {
  const b = { ...(BUILDS[t.build] || BUILDS.average) };
  b.shoulderY = 280;
  b.S = [[HX - b.sw + 15, b.shoulderY], [HX + b.sw - 15, b.shoulderY]];
  b.L1 = 102;
  b.L2 = 94;
  b.rest = [[150, 444], [252, 452]];
  b.stdRest = b.rest[1];
  if (t.prop === 'fan') b.rest[1] = [262, 305];
  return b;
}

export function torsoPath(b, top = 0) {
  const { sw, ww, nw } = b;
  const R = (d) => HX + d, L = (d) => HX - d;
  return (
    `M${L(nw + 4)},${246 + top}C${L(nw + 26)},${253 + top},${L(sw - 20)},254,${L(sw - 2)},268` +
    `C${L(sw + 10)},280,${L(sw + 6)},320,${L(sw - 2)},352L${L(ww)},500L${R(ww)},500L${R(sw - 2)},352` +
    `C${R(sw + 6)},320,${R(sw + 10)},280,${R(sw - 2)},268C${R(sw - 20)},254,${R(nw + 26)},${253 + top},${R(nw + 4)},${246 + top}` +
    `Q${HX},${256 + top},${L(nw + 4)},${246 + top}Z`
  );
}

export function neckMarkup(b, col, u) {
  const n = b.nw;
  return `<path d="M${HX - n},186L${HX - n - 1},240C${HX - n - 3},252,${HX - n - 14},258,${HX - n - 24},262L${HX + n + 24},262C${HX + n + 14},258,${HX + n + 3},252,${HX + n + 1},240L${HX + n},186Z" fill="url(#${u}neck)"/>` +
    `<path d="M${HX - n + 4},232Q${HX},${246},${HX + n - 4},232" stroke="${col.skinD}" stroke-width="1.3" fill="none" opacity=".35"/>` +
    `<path d="M${HX - 6},244l6,6l6,-6" stroke="${col.skinD}" stroke-width="1.1" fill="none" opacity=".3"/>`;
}

// ---- outfits -----------------------------------------------------------------

const buttons = (x, ys, r, fill, u) => ys.map((y) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.35}" fill="#fff" opacity=".5"/>`).join('');

/**
 * Returns {torso, sleeves:{type, fill, cuff}} where torso is the markup for
 * the upper body clothing (drawn over the neck, under the arms).
 */
export function buildOutfit(t, b, col, u) {
  const R = rng(t.seed * 19 + 7);
  const tp = torsoPath(b);
  const cloth = col.cloth, cd = shade(cloth, -0.3), cl = shade(cloth, 0.3);
  const fill = t.pattern && t.pattern !== 'plain' ? `url(#${u}pat)` : `url(#${u}cloth)`;
  const shadeOver = `<path d="${tp}" fill="url(#${u}clothShade)"/><path d="${tp}" fill="none" stroke="url(#${u}rim)" stroke-width="2.5"/>`;
  const folds = (n, op = 0.25) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const x = HX + side * (b.ww * 0.5 + R() * b.ww * 0.45);
      const y = 380 + R() * 100;
      d += `M${f(x)},${f(y)}q${f(-side * 8)},${f(10 + R() * 8)},${f(-side * (14 + R() * 10))},${f(16 + R() * 14)}`;
    }
    return `<path d="${d}" stroke="${cd}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="${op}"/>`;
  };
  const bare = (topY) => `<path d="${torsoPath(b)}" fill="url(#${u}chest)"/>` +
    `<path d="M${HX - 30},${topY - 18}Q${HX - 14},${topY - 8},${HX - 4},${topY - 10}M${HX + 30},${topY - 18}Q${HX + 14},${topY - 8},${HX + 4},${topY - 10}" stroke="${col.skinD}" stroke-width="1.4" fill="none" opacity=".3"/>` +
    `<path d="M${HX - 44},268Q${HX - 20},262,${HX - 6},266M${HX + 44},268Q${HX + 20},262,${HX + 6},266" stroke="#fff" stroke-width="2" fill="none" opacity=".14"/>`;
  const sleeves = { type: 'short', fill, cuff: cl };
  let s = '';
  const v = (depth, w) => `M${HX - b.nw - 4},248L${HX},${depth}L${HX + b.nw + 4},248`;
  switch (t.outfit) {
    case 'guayabera': {
      s += `<path d="${tp}" fill="${fill}"/>` + shadeOver;
      s += `<path d="${v(300)}Z" fill="${col.undershirt || col.skin}"/>`;
      if (!col.undershirt) s += `<path d="M${HX - 10},262L${HX},298L${HX + 10},262" fill="${col.skinD}" opacity=".25"/>`;
      // pleats with embroidery
      for (const x of [-60, -44, 44, 60]) {
        s += `<path d="M${HX + x},300V500" stroke="${cd}" stroke-width="1.8" opacity=".45"/><path d="M${HX + x + 2.5},300V500" stroke="${cl}" stroke-width="1.2" opacity=".6"/>`;
        s += `<path d="M${HX + x + 6},304V500" stroke="${cd}" stroke-width=".8" stroke-dasharray="2 2.5" opacity=".5"/>`;
      }
      // chest pockets
      for (const sx of [-1, 1]) {
        const px = HX + sx * 52;
        s += `<path d="M${px - 16},330h32v30q-16,4,-32,0Z" fill="${cloth}" stroke="${cd}" stroke-width="1" opacity=".95"/>`;
        s += `<path d="M${px - 17},324h34l-2,10q-15,5,-30,0Z" fill="${cl}" stroke="${cd}" stroke-width="1"/>`;
        s += buttons(px, [331], 2.4, col.button, u);
        s += `<path d="M${px - 16},446h32v54h-32Z" fill="${cloth}" stroke="${cd}" stroke-width="1" opacity=".9"/><path d="M${px - 17},440h34l-2,10q-15,5,-30,0Z" fill="${cl}" stroke="${cd}" stroke-width="1"/>`;
      }
      s += `<path d="M${HX},300V500" stroke="${cd}" stroke-width="1.4" opacity=".6"/>`;
      s += buttons(HX + 3, [318, 352, 386, 420, 454, 488], 2.5, col.button, u);
      // spread collar
      for (const sx of [-1, 1]) {
        s += `<path d="M${HX + sx * (b.nw + 5)},244C${HX + sx * (b.nw + 22)},250,${HX + sx * 44},262,${HX + sx * 46},${272}L${HX + sx * 14},${300}L${HX + sx * (b.nw - 2)},258Z" fill="${cl}" stroke="${cd}" stroke-width="1.1"/>`;
      }
      s += folds(6, 0.2);
      break;
    }
    case 'tshirt':
    case 'sailor':
    case 'tracksuit': {
      s += `<path d="${tp}" fill="${fill}"/>` + shadeOver;
      if (t.outfit === 'tracksuit') {
        s += `<path d="${v(286)}" fill="${col.undershirt || '#f3f0ea'}"/>`;
        s += `<path d="M${HX},286V500" stroke="${cd}" stroke-width="3"/><path d="M${HX},286V500" stroke="#c9c9c9" stroke-width="1.2" stroke-dasharray="1.5 1.5"/>`;
        s += `<rect x="${HX - 3}" y="300" width="6" height="12" rx="1.5" fill="#d8d8d8"/>`;
        for (const sx of [-1, 1]) s += `<path d="M${HX + sx * (b.nw + 4)},246C${HX + sx * 34},256,${HX + sx * 30},276,${HX + sx * 4},${290}" stroke="${col.cloth2}" stroke-width="7" fill="none"/>`;
        for (const sx of [-1, 1]) s += `<path d="M${HX + sx * (b.sw - 10)},272L${HX + sx * (b.ww - 6)},500" stroke="${col.cloth2}" stroke-width="5" opacity=".9"/><path d="M${HX + sx * (b.sw - 18)},274L${HX + sx * (b.ww - 14)},500" stroke="#fff" stroke-width="2.5" opacity=".9"/>`;
        sleeves.type = 'long';
        sleeves.stripe = col.cloth2;
      } else {
        const boat = t.outfit === 'sailor';
        s += boat
          ? `<path d="M${HX - b.nw - 18},250Q${HX},262,${HX + b.nw + 18},250" stroke="${cd}" stroke-width="3" fill="none"/>`
          : `<path d="M${HX - b.nw - 5},246Q${HX},266,${HX + b.nw + 5},246" stroke="${cl}" stroke-width="5" fill="none"/><path d="M${HX - b.nw - 5},246Q${HX},266,${HX + b.nw + 5},246" stroke="${cd}" stroke-width="1" fill="none" transform="translate(0 3)"/>`;
        if (!boat && col.print) {
          s += `<g transform="translate(${HX} 360)" opacity=".92"><circle r="34" fill="${col.print}"/><circle r="34" fill="url(#${u}clothShade)"/>` +
            `<path d="M-6,30C-4,10,-2,-4,4,-14M4,-14c-14,-6,-26,0,-30,8M4,-14c-4,-14,-18,-18,-26,-14M4,-14c10,-12,24,-10,28,-2M4,-14c14,-2,22,8,22,18" stroke="${col.printInk}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
            `<path d="M-30,18h60" stroke="${col.printInk}" stroke-width="3"/></g>`;
        }
        if (boat && t.acc.includes('scarf')) {
          s += `<path d="M${HX - 26},254L${HX},288L${HX + 26},254L${HX + 16},250L${HX},270L${HX - 16},250Z" fill="${col.cloth2}"/><path d="M${HX - 6},284l-10,30l10,-6l6,8l2,-32Z" fill="${col.cloth2}"/>`;
        }
      }
      s += folds(7, 0.22);
      break;
    }
    case 'hawaiian':
    case 'polo': {
      s += `<path d="${tp}" fill="${fill}"/>` + shadeOver;
      const hw = t.outfit === 'hawaiian';
      s += `<path d="${v(hw ? 304 : 282)}Z" fill="${col.undershirt || col.skin}"/>`;
      if (!col.undershirt) s += `<path d="M${HX - 10},262L${HX},${hw ? 300 : 280}L${HX + 10},262" fill="${col.skinD}" opacity=".25"/>`;
      s += `<path d="M${HX},${hw ? 304 : 282}V${hw ? 500 : 320}" stroke="${cd}" stroke-width="1.3" opacity=".6"/>`;
      s += buttons(HX + 3, hw ? [330, 375, 420, 465] : [294, 310], 2.4, col.button, u);
      for (const sx of [-1, 1]) {
        s += hw
          ? `<path d="M${HX + sx * (b.nw + 5)},244C${HX + sx * (b.nw + 24)},252,${HX + sx * 48},266,${HX + sx * 50},${276}L${HX + sx * 2},${304}L${HX + sx * (b.nw - 2)},258Z" fill="${fill}" stroke="${cd}" stroke-width="1.1"/>`
          : `<path d="M${HX + sx * (b.nw + 4)},242C${HX + sx * (b.nw + 18)},250,${HX + sx * 34},258,${HX + sx * 36},${268}L${HX + sx * 6},${280}L${HX + sx * (b.nw - 3)},254Z" fill="${cl}" stroke="${cd}" stroke-width="1.1"/>`;
      }
      if (!hw) s += `<path d="M${HX + 40},312h24" stroke="${cd}" stroke-width="1.2" opacity=".5"/>`;
      s += folds(6, 0.22);
      break;
    }
    case 'suit':
    case 'vest': {
      const suit = t.outfit === 'suit';
      const shirt = col.cloth2;
      s += `<path d="${tp}" fill="${suit ? fill : shirt}"/>`;
      if (!suit) {
        s += `<path d="${tp}" fill="url(#${u}clothShade)"/>`;
        // waistcoat
        s += `<path d="M${HX - b.nw - 4},262L${HX},350L${HX + b.nw + 4},262L${HX + b.sw - 26},300L${HX + b.ww - 4},500L${HX - b.ww + 4},500L${HX - b.sw + 26},300Z" fill="${fill}"/>`;
        s += `<path d="M${HX - b.nw - 4},262L${HX},350L${HX + b.nw + 4},262L${HX + b.sw - 26},300L${HX + b.ww - 4},500L${HX - b.ww + 4},500L${HX - b.sw + 26},300Z" fill="url(#${u}clothShade)"/>`;
        s += buttons(HX, [372, 404, 436, 468], 2.6, col.button, u);
        s += `<path d="M${HX - 50},420h26M${HX + 24},420h26" stroke="${cd}" stroke-width="2" opacity=".7"/>`;
        if (t.acc.includes('watchchain')) s += `<path d="M${HX},404Q${HX + 22},430,${HX + 40},420" stroke="url(#${u}gold)" stroke-width="1.6" fill="none" stroke-dasharray="2 1"/>`;
        sleeves.type = 'rolled';
        sleeves.fill = shirt;
        sleeves.cuff = shade(shirt, -0.08);
      } else {
        s += shadeOver;
        // shirt V and lapels
        s += `<path d="M${HX - b.nw - 6},246L${HX - 4},380L${HX + 4},380L${HX + b.nw + 6},246Z" fill="${shirt}"/>`;
        s += `<path d="M${HX - b.nw - 6},246L${HX - 4},380L${HX + 4},380L${HX + b.nw + 6},246Z" fill="url(#${u}clothShade)" opacity=".5"/>`;
        for (const sx of [-1, 1]) {
          s += `<path d="M${HX + sx * (b.nw + 6)},244L${HX + sx * (b.nw + 22)},260L${HX + sx * 42},${300}L${HX + sx * 30},${306}L${HX + sx * 3},${390}L${HX + sx * 4},${360}L${HX + sx * 20},${300}L${HX + sx * (b.nw - 2)},254Z" fill="${shade(cloth, -0.08)}" stroke="${cd}" stroke-width="1.1"/>`;
          s += `<path d="M${HX + sx * (b.nw + 10)},252L${HX + sx * 38},302" stroke="${cl}" stroke-width="1.2" opacity=".5"/>`;
        }
        s += `<path d="M${HX + 34},330l26,-3l2,6l-26,3Z" fill="${cd}" opacity=".6"/>`;
        if (col.pocketSquare) s += `<path d="M${HX + 38},331l5,-10l5,7l5,-9l4,10Z" fill="${col.pocketSquare}"/>`;
        s += `<path d="M${HX + 3},390V500" stroke="${cd}" stroke-width="1.4"/>`;
        s += buttons(HX + 8, [430, 470], 3, col.button, u);
        sleeves.type = 'long';
        sleeves.cuff = shirt;
      }
      // collar points
      s += `<path d="M${HX - b.nw - 2},244L${HX - 4},272L${HX - 14},280L${HX - b.nw - 6},252Z" fill="${shirt}" stroke="${shade(shirt, -0.2)}" stroke-width="1"/>`;
      s += `<path d="M${HX + b.nw + 2},244L${HX + 4},272L${HX + 14},280L${HX + b.nw + 6},252Z" fill="${shirt}" stroke="${shade(shirt, -0.2)}" stroke-width="1"/>`;
      if (t.neck === 'tie') {
        s += `<path d="M${HX - 7},266L${HX + 7},266L${HX + 4},276L${HX + 10},360L${HX},376L${HX - 10},360L${HX - 4},276Z" fill="url(#${u}tie)"/>`;
        s += `<path d="M${HX - 7},266L${HX + 7},266L${HX + 4},276L${HX - 4},276Z" fill="${shade(col.tie, -0.25)}"/>`;
        if (t.acc.includes('tiepin')) s += `<g transform="translate(${HX} 318)"><path d="M-14,0q6,-6,14,-3q8,-4,12,1l4,-4l-1,6l1,6l-4,-4q-6,6,-14,2q-8,2,-12,-4Z" fill="url(#${u}gold)"/><circle cx="-7" cy="-1" r=".9" fill="#222"/></g>`;
      } else if (t.neck === 'bowtie') {
        s += `<path d="M${HX},272L${HX - 18},262L${HX - 20},284L${HX},276L${HX + 20},284L${HX + 18},262Z" fill="url(#${u}tie)"/><rect x="${HX - 4}" y="267" width="8" height="10" rx="2" fill="${shade(col.tie, -0.2)}"/>`;
      }
      s += folds(5, 0.18);
      break;
    }
    case 'chefcoat': {
      s += `<path d="${tp}" fill="url(#${u}cloth)"/>` + shadeOver;
      s += `<path d="M${HX - b.nw - 6},246L${HX + b.nw + 6},246L${HX + b.nw + 6},262Q${HX},270,${HX - b.nw - 6},262Z" fill="${cl}" stroke="${cd}" stroke-width="1"/>`;
      s += `<path d="M${HX - 30},262L${HX + 40},290L${HX + 44},500" stroke="${cd}" stroke-width="1.5" fill="none" opacity=".5"/>`;
      s += buttons(HX - 18, [300, 345, 390, 435, 480], 3, '#e9e4d8', u) + buttons(HX + 26, [300, 345, 390, 435, 480], 3, '#e9e4d8', u);
      s += `<path d="M${HX - 46},340h22" stroke="${col.cloth2}" stroke-width="3"/>`;
      s += folds(6, 0.2);
      sleeves.type = 'rolled';
      break;
    }
    case 'tank':
    case 'dress':
    case 'blouse':
    case 'gown': {
      s += bare(300);
      let top;
      if (t.outfit === 'tank') {
        top = `M${HX - b.nw - 16},252Q${HX - 34},264,${HX - 48},262C${HX - 50},290,${HX - b.sw + 4},330,${HX - b.sw + 4},360L${HX - b.ww},500L${HX + b.ww},500L${HX + b.sw - 4},360C${HX + b.sw - 4},330,${HX + 50},290,${HX + 48},262Q${HX + 34},264,${HX + b.nw + 16},252Q${HX},298,${HX - b.nw - 16},252Z`;
        sleeves.type = 'none';
      } else if (t.outfit === 'blouse') {
        top = `M${HX - b.sw - 4},300C${HX - 40},${318},${HX + 40},${318},${HX + b.sw + 4},300L${HX + b.sw - 2},352L${HX + b.ww},500L${HX - b.ww},500L${HX - b.sw + 2},352Z`;
        sleeves.type = 'cap';
      } else {
        // sweetheart neckline with straps
        top = `M${HX - b.sw + 16},300C${HX - 50},${290},${HX - 20},${300},${HX},${320}C${HX + 20},${300},${HX + 50},${290},${HX + b.sw - 16},300L${HX + b.sw - 2},352L${HX + b.ww},500L${HX - b.ww},500L${HX - b.sw + 2},352Z`;
        sleeves.type = 'none';
      }
      const tFill = t.outfit === 'gown' ? `url(#${u}sequin)` : fill;
      s += `<path d="${top}" fill="${tFill}"/>`;
      s += `<path d="${top}" fill="url(#${u}clothShade)"/>`;
      if (t.outfit === 'gown') {
        s += `<path data-p="shimmer" d="${top}" fill="url(#${u}shimmer)"/>`;
      }
      if (t.outfit === 'blouse') {
        let r = '';
        for (let i = 0; i <= 12; i++) {
          const x = HX - b.sw + (i / 12) * b.sw * 2;
          const y = 300 + Math.sin((i / 12) * Math.PI) * 16;
          r += `<ellipse cx="${f(x)}" cy="${f(y + 4)}" rx="10" ry="9" fill="${cl}" stroke="${cd}" stroke-width="1"/>`;
        }
        s += r;
      }
      if (t.outfit === 'dress' || t.outfit === 'gown') {
        for (const sx of [-1, 1]) s += `<path d="M${HX + sx * (b.sw - 24)},300L${HX + sx * (b.nw + 26)},258" stroke="${t.outfit === 'gown' ? `url(#${u}gold)` : cd}" stroke-width="3"/>`;
        s += `<path d="M${HX - b.ww + 6},420Q${HX},430,${HX + b.ww - 6},420" stroke="${cd}" stroke-width="3" fill="none" opacity=".5"/>`;
      }
      s += folds(5, 0.22);
      break;
    }
    case 'royal': {
      s += `<path d="${tp}" fill="url(#${u}cloth)"/>` + shadeOver;
      s += `<path d="M${HX - 26},250L${HX},400L${HX + 26},250Z" fill="${col.cloth2}"/>`;
      for (let y = 290; y < 500; y += 36) s += `<path d="M${HX - 30},${y}Q${HX},${y + 14},${HX + 30},${y}" stroke="url(#${u}gold)" stroke-width="3" fill="none"/>`;
      s += buttons(HX, [300, 336, 372, 408, 444, 480], 3.4, `url(#${u}gold)`, u);
      sleeves.type = 'long';
      sleeves.cuff = shade('#e2b23c', 0);
      break;
    }
    default:
      s += `<path d="${tp}" fill="${fill}"/>` + shadeOver;
  }
  return { torso: s, sleeves };
}

// ---- arms ----------------------------------------------------------------------

function capsule(r0, r1, len, ext = 1.05) {
  return `M${-r0},0C${-r0},${-r0 * ext},${r0},${-r0 * ext},${r0},0L${r1},${len}C${r1},${len + r1 * ext},${-r1},${len + r1 * ext},${-r1},${len}Z`;
}

/** Markup for upper arm (local frame) given sleeve spec. */
export function upperArm(b, sl, col, u) {
  const { r0, r1, L1 } = b;
  let s = `<path d="${capsule(r0, r1, L1)}" fill="url(#${u}armG)" stroke="${col.skinLine}" stroke-width="1"/>`;
  if (sl.type === 'none') {
    s += `<path d="M${-r0 * 0.5},6Q${-r0 * 0.7},40,${-r1 * 0.4},${L1 - 10}" stroke="#fff" stroke-width="3" opacity=".12" fill="none" stroke-linecap="round"/>`;
    return s;
  }
  const len = sl.type === 'short' ? L1 * 0.56 : sl.type === 'cap' ? L1 * 0.3 : L1 + 2;
  const sr0 = r0 + 3, sr1 = sl.type === 'short' ? r0 + 1.6 : r1 + 2;
  s += `<path d="M${-sr0},0C${-sr0},${-sr0 * 1.1},${sr0},${-sr0 * 1.1},${sr0},0L${sr1},${len}Q0,${len + 3},${-sr1},${len}Z" fill="${sl.fill}"/>`;
  s += `<path d="M${-sr0},0C${-sr0},${-sr0 * 1.1},${sr0},${-sr0 * 1.1},${sr0},0L${sr1},${len}Q0,${len + 3},${-sr1},${len}Z" fill="url(#${u}sleeveShade)"/>`;
  if (sl.type === 'short' || sl.type === 'cap') {
    s += `<path d="M${-sr1},${len - 4}Q0,${len - 1},${sr1},${len - 4}" stroke="${shade(col.cloth, -0.3)}" stroke-width="1.3" fill="none" opacity=".7"/>`;
  } else {
    s += `<path d="M${-sr1 + 3},${L1 * 0.6}q${sr1 * 0.6},-6,${sr1 * 1.2},2M${-sr1 + 4},${L1 * 0.8}q${sr1 * 0.5},-5,${sr1},1" stroke="${shade(col.cloth, -0.35)}" stroke-width="1.3" fill="none" opacity=".5"/>`;
  }
  if (sl.stripe) s += `<path d="M${sr0 - 4},0L${sr1 - 3},${len}" stroke="#fff" stroke-width="2.5" opacity=".9"/><path d="M${sr0 - 8},0L${sr1 - 7},${len}" stroke="${sl.stripe}" stroke-width="3"/>`;
  return s;
}

export function foreArm(b, sl, col, u, t) {
  const { fr0, fr1, L2 } = b;
  let s = `<path d="${capsule(fr0, fr1, L2)}" fill="url(#${u}armG)" stroke="${col.skinLine}" stroke-width="1"/>`;
  if (t.age < 0.5 && (t.build === 'broad' || t.build === 'heavy')) s += `<path d="M${-fr0 * 0.3},12Q${-fr0 * 0.6},40,${-fr1 * 0.2},${L2 - 16}" stroke="${col.skinD}" stroke-width="1.2" opacity=".25" fill="none"/>`;
  if (t.hairyArms) s += `<path d="M-6,30l2,4M2,24l1,4M-3,48l2,4M5,52l1,4M-7,62l2,3M1,70l1,4" stroke="${col.beard}" stroke-width=".7" opacity=".5"/>`;
  if (sl.type === 'long') {
    s += `<path d="M${-fr0 - 2.5},-2L${-fr1 - 2},${L2 - 6}L${fr1 + 2},${L2 - 6}L${fr0 + 2.5},-2Z" fill="${sl.fill}"/>`;
    s += `<path d="M${-fr0 - 2.5},-2L${-fr1 - 2},${L2 - 6}L${fr1 + 2},${L2 - 6}L${fr0 + 2.5},-2Z" fill="url(#${u}sleeveShade)"/>`;
    s += `<path d="M${-fr0},${L2 * 0.4}q${fr0},-5,${fr0 * 2},0" stroke="${shade(col.cloth, -0.35)}" stroke-width="1.2" fill="none" opacity=".5"/>`;
    s += `<rect x="${-fr1 - 2}" y="${L2 - 10}" width="${(fr1 + 2) * 2}" height="9" rx="2" fill="${sl.cuff}"/>`;
    if (t.acc.includes('cufflinks')) s += `<circle cx="${fr1 - 1}" cy="${L2 - 5.5}" r="2" fill="url(#${u}gold)"/>`;
    if (sl.stripe) s += `<path d="M${fr0 - 2},0L${fr1 - 2},${L2 - 10}" stroke="#fff" stroke-width="2.5"/><path d="M${fr0 - 6},0L${fr1 - 6},${L2 - 10}" stroke="${sl.stripe}" stroke-width="3"/>`;
  } else if (sl.type === 'rolled') {
    s += `<path d="M${-fr0 - 3},-6L${-fr0 - 2},12Q0,16,${fr0 + 2},12L${fr0 + 3},-6Z" fill="${sl.cuff}"/>`;
    s += `<path d="M${-fr0 - 2},3Q0,7,${fr0 + 2},3" stroke="${shade(sl.cuff, -0.25)}" stroke-width="1.2" fill="none"/>`;
  }
  return s;
}

/** Watches and bracelets sit on the forearm near the wrist. */
export function wristWear(b, t, col, u) {
  let s = '';
  const y = b.L2 - 14;
  if (t.acc.includes('watch')) {
    s += `<rect x="${-b.fr1 - 2}" y="${y - 3}" width="${b.fr1 * 2 + 4}" height="7" rx="2" fill="${col.watchBand || '#3a2516'}"/>`;
    s += `<circle cx="0" cy="${y + 0.5}" r="6.2" fill="url(#${u}gold)"/><circle cx="0" cy="${y + 0.5}" r="4.6" fill="#f6f1e2"/><path d="M0,${y + 0.5}v-3M0,${y + 0.5}l2,1" stroke="#333" stroke-width=".8"/>`;
  }
  if (t.acc.includes('bangles')) {
    for (let i = 0; i < 3; i++) s += `<ellipse cx="0" cy="${y - 2 + i * 4}" rx="${b.fr1 + 3}" ry="2.4" fill="none" stroke="url(#${u}gold)" stroke-width="2"/>`;
  }
  return s;
}

// ---- hands ---------------------------------------------------------------------

/** One finger: polyline through pts with radius r (outline, fill, sheen, nail). */
function finger(pts, r, col, nail = true) {
  const d = 'M' + pts.map((p) => `${f(p[0])},${f(p[1])}`).join('L');
  const [a, b] = [pts[pts.length - 2], pts[pts.length - 1]];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const nx = b[0] - Math.cos(ang) * r * 0.55, ny = b[1] - Math.sin(ang) * r * 0.55;
  return `<path d="${d}" stroke="${col.skinLine}" stroke-width="${f(r * 2 + 1.3)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" stroke="${col.skin}" stroke-width="${f(r * 2)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" stroke="${col.skinL}" stroke-width="${f(r * 0.7)}" fill="none" stroke-linecap="round" opacity=".5" transform="translate(${f(-r * 0.35)} 0)"/>` +
    (nail ? `<ellipse cx="${f(nx)}" cy="${f(ny)}" rx="${f(r * 0.62)}" ry="${f(r * 0.78)}" transform="rotate(${f(ang * 57.3 - 90)} ${f(nx)} ${f(ny)})" fill="${col.nail}" opacity=".9"/>` : '');
}

const PALM = 'M-9.5,-1C-12.5,6,-13,15,-10.5,22C-6,25.5,6,25.5,10.5,22C13,15,12.5,6,9.5,-1C5,-4,-5,-4,-9.5,-1Z';

/** A domino tile drawn upright, centred at 0,0. back=true shows the back. */
export function tileMarkup(w, h, u, back, pips = [5, 3]) {
  if (back) {
    return `<rect x="${-w / 2 + 2.5}" y="${-h / 2 + 1}" width="${w}" height="${h}" rx="${w * 0.18}" fill="#b9a888"/>` +
      `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${w * 0.18}" fill="url(#${u}tileBack)" stroke="#8a7a62" stroke-width=".7"/>` +
      `<rect x="${-w / 2 + 2}" y="${-h / 2 + 2}" width="${w - 4}" height="${h - 4}" rx="${w * 0.13}" fill="none" stroke="#fff" stroke-width=".8" opacity=".55"/>` +
      `<circle r="${w * 0.2}" fill="none" stroke="#c0392b" stroke-width="1.1" opacity=".85"/><path d="M0,${-w * 0.12}l${w * 0.1},${w * 0.12}l${-w * 0.1},${w * 0.12}l${-w * 0.1},${-w * 0.12}Z" fill="#c0392b"/>`;
  }
  const P = {
    0: [], 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  };
  const q = w * 0.26, half = h / 4;
  let pipsS = '';
  pips.forEach((n, i) => {
    const cy = (i === 0 ? -1 : 1) * half;
    for (const [x, y] of P[n]) pipsS += `<circle cx="${f(x * q)}" cy="${f(cy + y * q)}" r="${f(w * 0.1)}"/>`;
  });
  return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${w * 0.16}" fill="url(#${u}tileFace)" stroke="#8a7a66" stroke-width=".8"/>` +
    `<path d="M${-w / 2 + 2},0H${w / 2 - 2}" stroke="#7a6a58" stroke-width=".9"/><g fill="#1b1410">${pipsS}</g>`;
}

/**
 * All hand shapes for one hand. Returns markup with one <g data-p="hs-NAME">
 * per shape. side: -1 for the screen-left hand (mirrored), +1 for right.
 */
export function buildHands(t, b, col, u, side) {
  const hs = b.hs;
  const rings = t.acc.includes('rings');
  const ring = (x, y) => (rings ? `<ellipse cx="${x}" cy="${y}" rx="3.6" ry="1.8" fill="url(#${u}gold)"/>${t.boss ? `<circle cx="${x}" cy="${y - 0.5}" r="1.6" fill="${col.gem || '#e33'}"/>` : ''}` : '');
  const palm = `<path d="${PALM}" fill="url(#${u}handG)" stroke="${col.skinLine}" stroke-width="1"/>` +
    `<path d="M-6,6l2,10M0,5v12M6,6l-1.5,10" stroke="${col.skinD}" stroke-width=".9" opacity=".25" fill="none"/>`;
  const knuckles = `<path d="M-9,19q1.5,-2.5,3,0M-3.8,20q1.5,-2.5,3,0M1.6,20q1.5,-2.5,3,0M6.6,18.5q1.4,-2.3,2.8,0" stroke="${col.skinD}" stroke-width=".9" fill="none" opacity=".45"/>`;
  const shapes = {};
  shapes.relax = palm +
    finger([[-7.5, 19], [-8.6, 30], [-7.6, 37]], 2.9, col) +
    finger([[-2.4, 20], [-2.6, 32], [-1.8, 39]], 3, col) +
    finger([[2.8, 20], [3.4, 31], [3.8, 37.5]], 2.8, col) +
    finger([[7.8, 18], [9.4, 27], [9.8, 33]], 2.4, col) +
    finger([[-9.5, 6], [-14, 16], [-12.4, 25]], 3.3, col) + knuckles + ring(-2.4, 26);
  // fan of tiles (backs to the viewer) gripped by fingers in front
  let fan = '';
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * 11;
    fan += `<g transform="rotate(${a}) translate(0 -24)">${tileMarkup(21, 38, u, true)}</g>`;
  }
  shapes.hold = `<g data-p="fan">${fan}</g>` + palm +
    finger([[-9, 4], [-9.5, -3]], 2.9, col) + finger([[-3.2, 5], [-3.2, -4]], 3, col) + finger([[2.6, 5], [2.8, -3.5]], 2.9, col) + finger([[8, 5], [8.6, -1]], 2.5, col) +
    finger([[-10, 10], [-15, 4], [-15, -2]], 3.3, col) + ring(-3.2, 8);
  shapes.tile = palm +
    finger([[2.8, 20], [4.4, 28], [2.6, 31]], 2.8, col, false) + finger([[7.8, 18], [9.4, 25], [7.6, 29]], 2.4, col, false) +
    `<g transform="translate(-4 33) rotate(-8)">${tileMarkup(17, 32, u, false, t.boss ? [6, 6] : [5, 3])}</g>` +
    finger([[-7.5, 19], [-8.8, 27], [-9.4, 31]], 2.9, col) + finger([[-2.4, 20], [-2.6, 27], [-1.4, 31]], 3, col) +
    finger([[-9.5, 6], [-15, 16], [-14.6, 28]], 3.3, col) + knuckles + ring(-2.4, 25);
  shapes.open = `<path d="${PALM}" fill="${col.palm}" stroke="${col.skinLine}" stroke-width="1"/>` +
    `<path d="M-7,8q6,4,15,0M-8,14q8,3,16,-2M-4,4q-3,8,-1,18" stroke="${col.skinD}" stroke-width=".9" fill="none" opacity=".4"/>` +
    finger([[-8, 20], [-11, 32], [-12.5, 42]], 2.9, col, false) + finger([[-2.6, 22], [-3, 35], [-3.2, 46]], 3, col, false) +
    finger([[2.8, 21], [4.5, 33], [5.5, 43]], 2.8, col, false) + finger([[8, 18], [11.5, 27], [13.5, 35]], 2.4, col, false) +
    finger([[-10, 6], [-18, 13], [-23, 20]], 3.3, col, false) + ring(-3, 29);
  shapes.point = palm +
    finger([[2.8, 20], [4.8, 25], [2.8, 28]], 2.8, col, false) + finger([[7.8, 18], [9.6, 23], [7.4, 26]], 2.4, col, false) +
    finger([[-2.4, 20], [-2.2, 26], [-4.4, 29]], 3, col, false) +
    finger([[-7.5, 19], [-8.5, 34], [-9, 46]], 2.9, col) +
    finger([[-9.5, 6], [-13, 15], [-6, 24]], 3.3, col) + knuckles + ring(-2.4, 24);
  shapes.fist = palm +
    finger([[-7.5, 19], [-8, 25], [-5, 27]], 3, col, false) + finger([[-2.4, 20], [-2.4, 26], [0.6, 28]], 3.1, col, false) +
    finger([[2.8, 20], [3.2, 25.5], [5.6, 27]], 2.9, col, false) + finger([[7.8, 18], [8.6, 23], [10, 24]], 2.5, col, false) +
    finger([[-9.5, 6], [-12, 17], [-3, 22]], 3.3, col) + knuckles + ring(-2.4, 23);
  if (t.prop === 'fan') {
    let ribs = '', seg = '';
    const N = 13, rad = 58;
    for (let i = 0; i < N; i++) {
      const a = (-62 + (i / (N - 1)) * 124) * (Math.PI / 180);
      ribs += `M0,0L${f(Math.sin(a) * rad)},${f(Math.cos(a) * rad)}`;
      if (i < N - 1) {
        const a2 = (-62 + ((i + 1) / (N - 1)) * 124) * (Math.PI / 180);
        seg += `<path d="M${f(Math.sin(a) * 14)},${f(Math.cos(a) * 14)}L${f(Math.sin(a) * rad)},${f(Math.cos(a) * rad)}A${rad},${rad} 0 0 0 ${f(Math.sin(a2) * rad)},${f(Math.cos(a2) * rad)}L${f(Math.sin(a2) * 14)},${f(Math.cos(a2) * 14)}Z" fill="${i % 2 ? col.fanA : col.fanB}"/>`;
      }
    }
    shapes.fan = `<g transform="translate(-2 18)">${seg}<path d="${ribs}" stroke="${shade(col.fanA, -0.4)}" stroke-width=".7" opacity=".7"/>` +
      `<path d="M${f(Math.sin(-1.08) * 50)},${f(Math.cos(-1.08) * 50)}A50,50 0 0 0 ${f(Math.sin(1.08) * 50)},${f(Math.cos(1.08) * 50)}" stroke="#fff" stroke-width="1.5" fill="none" opacity=".6" stroke-dasharray="1 3"/>` +
      `<circle r="2.5" fill="url(#${u}gold)"/></g>` + shapes.fist;
  }
  let s = '';
  for (const [name, m] of Object.entries(shapes)) {
    s += `<g data-p="hs-${name}" style="display:none" transform="scale(${f(hs)})">${m}</g>`;
  }
  return s;
}

// ---- accessories over the torso ------------------------------------------------

export function neckWear(t, b, col, u) {
  let s = '';
  if (t.acc.includes('chain')) {
    s += `<path d="M${HX - b.nw - 6},250Q${HX - 10},300,${HX},302Q${HX + 10},300,${HX + b.nw + 6},250" stroke="url(#${u}gold)" stroke-width="3" fill="none" stroke-dasharray="3.2 1.3"/>`;
    s += `<g transform="translate(${HX} 312)"><rect x="-6" y="-9" width="12" height="20" rx="2.5" fill="#f8f2e4" stroke="url(#${u}gold)" stroke-width="1.6"/><path d="M-4,1h8" stroke="#555" stroke-width=".8"/><circle cy="-4.5" r="1.3" fill="#222"/><circle cx="-2" cy="5" r="1.1" fill="#222"/><circle cx="2" cy="7" r="1.1" fill="#222"/></g>`;
  }
  if (t.acc.includes('cross')) {
    s += `<path d="M${HX - b.nw - 2},252Q${HX},310,${HX + b.nw + 2},252" stroke="url(#${u}gold)" stroke-width="1.4" fill="none"/>`;
    s += `<path d="M${HX},288v18M${HX - 5},293h10" stroke="url(#${u}gold)" stroke-width="3" stroke-linecap="round"/>`;
  }
  if (t.acc.includes('pearls')) {
    for (let i = 0; i <= 18; i++) {
      const k = i / 18, x = HX - b.nw - 8 + k * (b.nw + 8) * 2, y = 252 + Math.sin(k * Math.PI) * 34;
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="3" fill="url(#${u}pearl)"/>`;
    }
  }
  if (t.acc.includes('suspenders')) {
    for (const sx of [-1, 1]) s += `<path d="M${HX + sx * 50},262L${HX + sx * 40},500" stroke="${col.cloth2}" stroke-width="9"/><path d="M${HX + sx * 50},262L${HX + sx * 40},500" stroke="#000" stroke-width="9" opacity=".15" stroke-dasharray="1 3"/>`;
  }
  if (t.acc.includes('medal')) {
    s += `<path d="M${HX - 16},250L${HX},300L${HX + 16},250" stroke="#c22" stroke-width="5" fill="none"/><circle cx="${HX}" cy="310" r="10" fill="url(#${u}gold)"/><path d="M${HX - 5},310h10M${HX},305v10" stroke="#8a6a1a" stroke-width="1.5"/>`;
  }
  return s;
}

export function hairFlower(t, g, col) {
  if (!t.acc.includes('flower')) return '';
  const x = HX - g.tw - 4, y = 108;
  let p = '';
  for (let i = 0; i < 5; i++) {
    const a = i * 72;
    p += `<ellipse cx="0" cy="-9" rx="7" ry="10" transform="rotate(${a})" fill="${col.flower}"/>`;
    p += `<path d="M0,-2L0,-15" transform="rotate(${a})" stroke="${shade(col.flower, -0.3)}" stroke-width=".8" opacity=".6"/>`;
  }
  return `<g transform="translate(${x} ${y}) rotate(-20)"><path d="M-8,10q-14,6,-20,-2q10,-6,20,2Z" fill="#2f7a3a"/>${p}<circle r="4" fill="${shade(col.flower, -0.35)}"/><path d="M0,0l6,-12" stroke="#f6d24a" stroke-width="1.4"/><circle cx="6" cy="-12" r="1.8" fill="#f6d24a"/></g>`;
}

/** Things standing on the table in front of the character. */
export function tableProp(t, col, u) {
  if (t.prop === 'coffee') {
    return `<g transform="translate(330 470)"><ellipse cx="0" cy="16" rx="30" ry="8" fill="#000" opacity=".25"/><ellipse cx="0" cy="12" rx="28" ry="7" fill="#f3efe6" stroke="#b8ad9c"/>` +
      `<path d="M-17,-14h34l-4,26q-13,6,-26,0Z" fill="url(#${u}cup)"/><ellipse cx="0" cy="-14" rx="17" ry="4.5" fill="#f6f1e6" stroke="#c8bba8"/><ellipse cx="0" cy="-13.5" rx="14" ry="3.2" fill="#3b1e0e"/>` +
      `<path d="M17,-8q12,0,10,10q-2,6,-12,6" stroke="#f3efe6" stroke-width="3.2" fill="none"/>` +
      `<g data-p="steam" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"><path d="M-6,-20q-6,-10,0,-18q6,-8,0,-18"/><path d="M6,-22q-6,-10,0,-18q6,-8,0,-16"/></g></g>`;
  }
  if (t.prop === 'cocktail') {
    return `<g transform="translate(334 440)"><ellipse cx="0" cy="58" rx="22" ry="6" fill="#000" opacity=".25"/>` +
      `<path d="M-18,-10L-14,56H14L18,-10Z" fill="url(#${u}glass)" stroke="#fff" stroke-opacity=".5"/>` +
      `<path d="M-16,4L-14,54H14L16,4Z" fill="${col.drink}" opacity=".55"/>` +
      `<rect x="-9" y="14" width="11" height="11" rx="2" fill="#fff" opacity=".35" transform="rotate(14)"/><rect x="1" y="28" width="10" height="10" rx="2" fill="#fff" opacity=".3" transform="rotate(-10)"/>` +
      `<path d="M-6,10q-6,-8,2,-12q4,6,-2,12ZM4,6q8,-6,10,2q-6,4,-10,-2Z" fill="#3c9a3c"/>` +
      `<circle cx="14" cy="-8" r="9" fill="#9bd04a" stroke="#5f9a20" stroke-width="1.5"/><path d="M14,-8l0,-8M14,-8l7,4M14,-8l-7,4" stroke="#e8f6c8" stroke-width="1"/>` +
      `<path d="M-4,-36L4,40" stroke="${col.accent}" stroke-width="3.2" stroke-linecap="round"/>` +
      `<path d="M-15,-6L-12,50" stroke="#fff" stroke-width="2.5" opacity=".35"/></g>`;
  }
  return '';
}

