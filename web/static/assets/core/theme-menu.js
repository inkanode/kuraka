import { h } from './h.js';
import { t } from './i18n.js';
import { icon } from './icons.js';
import { PALETTES, MODES, getTheme, hasCustom, setPalette, setMode } from './theme.js';
import { placeFloating, prefersReducedMotion } from './ui.js';

const MODE_ICONS = { light: 'sun', dark: 'moon', system: 'monitor' };

// Theme selector: palette (Óxido, Lapislázuli, the tenant's own) x mode (light, dark, system).
// The icon and label change with a short animation; the choice is kept in localStorage.
export function themeMenu({ up = true } = {}) {
  const id = `theme-menu-${Math.random().toString(36).slice(2, 8)}`;
  let glyph = icon('sun');
  let previous = '';
  const label = h('span', {});
  const btn = h('button', { class: 'btn btn-secondary theme-btn', type: 'button', popovertarget: id, 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': t('theme.label') }, glyph, label);
  const items = [];
  const group = (title, key, values, apply) => [
    h('div', { class: 'menu-label', role: 'presentation' }, title),
    ...values.map(value => {
      const item = h('button', { type: 'button', role: 'menuitemradio', 'aria-checked': 'false', 'data-key': key, 'data-value': value, onclick: () => { apply(value); menu.hidePopover(); btn.focus(); } },
        h('span', {}, t(`theme.${value}`)), icon('check', { size: 16 }));
      items.push(item);
      return item;
    }),
  ];
  const menu = h('div', { class: 'menu', id, popover: '', role: 'menu', 'aria-label': t('theme.label') },
    group(t('theme.palette'), 'palette', PALETTES, setPalette), h('hr', { class: 'menu-sep' }), group(t('theme.mode'), 'mode', MODES, setMode));
  function sync() {
    if (!btn.isConnected && previous) { window.removeEventListener('themechange', sync); return; }
    const theme = getTheme();
    for (const item of items) {
      item.setAttribute('aria-checked', String(theme[item.dataset.key] === item.dataset.value));
      if (item.dataset.value === 'custom') item.hidden = !hasCustom();
    }
    const text = t('theme.current', { palette: t(`theme.${theme.palette}`), mode: t(`theme.${theme.mode}`).toLowerCase() });
    const next = icon(MODE_ICONS[theme.mode]);
    glyph.replaceWith(next);
    glyph = next;
    label.textContent = text;
    btn.setAttribute('aria-label', `${t('theme.label')}: ${text}`);
    if (previous && previous !== text && !prefersReducedMotion()) { btn.classList.remove('is-swap'); void btn.offsetWidth; btn.classList.add('is-swap'); }
    previous = text;
  }
  menu.addEventListener('toggle', event => {
    btn.setAttribute('aria-expanded', String(event.newState === 'open'));
    if (event.newState === 'open') { placeFloating(menu, btn, up ? 'up' : 'down'); menu.querySelector('[aria-checked="true"]')?.focus(); }
  });
  menu.addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const entries = [...menu.querySelectorAll('[role="menuitemradio"]:not([hidden])')];
    const i = entries.indexOf(document.activeElement);
    event.preventDefault();
    entries[event.key === 'Home' ? 0 : event.key === 'End' ? entries.length - 1 : (i + (event.key === 'ArrowDown' ? 1 : -1) + entries.length) % entries.length].focus();
  });
  window.addEventListener('themechange', sync);
  sync();
  return h('div', { class: 'theme-slot' }, btn, menu);
}
