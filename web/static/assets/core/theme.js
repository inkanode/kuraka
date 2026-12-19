// Theme: palette (oxido | lapis | custom) x mode (light | dark | system).
// The tenant's brand sets the default; the person's own choice overrides it for them only.
// Everything is applied as attributes and CSS variables on <html>, so the CSP stays strict.
export const PALETTES = ['oxido', 'lapis', 'custom'];
export const MODES = ['light', 'dark', 'system'];
const KEYS = { palette: 'kuraka.palette', mode: 'kuraka.mode' };
const root = document.documentElement;
const dark = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

function read(key, allowed) {
  try { const value = localStorage.getItem(key); return allowed.includes(value) ? value : null; } catch { return null; }
}
function write(key, value) {
  try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch { /* Keep the in-memory choice. */ }
}
const personal = { palette: read(KEYS.palette, PALETTES), mode: read(KEYS.mode, MODES) };
const tenant = { palette: null, mode: null, color: null, accent: null };

// ---- Colour maths (WCAG 2) ----
const hexOk = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const toHex = parts => `#${parts.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
const lum = hex => rgb(hex).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
export function contrast(a, b) { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
const mix = (a, b, amount) => { const x = rgb(a); const y = rgb(b); return toHex([0, 1, 2].map(i => x[i] + (y[i] - x[i]) * amount)); };
const LIGHT_BG = '#F7F4EF';
const DARK_BG = '#1F1B18';
const INK = '#1F1B18';
const PAPER = '#F7F4EF';
const NODE = '#AE864F';
// Moves a colour towards the text colour until it reads at 4.5:1 on the background.
function readable(color, bg, toward) {
  let out = color;
  for (let i = 1; contrast(out, bg) < 4.5 && i <= 40; i++) out = mix(color, toward, i / 40);
  return out;
}
export function deriveCustom(accent, node = NODE) {
  const onAccent = contrast(accent, PAPER) >= contrast(accent, INK) ? PAPER : INK;
  return {
    accent, onAccent, node,
    hover: mix(accent, onAccent === PAPER ? '#000000' : '#FFFFFF', 0.14),
    textLight: readable(accent, LIGHT_BG, INK), textDark: readable(accent, DARK_BG, PAPER),
  };
}

// ---- State ----
export function hasCustom() { return tenant.color != null; }
export function getPalette() {
  if (personal.palette && (personal.palette !== 'custom' || hasCustom())) return personal.palette;
  if (tenant.palette && (tenant.palette !== 'custom' || hasCustom())) return tenant.palette;
  return 'oxido';
}
export function getMode() { return personal.mode || tenant.mode || 'system'; }
export function isDark() { const mode = getMode(); return mode === 'system' ? Boolean(dark?.matches) : mode === 'dark'; }
export function getTheme() { return { palette: getPalette(), mode: getMode(), dark: isDark(), custom: hasCustom() }; }

const CUSTOM_VARS = ['--color-accent', '--color-on-accent', '--color-accent-text', '--color-accent-hover', '--color-focus', '--color-node', '--mark-stroke'];
function apply() {
  const palette = getPalette();
  const isDarkNow = isDark();
  root.setAttribute('data-palette', palette);
  root.setAttribute('data-theme', isDarkNow ? 'dark' : 'light');
  if (palette === 'custom' && hasCustom()) {
    const d = deriveCustom(tenant.color, tenant.accent || NODE);
    const text = isDarkNow ? d.textDark : d.textLight;
    const values = [d.accent, d.onAccent, text, d.hover, text, d.node, isDarkNow ? PAPER : text];
    CUSTOM_VARS.forEach((name, i) => root.style.setProperty(name, values[i]));
  } else CUSTOM_VARS.forEach(name => root.style.removeProperty(name));
  window.dispatchEvent(new CustomEvent('themechange'));
}

// The public branding endpoint supplies theme, mode, color and accent_color when the tenant sets them.
export function setTenantTheme({ palette = null, mode = null, color = null, accent = null } = {}) {
  tenant.palette = PALETTES.includes(palette) ? palette : null;
  tenant.mode = MODES.includes(mode) ? mode : null;
  tenant.color = hexOk(color) ? color : null;
  tenant.accent = hexOk(accent) ? accent : null;
  apply();
}
// A null value drops the personal choice and returns to the tenant's default.
export function setPalette(value) {
  personal.palette = PALETTES.includes(value) ? value : null;
  write(KEYS.palette, personal.palette);
  apply();
}
export function setMode(value) {
  personal.mode = MODES.includes(value) ? value : null;
  write(KEYS.mode, personal.mode);
  apply();
}
dark?.addEventListener('change', () => { if (getMode() === 'system') apply(); });
apply();
