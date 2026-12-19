import { h } from './h.js';
import { t } from './i18n.js';
import { icon } from './icons.js';
import { norm } from './listbox.js';

// Command palette (Ctrl+K / Cmd+K): filter pages and actions, arrows to move, Enter to run, Esc to close.
// items: [{ group, label, icon, run }]
let dialog = null;
export function openPalette(items) {
  if (dialog?.open) return;
  let shown = [];
  let selected = 0;
  const input = h('input', { class: 'cmd-input', type: 'text', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'cmd-list', 'aria-autocomplete': 'list',
    'aria-label': t('palette.title'), placeholder: t('palette.placeholder'), autocomplete: 'off', spellcheck: 'false' });
  const list = h('ul', { class: 'cmd-list', id: 'cmd-list', role: 'listbox', 'aria-label': t('palette.title') });
  const empty = h('p', { class: 'cmd-empty', role: 'status', hidden: true }, t('palette.empty'));
  const el = h('dialog', { class: 'cmd', 'aria-label': t('palette.title'), onclick: event => { if (event.target === el) el.close(); } },
    h('div', { class: 'cmd-in' }, icon('search'), input, h('kbd', { class: 'kbd' }, 'Esc')), list, empty,
    h('div', { class: 'cmd-foot' },
      h('span', {}, h('kbd', { class: 'kbd' }, '↑'), h('kbd', { class: 'kbd' }, '↓'), t('palette.hint.nav')),
      h('span', {}, h('kbd', { class: 'kbd' }, '↵'), t('palette.hint.open')),
      h('span', {}, h('kbd', { class: 'kbd' }, 'Esc'), t('palette.hint.close'))));
  dialog = el;
  function mark(scroll) {
    list.querySelectorAll('.cmd-opt').forEach((li, i) => {
      li.setAttribute('aria-selected', String(i === selected));
      if (i === selected) { input.setAttribute('aria-activedescendant', li.id); if (scroll) li.scrollIntoView({ block: 'nearest' }); }
    });
    if (!shown.length) input.removeAttribute('aria-activedescendant');
  }
  function run(index) {
    const item = shown[index];
    if (!item) return;
    el.close();
    item.run();
  }
  function render() {
    const query = norm(input.value.trim());
    shown = items.filter(item => !query || norm(`${item.label} ${item.group}`).includes(query)).slice(0, 24);
    list.replaceChildren();
    let last = '';
    shown.forEach((item, i) => {
      if (item.group !== last) { list.append(h('li', { class: 'cmd-group', role: 'presentation' }, item.group)); last = item.group; }
      list.append(h('li', { class: 'cmd-opt', id: `cmd-o-${i}`, role: 'option', 'aria-selected': 'false',
        onclick: () => run(i), onpointermove: () => { if (selected !== i) { selected = i; mark(false); } } }, icon(item.icon), h('span', {}, item.label)));
    });
    empty.hidden = shown.length > 0;
    selected = 0;
    mark(true);
  }
  input.addEventListener('input', render);
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); selected = Math.min(shown.length - 1, selected + 1); mark(true); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); selected = Math.max(0, selected - 1); mark(true); }
    else if (event.key === 'Home') { event.preventDefault(); selected = 0; mark(true); }
    else if (event.key === 'End') { event.preventDefault(); selected = Math.max(0, shown.length - 1); mark(true); }
    else if (event.key === 'Enter') { event.preventDefault(); run(selected); }
  });
  const leave = () => el.close();
  window.addEventListener('hashchange', leave);
  el.addEventListener('close', () => { window.removeEventListener('hashchange', leave); el.remove(); if (dialog === el) dialog = null; });
  document.body.append(el);
  render();
  el.showModal();
  input.focus();
}

// One shortcut for the whole page; the layout supplies the items, and none means no palette (signed out).
export function registerPaletteShortcut(getItems) {
  document.addEventListener('keydown', event => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
    const items = getItems();
    if (!items) return;
    event.preventDefault();
    const open = document.querySelector('dialog[open]');
    if (open && open !== dialog) return;
    if (dialog?.open) { dialog.close(); return; }
    openPalette(items);
  });
}
