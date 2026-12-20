// Spanish and English live in the bundles; the other languages load from i18n/locales/<lang>/
// only when chosen, and any key they lack falls back to English.
export const LANGS = ['es', 'en', 'pt', 'fr', 'de', 'it'];
export const BUNDLES = ['core', 'admin', 'audit', 'branding', 'docs', 'domains', 'home', 'integrations', 'monitoring', 'onboard', 'security', 'system'];
const messages = Object.fromEntries(LANGS.map(locale => [locale, {}]));
const loaded = new Set(['es', 'en']);
const warned = new Set();
const pick = code => LANGS.find(locale => code?.toLowerCase().startsWith(locale));
let saved;
try { saved = localStorage.getItem('kuraka.lang'); } catch { /* Storage may be disabled. */ }
let lang = LANGS.includes(saved) ? saved : (pick(navigator.language) || 'es');
async function load(locale) {
  if (loaded.has(locale)) return;
  const parts = await Promise.all(BUNDLES.map(name => import(`../i18n/locales/${locale}/${name}.js`)));
  for (const part of parts) Object.assign(messages[locale], part.default);
  loaded.add(locale);
}
try { await load(lang); } catch { lang = 'es'; }
document.documentElement.lang = lang;
export function registerMessages(bundle) {
  for (const locale of ['es', 'en']) Object.assign(messages[locale], bundle[locale] || {});
}
// Each language's name in its own language, for the language menus.
export function langName(locale) {
  const name = new Intl.DisplayNames([locale], { type: 'language' }).of(locale);
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}
// A configured brand name replaces 'brand' in every language.
let brand = null;
export function setBrand(name) { brand = name || null; }
export function getLang() { return lang; }
export async function setLang(next) {
  if (!LANGS.includes(next)) return;
  try { await load(next); } catch { return; }
  lang = next;
  try { localStorage.setItem('kuraka.lang', lang); } catch { /* Keep the in-memory preference. */ }
  document.documentElement.lang = lang;
  window.dispatchEvent(new Event('langchange'));
}
export function hasMessage(key) { return (messages[lang][key] ?? messages.en[key]) !== undefined; }
export function t(key, vars = {}) {
  if (key === 'brand' && brand) return brand;
  const value = messages[lang][key] ?? messages.en[key];
  if (value === undefined) {
    if (!warned.has(key)) { console.warn(`Missing translation: ${key}`); warned.add(key); }
    return key;
  }
  return value.replace(/\{([^{}]+)\}/g, (match, name) => Object.hasOwn(vars, name) ? String(vars[name]) : match);
}
export function formatDate(value) {
  const date = new Date(typeof value === 'number' ? value * 1000 : value);
  if (Number.isNaN(date.getTime())) return t('date.invalid');
  return new Intl.DateTimeFormat(lang, { dateStyle: 'short', timeStyle: 'short' }).format(date);
}
