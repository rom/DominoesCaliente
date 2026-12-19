// Dominoes Caliente — illustrated, animated characters.
//
// Characters are drawn procedurally as layered SVG (gradients, patterns,
// hundreds of strokes for hair and fabric) and brought to life by a rig
// (see ./chars/rig.js): breathing, blinking, eye saccades, mood blending,
// lip-sync visemes and keyframed gestures with IK-driven arms.
//
// Public API:
//   ROSTER                         every character (players, opponents, bosses)
//   createCharacter(id, opts)      -> live actor handle
//   portraitSVG(id, size)          -> static head-and-shoulders SVG markup
//   opponentForLevel(level)        -> roster entry for campaign level 1..40

import { ROSTER as CAST } from './chars/roster.js';
import { buildSVG } from './chars/build.js';
import { Actor, MOODS, restTransforms } from './chars/rig.js';

export const ROSTER = CAST;
export const MOOD_NAMES = Object.keys(MOODS);
export const ANIMATIONS = ['enter', 'exit', 'think', 'place', 'slam', 'draw', 'pass', 'win', 'lose', 'taunt', 'celebrate', 'shuffle', 'wave', 'point'];

const BY_ID = new Map(ROSTER.map((c) => [c.id, c]));
let uidCounter = 0;

function byId(id) {
  return BY_ID.get(id) || ROSTER.find((c) => c.kind === 'player');
}

/** Insert the rest pose into freshly built markup (so it looks right before the first frame). */
function withRestPose(svg, geom, traits) {
  const pose = restTransforms(geom, traits);
  let out = svg;
  for (const [k, v] of Object.entries(pose)) {
    if (k.includes('@')) {
      const [shape, side] = k.split('@');
      // show the rest shape on that side: the hand groups are in L then R order
      const tag = `data-p="${shape}" style="display:none"`;
      const idx = side === 'L' ? out.indexOf(tag) : out.indexOf(tag, out.indexOf('data-p="hR"'));
      if (idx >= 0) out = out.slice(0, idx) + `data-p="${shape}"` + out.slice(idx + tag.length);
    } else {
      out = out.replace(`data-p="${k}"`, `data-p="${k}" transform="${v}"`);
    }
  }
  return out;
}

let styleInjected = false;
function injectStyle() {
  if (styleInjected || typeof document === 'undefined') return;
  styleInjected = true;
  const st = document.createElement('style');
  st.textContent = `
.dc-char{position:relative;width:100%;height:100%;pointer-events:none;user-select:none}
.dc-char>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.dc-bubble{position:absolute;left:50%;top:0;transform:translate(-50%,-8%) scale(.6);opacity:0;
  max-width:min(88%,22em);padding:.55em .95em;border-radius:1.1em;background:#fffaf0;color:#2a1608;
  font:600 clamp(12px,1.6vmin + 4px,34px)/1.25 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center;
  box-shadow:0 .3em 1.2em rgba(0,0,0,.35),inset 0 -2px 0 rgba(0,0,0,.08);
  transition:opacity .18s ease,transform .28s cubic-bezier(.2,1.6,.4,1);z-index:2;white-space:normal;width:max-content}
.dc-bubble::after{content:"";position:absolute;left:50%;bottom:-.55em;width:1.1em;height:1.1em;background:inherit;
  transform:translateX(-50%) rotate(45deg);border-radius:0 0 .25em 0;box-shadow:.2em .2em .4em rgba(0,0,0,.12)}
.dc-bubble.on{opacity:1;transform:translate(-50%,-8%) scale(1)}
.dc-char.portrait .dc-bubble{top:-6%}
@media (prefers-reduced-motion:reduce){.dc-bubble{transition:opacity .2s}}
`;
  document.head.appendChild(st);
}

/**
 * Create a live, animated character.
 * opts: {lang:'en'|'sv', mirror:false, framing:'half'|'portrait',
 *        table:false|true|'wood'|'felt'|'marble'  (draw a table top the arms rest on)}
 */
export function createCharacter(id, opts = {}) {
  injectStyle();
  const entry = byId(id);
  const traits = entry.traits;
  const u = `dc${++uidCounter}${entry.id}-`;
  const framing = opts.framing === 'portrait' ? 'portrait' : 'half';
  const built = buildSVG(traits, u, { framing, mirror: !!opts.mirror, table: opts.table === true ? 'wood' : opts.table || false });
  const el = document.createElement('div');
  el.className = `dc-char dc-${entry.kind} ${framing}`;
  el.dataset.character = entry.id;
  // markup is generated entirely by this module from static data (no user input)
  el.innerHTML = withRestPose(built.svg, built.geom, traits);
  const bubble = document.createElement('div');
  bubble.className = 'dc-bubble';
  bubble.setAttribute('role', 'status');
  bubble.setAttribute('aria-live', 'polite');
  el.appendChild(bubble);
  const svg = el.querySelector('svg');
  const actor = new Actor(svg, built.geom, traits, { kind: entry.kind, mirror: !!opts.mirror });
  let bubbleTimer = 0;

  return {
    el,
    entry,
    setMood: (m) => actor.setMood(m),
    play: (anim) => actor.play(anim),
    say(text, ms) {
      const dur = ms || 900 + String(text).length * 55;
      bubble.textContent = String(text);
      bubble.classList.add('on');
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => bubble.classList.remove('on'), dur);
      return actor.say(String(text), dur);
    },
    lookAt: (x, y) => actor.lookAt(x, y),
    setPaused: (p) => actor.setPaused(p),
    /** Pick a random line of a quote category in the given language. */
    quote(kind, lang = opts.lang || 'en') {
      const q = entry.quotes[kind];
      const list = (q && (q[lang] || q.en)) || [];
      return list[Math.floor(Math.random() * list.length)] || '';
    },
    destroy() {
      clearTimeout(bubbleTimer);
      actor.destroy();
      el.remove();
    },
  };
}

/** Static head-and-shoulders SVG markup (unique ids per call). */
export function portraitSVG(id, size = 128) {
  const entry = byId(id);
  const u = `dp${++uidCounter}${entry.id}-`;
  const built = buildSVG(entry.traits, u, { framing: 'portrait' });
  const svg = withRestPose(built.svg, built.geom, entry.traits);
  return svg.replace('<svg ', `<svg width="${size}" height="${size}" `);
}

/** The opponent waiting at a campaign level (1..40). */
export function opponentForLevel(level) {
  const l = Math.max(1, Math.min(40, Math.round(level) || 1));
  return ROSTER.find((c) => c.level === l && c.kind !== 'player');
}
