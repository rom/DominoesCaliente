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
}

export const getLang = () => lang;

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
