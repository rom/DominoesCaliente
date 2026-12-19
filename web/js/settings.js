// Player settings, persisted in localStorage. Server defaults (from
// /api/config, i.e. the command line or config file) fill anything the player
// has not chosen yet.

const KEY = 'dc.settings.v1';

export const DEFAULT_KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  play: ['Enter', 'Space'],
  draw: ['KeyR'],
  pass: ['KeyP'],
  hint: ['KeyH'],
  peek: ['Digit2'],
  swap: ['Digit3'],
  fuego: ['Digit4'],
  view: ['KeyV'],
  menu: ['Escape'],
  help: ['F1', 'Slash'],
  fullscreen: ['KeyF'],
};

export const THEMES = {
  caliente: { accent: '#ff6a3d', accent2: '#ffc24a', bg: '#1a0b08', panel: 'rgba(38,14,10,0.86)', text: '#fff4e6' },
  tropical: { accent: '#18c9b5', accent2: '#ff5fa2', bg: '#062224', panel: 'rgba(6,40,44,0.86)', text: '#effffb' },
  noir: { accent: '#d6b25c', accent2: '#f2e3b3', bg: '#0b0b0c', panel: 'rgba(16,16,18,0.9)', text: '#f4efe2' },
  neon: { accent: '#ff3fb4', accent2: '#35f0ff', bg: '#0c0520', panel: 'rgba(22,8,48,0.86)', text: '#f4ecff' },
  classic: { accent: '#2f9a5f', accent2: '#f0e2b6', bg: '#0b1a12', panel: 'rgba(14,34,24,0.88)', text: '#f6f1e2' },
  contrast: { accent: '#ffff00', accent2: '#00ffff', bg: '#000000', panel: 'rgba(0,0,0,0.95)', text: '#ffffff' },
};

const DEFAULTS = {
  lang: '', // '' = from server / browser
  view: '3d',
  skin: 'ivory',
  surface: 'felt_green',
  theme: 'caliente',
  accent: '',
  textScale: 1,
  quality: 'high',
  speed: 'normal',
  showMoves: true,
  autoPlay: true,
  cinematics: true,
  reducedMotion: false,
  music: 70,
  sfx: 80,
  muted: false,
  difficulty: 'normal',
  variant: 'draw',
  name: '',
  keys: null, // null = DEFAULT_KEYS
};

let s = { ...DEFAULTS };
const listeners = new Set();

export function loadSettings(server = {}) {
  const base = { ...DEFAULTS };
  if (server.defaultView) base.view = server.defaultView;
  if (server.defaultTileSkin) base.skin = server.defaultTileSkin;
  if (server.defaultTheme && THEMES[server.defaultTheme]) base.theme = server.defaultTheme;
  if (server.defaultDifficulty) base.difficulty = server.defaultDifficulty;
  if (server.defaultVariant) base.variant = server.defaultVariant;
  if (typeof server.musicVolume === 'number') base.music = server.musicVolume;
  if (typeof server.sfxVolume === 'number') base.sfx = server.sfxVolume;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) base.reducedMotion = true;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { saved = {}; }
  s = { ...base, ...saved };
  if (!s.lang) {
    const nav = (navigator.language || 'en').slice(0, 2);
    s.lang = server.defaultLanguage || (nav === 'sv' ? 'sv' : 'en');
  }
  return s;
}

export const settings = () => s;

export function setSetting(k, v) {
  s[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ }
  for (const fn of listeners) fn(k, v);
}

export function resetSettings() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  s = { ...DEFAULTS, lang: s.lang };
  for (const fn of listeners) fn('*', null);
}

export function onSetting(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export const keys = () => s.keys || DEFAULT_KEYS;

/** Which action does this KeyboardEvent.code trigger? */
export function actionFor(code) {
  const k = keys();
  for (const a in k) if (k[a].includes(code)) return a;
  return null;
}

export function bindKey(action, code) {
  const k = JSON.parse(JSON.stringify(keys()));
  // a key belongs to one action only
  for (const a in k) k[a] = k[a].filter((c) => c !== code);
  k[action] = [code, ...(k[action] || []).filter((c) => c !== code)].slice(0, 2);
  setSetting('keys', k);
}

export function keyLabel(code) {
  if (!code) return '—';
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '')
    .replace('Left', '←').replace('Right', '→').replace('Up', '↑').replace('Down', '↓')
    .replace(/^←$/, '←').replace('Escape', 'Esc').replace('Space', '␣ Space').replace('Slash', '/');
}

/** Apply the theme colours as CSS custom properties. */
export function applyTheme() {
  const th = THEMES[s.theme] || THEMES.caliente;
  const r = document.documentElement.style;
  r.setProperty('--accent', s.accent || th.accent);
  r.setProperty('--accent2', th.accent2);
  r.setProperty('--bg', th.bg);
  r.setProperty('--panel', th.panel);
  r.setProperty('--text', th.text);
  r.setProperty('--text-scale', String(s.textScale || 1));
  document.documentElement.dataset.theme = s.theme;
  document.documentElement.classList.toggle('reduced-motion', !!s.reducedMotion);
}
