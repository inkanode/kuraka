import { api } from './api.js';
import { h } from './h.js';
import { t, setBrand } from './i18n.js';
import { setTenantTheme, getPalette, isDark } from './theme.js';

// Built-in look; the API returns only the keys the active scope sets.
const MARKS = { light: '/assets/brand/mark.svg', dark: '/assets/brand/mark-reversed.svg', lapisLight: '/assets/brand/mark-lapis.svg', lapisDark: '/assets/brand/mark-lapis-reversed.svg' };
const FAVICONS = { oxido: '/assets/favicon.svg', lapis: '/assets/favicon-lapis.svg' };
const SEALS = { light: '/assets/brand/powered-by-light.svg', dark: '/assets/brand/powered-by-dark.svg' };
let logo = null;
let brandName = null;
let banner = null;
let icon = null;
let seal = { mode: 'default' };

// The logo as a URL: the tenant's own, else the sign that matches the active theme.
export function brandLogo() {
  if (logo) return logo;
  const lapis = getPalette() === 'lapis';
  return isDark() ? (lapis ? MARKS.lapisDark : MARKS.dark) : (lapis ? MARKS.lapisLight : MARKS.light);
}
export function brandBanner() { return banner; }
export function brandSeal() { return seal; }

const SVG = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  return el;
}
// The default sign is drawn inline so it follows the theme colours (and their transition);
// a tenant logo is a plain image.
export function brandMark({ size = 28 } = {}) {
  const wrap = h('span', { class: 'brand-mark' });
  if (logo) { wrap.append(h('img', { src: logo, alt: '', width: size, height: size })); return wrap; }
  const svg = svgEl('svg', { viewBox: '0 0 96 96', width: size, height: size, 'aria-hidden': 'true', focusable: 'false' });
  svg.append(
    svgEl('path', { class: 'mk-line', d: 'M18 82L26.16 23.97Q26.64 20.5 30.14 20.5L35.5 20.5Q39 20.5 39 17L39 17Q39 13.5 42.5 13.5L53.5 13.5Q57 13.5 57 17L57 17Q57 20.5 60.5 20.5L65.86 20.5Q69.36 20.5 69.84 23.97L78 82' }),
    svgEl('path', { class: 'mk-line', d: 'M32.5 82L38.27 40.95Q38.96 36 43.96 36L52.04 36Q57.04 36 57.73 40.95L63.5 82' }),
    svgEl('circle', { class: 'mk-node', cx: 48, cy: 80.2, r: 4.8 }));
  wrap.append(svg);
  return wrap;
}
// Outlined wordmark from the approved Kuraka lockup.
const WORDMARK = 'M12.176 3.384375 10.40425 1.023625 12.1665 -1.204125H13.601L11.53 1.3015L11.5775 0.700625L13.696 3.384375ZM9.25 3.384375V-3.484125H10.49925V3.384375ZM16.225375 3.484125Q15.622569245 3.484125 15.150909622 3.22525Q14.67925 2.966375 14.4144375 2.510284308Q14.149625 2.054193616 14.149625 1.458159723V-1.204125H15.398875V1.427375Q15.398875 1.712741429 15.495953125 1.915179643Q15.59303125 2.117617857 15.780907452 2.226121429Q15.968783654 2.334625 16.227709052 2.334625Q16.61725 2.334625 16.833375 2.0969825Q17.0495 1.85934 17.0495 1.427375V-1.204125H18.29875V1.45825Q18.29875 2.0615 18.035125 2.5175Q17.7715 2.9735 17.30432554 3.2288125Q16.837151079 3.484125 16.225375 3.484125ZM19.282 3.384375V-1.204125H20.53125V3.384375ZM20.53125 0.85025 20.044375 0.5225Q20.134625 -0.315875 20.543110429 -0.8075Q20.951595859 -1.299125 21.716375 -1.299125Q22.053625 -1.299125 22.3184375 -1.1875Q22.58325 -1.075875 22.797 -0.833625L22.02275 0.064125Q21.9135 -0.054625 21.767173611 -0.1104375Q21.620847222 -0.16625 21.429 -0.16625Q21.03 -0.16625 20.780625 0.082527516Q20.53125 0.331305031 20.53125 0.85025ZM25.324 3.479375Q24.697 3.479375 24.1970625 3.165875Q23.697125 2.852375 23.4085625 2.31325Q23.12 1.774125 23.12 1.09725Q23.12 0.41325 23.4085625 -0.1270625Q23.697125 -0.667375 24.1970625 -0.98325Q24.697 -1.299125 25.324 -1.299125Q25.818 -1.299125 26.2075 -1.09725Q26.597 -0.895375 26.8333125 -0.5415Q27.069625 -0.187625 27.08625 0.263625V1.916625Q27.069625 2.367875 26.836875 2.72175Q26.604125 3.075625 26.2110625 3.2775Q25.818 3.479375 25.324 3.479375ZM25.55675 2.329875Q26.07925 2.329875 26.399875 1.9819375Q26.7205 1.634 26.7205 1.090125Q26.7205 0.724375 26.575625 0.4453125Q26.43075 0.16625 26.1695 0.0083125Q25.90825 -0.149625 25.559125 -0.149625Q25.217125 -0.149625 24.955875 0.0083125Q24.694625 0.16625 24.5438125 0.4465Q24.393 0.72675 24.393 1.090125Q24.393 1.4535 24.542625 1.73375Q24.69225 2.014 24.9546875 2.1719375Q25.217125 2.329875 25.55675 2.329875ZM26.656375 3.384375V2.15175L26.855875 1.033125L26.656375 -0.076V-1.204125H27.89375V3.384375ZM31.917 3.384375 30.14525 1.023625 31.9075 -1.204125H33.342L31.271 1.3015L31.3185 0.700625L33.437 3.384375ZM28.991 3.384375V-3.484125H30.24025V3.384375ZM35.926 3.479375Q35.299 3.479375 34.7990625 3.165875Q34.299125 2.852375 34.0105625 2.31325Q33.722 1.774125 33.722 1.09725Q33.722 0.41325 34.0105625 -0.1270625Q34.299125 -0.667375 34.7990625 -0.98325Q35.299 -1.299125 35.926 -1.299125Q36.42 -1.299125 36.8095 -1.09725Q37.199 -0.895375 37.4353125 -0.5415Q37.671625 -0.187625 37.68825 0.263625V1.916625Q37.671625 2.367875 37.438875 2.72175Q37.206125 3.075625 36.8130625 3.2775Q36.42 3.479375 35.926 3.479375ZM36.15875 2.329875Q36.68125 2.329875 37.001875 1.9819375Q37.3225 1.634 37.3225 1.090125Q37.3225 0.724375 37.177625 0.4453125Q37.03275 0.16625 36.7715 0.0083125Q36.51025 -0.149625 36.161125 -0.149625Q35.819125 -0.149625 35.557875 0.0083125Q35.296625 0.16625 35.1458125 0.4465Q34.995 0.72675 34.995 1.090125Q34.995 1.4535 35.144625 1.73375Q35.29425 2.014 35.5566875 2.1719375Q35.819125 2.329875 36.15875 2.329875ZM37.258375 3.384375V2.15175L37.457875 1.033125L37.258375 -0.076V-1.204125H38.49575V3.384375Z';
function brandWordmark() {
  if (brandName) return h('span', { class: 'brand-name' }, brandName);
  const svg = svgEl('svg', { class: 'brand-wordmark', viewBox: '9.25 -3.5 29.25 7', role: 'img', 'aria-label': t('brand') });
  svg.append(svgEl('path', { d: WORDMARK, fill: 'currentColor' }));
  return h('span', { class: 'brand-name' }, svg);
}

// Sign and name together, as the sidebar and the sign-in page show them.
export function brandLockup({ size = 28, href } = {}) {
  const children = [brandMark({ size }), brandWordmark()];
  return href ? h('a', { class: 'brand', href }, children) : h('div', { class: 'brand' }, children);
}

const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : null;
// Images load only from this origin.
function local(value) {
  if (typeof value !== 'string' || !value) return null;
  try { const url = new URL(value, location.origin); return url.origin === location.origin ? url.href : null; } catch { return null; }
}
// Only https links open from the footer seal.
function secureLink(value) {
  if (typeof value !== 'string' || !value) return null;
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : null; } catch { return null; }
}

// The footer seal: an image for the active theme, or nothing when the brand hides it.
export function sealNode() {
  if (seal.mode === 'hidden') return null;
  const own = seal.mode === 'custom';
  const img = h('img', { class: 'seal-img', src: isDark() ? seal.dark : seal.light, alt: own ? t('brand') : t('footer'), width: 146, height: 32,
    'data-light': seal.light, 'data-dark': seal.dark });
  const link = own && seal.url ? h('a', { href: seal.url, target: '_blank', rel: 'noopener noreferrer' }, img) : img;
  return h('div', { class: ['seal', own && 'seal-custom'] }, link);
}

// Layouts and the sign-in page keep this slot; the seal inside it changes with the brand.
export function sealSlot() {
  const node = sealNode();
  return h('div', { class: 'seal-slot' }, node);
}

function syncThemeAssets() {
  // Seals and the favicon already on screen follow a theme change without a re-render.
  for (const img of document.querySelectorAll('.seal-img')) img.setAttribute('src', (isDark() ? img.dataset.dark : img.dataset.light) || img.getAttribute('src'));
  if (!icon) setFavicon(FAVICONS[getPalette() === 'lapis' ? 'lapis' : 'oxido'], true);
}
function setFavicon(href, svg) {
  let link = document.querySelector('link[rel="icon"]');
  if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.append(link); }
  if (link.getAttribute('href') !== href) link.setAttribute('href', href);
  if (svg) link.type = 'image/svg+xml'; else link.removeAttribute('type');
}
window.addEventListener('themechange', syncThemeAssets);

export async function loadBranding() {
  let data = {};
  try { data = await api('GET', '/branding/kuraka') || {}; } catch { /* Built-in defaults stay. */ }
  // A brand with only `color` (an older backend) is a custom theme.
  const color = hex(data.color);
  const palette = ['oxido', 'lapis', 'custom'].includes(data.theme) ? data.theme : (color ? 'custom' : null);
  brandName = typeof data.name === 'string' ? data.name.trim() : null;
  setBrand(brandName);
  logo = local(data.logo);
  banner = local(data.banner);
  icon = local(data.icon);
  const sealMode = data.seal === 'hidden' ? 'hidden' : data.seal === 'custom' ? 'custom' : 'default';
  const light = local(data.seal_light);
  const darkSeal = local(data.seal_dark);
  seal = sealMode === 'custom' && (light || darkSeal)
    ? { mode: 'custom', light: light || darkSeal, dark: darkSeal || light, url: secureLink(data.seal_url) }
    : { mode: sealMode === 'hidden' ? 'hidden' : 'default', light: SEALS.light, dark: SEALS.dark, url: null };
  setTenantTheme({ palette, mode: data.mode, color, accent: hex(data.accent_color) });
  if (icon) setFavicon(icon, false); else syncThemeAssets();
  // Brand marks already on screen follow without a re-render.
  for (const el of document.querySelectorAll('.brand')) {
    el.querySelector('.brand-mark')?.replaceWith(brandMark({ size: Number(el.querySelector('svg, img')?.getAttribute('width')) || 28 }));
    el.querySelector('.brand-name')?.replaceWith(brandWordmark());
  }
  for (const slot of document.querySelectorAll('.seal-slot')) slot.replaceChildren(...[sealNode()].filter(Boolean));
}
