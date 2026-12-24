// Tiny i18n: flat JSON dictionaries in /i18n/<lang>.json, {name} placeholders,
// English as the fallback for any missing key.

export const LANGS = { en: 'English', sv: 'Svenska' };
const dicts = {};
let lang = 'en';

export async function loadLanguages() {
  await Promise.all(Object.keys(LANGS).map(async (l) => {
    const r = await fetch('i18n/' + l + '.json', { cache: 'no-cache' });
    dicts[l] = await r.json();
  }));
}

export function setLang(l) {
  lang = LANGS[l] ? l : 'en';
  document.documentElement.lang = lang;
  for (const fn of listeners) fn(lang);
}

const listeners = new Set();
export function onLang(fn) { listeners.add(fn); }

export const getLang = () => lang;

/** The language to start in: the player's saved choice, the first of the
 *  browser's languages the game has, the server's default, English. */
export function firstLanguage(saved, server, wanted = navigator.languages || [navigator.language]) {
  const known = (l) => Object.keys(LANGS).find((x) => x === String(l || '').toLowerCase().split('-')[0]);
  return known(saved) || wanted.map(known).find(Boolean) || known(server) || 'en';
}

// Flags for the language pickers. Inline SVG (allowed by the CSP), drawn in a
// 3:2 box; ids are made unique so several pickers can share a page.
let flagSeq = 0;
const FLAG_ART = {
  en: (id) => `<clipPath id="${id}"><path d="M30,15h30v15zv15h-30zh-30v-15zv-15h30z"/></clipPath>`
    + '<path d="M0,0v30h60v-30z" fill="#012169"/>'
    + '<path d="M0,0L60,30M60,0L0,30" stroke="#fff" stroke-width="6"/>'
    + `<path d="M0,0L60,30M60,0L0,30" clip-path="url(#${id})" stroke="#C8102E" stroke-width="4"/>`
    + '<path d="M30,0v30M0,15h60" stroke="#fff" stroke-width="10"/>'
    + '<path d="M30,0v30M0,15h60" stroke="#C8102E" stroke-width="6"/>',
  sv: () => '<path d="M0,0h60v30h-60z" fill="#006AA7"/><path d="M19,0h7v30h-7zM0,11.5h60v7h-60z" fill="#FECC02"/>',
};

/** SVG markup of the flag for a language (decorative: label the button). */
export function flagSVG(l) {
  const art = FLAG_ART[l] || FLAG_ART.en;
  return `<svg class="flag" viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${art('flag' + (++flagSeq))}</svg>`;
}

/** Translate a key, filling {placeholders} from vars. */
export function t(key, vars) {
  let s = (dicts[lang] && dicts[lang][key]) ?? (dicts.en && dicts.en[key]) ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
}

/** Pick the current language from an {en, sv} object. */
export function tr(obj) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  return obj[lang] ?? obj.en ?? '';
}

/** Pick a random line from an {en:[...], sv:[...]} object. */
export function line(obj, rng = Math.random) {
  const arr = obj && (obj[lang] || obj.en);
  return arr && arr.length ? arr[Math.floor(rng() * arr.length)] : '';
}

/** Translate every [data-i18n] element under root. */
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
}
