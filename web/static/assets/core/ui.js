import { h } from './h.js';
import { t, LANGS, getLang, setLang, langName } from './i18n.js';
import { icon as svgIcon } from './icons.js';
import { errorMessage } from './api.js';
import { placeFloating, norm, watchSelects } from './listbox.js';

export { placeFloating };
let nextId = 0;
const uid = () => `kuraka-${++nextId}`;
const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const prefersReducedMotion = () => Boolean(reduced?.matches);
// Every <select> in the panel becomes the listbox; the native element keeps the value.
if (document.body) watchSelects(); else document.addEventListener('DOMContentLoaded', watchSelects, { once: true });

export function button({ label, icon, variant = 'secondary', onClick, type = 'button', disabled = false, ariaLabel }) {
  return h('button', { class: ['btn', `btn-${variant}`, icon && !label && 'btn-icon'], type, disabled, onclick: onClick, 'aria-label': ariaLabel },
    icon ? (typeof icon === 'string' ? svgIcon(icon) : icon) : null, label ? h('span', {}, label) : null);
}
export function field({ label, input, help, error, id }) {
  input.id = id || input.id || uid();
  const describedBy = (input.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
  const helpId = `${input.id}-help`;
  const errorId = `${input.id}-error`;
  if (help) describedBy.push(helpId);
  if (error) { describedBy.push(errorId); input.setAttribute('aria-invalid', 'true'); }
  if (describedBy.length) input.setAttribute('aria-describedby', [...new Set(describedBy)].join(' '));
  return h('div', { class: 'field' }, h('label', { class: 'label', for: input.id }, label), input,
    help ? h('p', { class: 'help', id: helpId }, help) : null,
    error ? h('p', { class: 'error', id: errorId }, error) : null);
}
export function textInput(attrs = {}) { return h('input', { type: 'text', ...attrs }); }
export function select({ options, value, ...attrs }) {
  const el = h('select', attrs, options.map(option => h('option', { value: option.value }, option.label)));
  if (value != null) el.value = value;
  return el;
}
// The language menu: every language under its own name.
export function languageSelect() {
  const el = select({ class: 'language-select', 'aria-label': t('lang.label'), value: getLang(), onchange: () => setLang(el.value),
    options: LANGS.map(locale => ({ value: locale, label: langName(locale) })) });
  for (const option of el.options) option.lang = option.value;
  return el;
}
export function checkbox({ label, checked = false, onChange }) {
  const id = uid();
  return h('label', { class: 'checkbox check', for: id },
    h('input', { id, type: 'checkbox', checked, onchange: onChange }), h('span', {}, label));
}
// A checkbox drawn as an on/off switch; the input is still a checkbox for assistive tech.
export function switchField({ label, checked = false, onChange }) {
  const id = uid();
  return h('label', { class: 'switch', for: id },
    h('input', { id, type: 'checkbox', role: 'switch', checked, onchange: onChange }), h('span', {}, label));
}
export function card(...children) { return h('section', { class: 'card' }, children); }
export function pageHeader(title, ...actions) {
  return h('header', { class: 'page-header' }, h('h1', {}, title), actions.some(Boolean) ? h('div', { class: 'row gap-1' }, actions) : null);
}

// Search field above a table: hides the rows that do not contain the text (accents and case ignored).
export function tableFilter(wrap) {
  const input = h('input', { type: 'search', placeholder: t('filter.placeholder'), 'aria-label': t('filter.label'), autocomplete: 'off', spellcheck: 'false' });
  const count = h('p', { class: 'filter-count muted', role: 'status', 'aria-live': 'polite' });
  function apply() {
    const body = wrap.querySelector('tbody');
    const query = norm(input.value.trim());
    const rows = [...body.querySelectorAll('tr:not(.row-empty)')];
    let shown = 0;
    for (const row of rows) { const match = !query || norm(row.textContent).includes(query); row.hidden = !match; if (match) shown++; }
    body.querySelector('.row-empty')?.remove();
    if (!shown) body.append(h('tr', { class: 'row-empty' }, h('td', { colspan: 99 }, t('filter.empty', { query: input.value.trim() }))));
    count.textContent = t('filter.count', { shown, total: rows.length });
  }
  input.addEventListener('input', apply);
  count.textContent = t('filter.count', { shown: wrap.querySelectorAll('tbody tr').length, total: wrap.querySelectorAll('tbody tr').length });
  return h('div', { class: 'filter-bar' }, h('div', { class: 'search' }, svgIcon('search', { size: 16 }), input), count);
}
// A cell with only buttons or links is the row's actions; on narrow screens it goes under the row's values.
const onlyActions = td => {
  if (!td.querySelector('.btn')) return false;
  const copy = td.cloneNode(true);
  copy.querySelectorAll('.btn').forEach(el => el.remove());
  return !copy.textContent.trim();
};
function bodyCell(column, row) {
  const value = column.render(row);
  const td = h('td', { class: column.className, 'data-label': column.label }, typeof value === 'string' || typeof value === 'number' ? h('span', { class: 'cell' }, String(value)) : value);
  if (onlyActions(td)) { td.removeAttribute('data-label'); td.classList.add('cell-actions'); }
  return td;
}
// Below 768px (see app.css) each row becomes a stacked card: the first column is the title, the others
// show their column label, and long values are cut with an ellipsis and a tooltip instead of broken.
const CLIPPABLE = 'td > .cell, td > a, td .chip > span';
function clippedTip(event) {
  const el = event.target.closest?.(CLIPPABLE);
  if (!el) return null;
  if (el.scrollWidth > el.clientWidth + 1) el.setAttribute('data-tip', el.textContent.trim()); else el.removeAttribute('data-tip');
  return el;
}
export function table({ columns, rows, empty, filter = false }) {
  const wrap = h('div', { class: 'table-wrap', tabindex: 0, role: 'region', 'aria-label': columns.map(column => column.label).join(', ') },
    h('table', { class: 'table' },
      h('thead', {}, h('tr', {}, columns.map(column => h('th', { scope: 'col', class: column.className }, column.label)))),
      h('tbody', {}, rows.length
        ? rows.map(row => h('tr', {}, columns.map(column => bodyCell(column, row))))
        : h('tr', {}, h('td', { colspan: Math.max(columns.length, 1) }, empty || emptyState({ title: t('empty.title'), text: t('empty.text') }))))));
  wrap.addEventListener('pointerover', clippedTip);
  wrap.addEventListener('focusin', clippedTip);
  wrap.addEventListener('click', event => { const el = clippedTip(event); if (el?.hasAttribute('data-tip') && !el.matches('a')) showTip(el); });
  return filter && rows.length ? h('div', { class: 'table-block' }, tableFilter(wrap), wrap) : wrap;
}

// ---- Shared tooltip: one manual popover, described by aria-describedby while it shows ----
let tipEl;
let tipFor = null;
function tipNode() {
  if (!tipEl?.isConnected) { tipEl = h('div', { class: 'tooltip', id: 'kuraka-tip', role: 'tooltip', popover: 'manual' }); document.body.append(tipEl); }
  return tipEl;
}
export function tooltip(el, text) { el.setAttribute('data-tip', text); return el; }
export function showTip(el) {
  const text = el.getAttribute('data-tip');
  if (!text) return;
  const tip = tipNode();
  if (tipFor !== el) tipFor?.removeAttribute('aria-describedby');
  tipFor = el;
  tip.textContent = text;
  el.setAttribute('aria-describedby', tip.id);
  if (!tip.matches(':popover-open')) tip.showPopover();
  const a = el.getBoundingClientRect();
  const margin = 8;
  const left = Math.min(Math.max(margin, a.left + a.width / 2 - tip.offsetWidth / 2), document.documentElement.clientWidth - tip.offsetWidth - margin);
  const top = a.top - tip.offsetHeight - 8 < margin ? a.bottom + 8 : a.top - tip.offsetHeight - 8;
  tip.style.setProperty('left', `${left}px`);
  tip.style.setProperty('top', `${top}px`);
}
export function hideTip() {
  tipFor?.removeAttribute('aria-describedby');
  tipFor = null;
  if (tipEl?.matches(':popover-open')) tipEl.hidePopover();
}
const tipTarget = event => event.target.closest?.('[data-tip]');
document.addEventListener('pointerover', event => { const el = tipTarget(event); if (el && event.pointerType !== 'touch') showTip(el); });
document.addEventListener('pointerout', event => {
  const el = tipTarget(event);
  if (event.pointerType !== 'touch' && el && el === tipFor && !el.contains(event.relatedTarget)) hideTip();
});
document.addEventListener('pointerdown', event => {
  if (tipFor && tipTarget(event) !== tipFor) hideTip();
});
document.addEventListener('focusin', event => { const el = tipTarget(event); if (el && event.target.matches(':focus-visible')) showTip(el); });
document.addEventListener('focusout', event => { if (tipTarget(event) === tipFor) hideTip(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape') hideTip(); });
window.addEventListener('scroll', hideTip, true);
window.addEventListener('resize', hideTip);

// Info icon whose text shows on hover, focus or tap; Esc hides it.
export function infoTip(text) {
  const btn = h('button', { type: 'button', class: 'tip-btn', 'aria-label': t('tip.info'),
    onclick: () => showTip(btn) }, svgIcon('info', { size: 16 }));
  tooltip(btn, text);
  return h('span', { class: 'tip' }, btn);
}

// Status badges always carry an icon and text, never a colour dot alone.
export const STATE_ICONS = { ok: 'circle-check', warn: 'triangle-alert', danger: 'circle-x', info: 'info' };
export function badge(text, kind = 'neutral', iconName) {
  const name = iconName || STATE_ICONS[kind];
  return h('span', { class: ['badge', kind] }, name ? svgIcon(name, { size: 14 }) : null, h('span', {}, text));
}
export function chip(text, { onRemove } = {}) {
  return h('span', { class: 'chip' }, h('span', {}, text), onRemove ? button({ icon: 'x', variant: 'ghost', ariaLabel: t('remove', { name: text }), onClick: onRemove }) : null);
}
export function copyButton(text) {
  const label = h('span', { 'aria-live': 'polite', 'aria-atomic': 'true' }, t('copy'));
  const el = button({ icon: 'copy', ariaLabel: t('copy'), onClick: async () => {
    if (el.disabled) return;
    el.disabled = true;
    try {
      await navigator.clipboard.writeText(String(text));
      label.textContent = t('copied');
      el.setAttribute('aria-label', t('copied'));
      setTimeout(() => { label.textContent = t('copy'); el.setAttribute('aria-label', t('copy')); el.disabled = false; }, 1500);
    } catch { el.disabled = false; toast(t('error.clipboard'), 'danger'); }
  } });
  el.classList.remove('btn-icon');
  el.append(label);
  return el;
}
export function spinner() {
  return h('div', { class: 'loading', role: 'status' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), h('span', { class: 'sr-only' }, t('loading')));
}
export function errorBox(err) {
  return h('div', { class: 'error error-box row gap-1', role: 'alert', tabindex: -1 }, svgIcon('triangle-alert'), h('span', {}, errorMessage(err)));
}
export function emptyState({ icon = 'inbox', title, text, action } = {}) {
  return h('section', { class: 'empty' }, svgIcon(icon, { size: 32 }), h('h2', {}, title || t('empty.title')),
    text ? h('p', { class: 'muted' }, text) : null, action);
}
export function tabs({ items, active, onChange }) {
  const indicator = h('span', { class: 'tabs-ind', 'aria-hidden': 'true' });
  const buttons = items.map(item => h('button', {
    class: 'tab', type: 'button', role: 'tab', 'aria-selected': item.id === active,
    tabindex: item.id === active ? 0 : -1,
    onclick: () => activate(item.id),
    onkeydown: event => {
      const index = items.findIndex(entry => entry.id === item.id);
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % items.length;
      if (event.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = items.length - 1;
      if (next !== undefined) { event.preventDefault(); buttons[next].focus(); activate(items[next].id); }
    },
  }, item.label));
  // The underline slides to the selected tab; it is measured once the tabs have a size.
  function place() {
    const current = buttons.find(el => el.getAttribute('aria-selected') === 'true') || buttons[0];
    if (!current || !current.offsetWidth) return;
    indicator.style.setProperty('--x', `${current.offsetLeft}px`);
    indicator.style.setProperty('--w', String(current.offsetWidth));
  }
  function activate(id) {
    buttons.forEach((el, index) => { el.setAttribute('aria-selected', String(items[index].id === id)); el.tabIndex = items[index].id === id ? 0 : -1; });
    place();
    onChange?.(id);
  }
  if (buttons.length && !items.some(item => item.id === active)) buttons[0].tabIndex = 0;
  const el = h('div', { class: 'tabs', role: 'tablist', 'aria-label': t('tabs.label') }, buttons, indicator);
  if (typeof ResizeObserver === 'function') new ResizeObserver(place).observe(el);
  return el;
}

const dialogs = [];
export function modal({ title, body, actions = [], onClose }) {
  const titleId = uid();
  // A form's trailing submit button joins the footer, after Cancel, as in the dialogs that pass it there.
  const submit = body instanceof HTMLFormElement && body.lastElementChild?.type === 'submit' ? body.lastElementChild : null;
  if (submit) { body.id ||= uid(); submit.setAttribute('form', body.id); actions = [...actions, submit]; }
  const el = h('dialog', { class: 'modal', 'aria-labelledby': titleId, onclick: event => {
    // A click on ::backdrop targets the dialog itself, outside its box.
    const r = el.getBoundingClientRect();
    if (event.target === el && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) close();
  } },
    h('header', { class: 'row gap-2' }, h('h2', { id: titleId, class: 'grow' }, title), button({ icon: 'x', variant: 'ghost', ariaLabel: t('close'), onClick: () => close() })),
    h('div', { class: 'modal-body stack gap-2' }, body), h('footer', { class: 'row gap-1 modal-actions' }, actions));
  const self = { close, el };
  let closed = false;
  // The dialog's close event is async, so the stack unwinds here, not in it.
  function close() {
    if (closed) return;
    while (dialogs.at(-1) !== self) dialogs.at(-1).close();
    closed = true;
    dialogs.pop();
    window.removeEventListener('hashchange', close);
    window.removeEventListener('langchange', close);
    if (el.open) el.close();
    el.remove();
    onClose?.();
  }
  // Escape closes the dialog natively; the browser restores focus to the opener.
  el.addEventListener('close', close);
  window.addEventListener('hashchange', close);
  window.addEventListener('langchange', close);
  document.body.append(el);
  dialogs.push(self);
  el.showModal();
  return self;
}
export function confirmDialog({ title, message, confirmLabel, danger = false }) {
  return new Promise(resolve => {
    let confirmed = false;
    const dialog = modal({ title, body: h('p', {}, message), onClose: () => resolve(confirmed), actions: [
      button({ label: t('cancel'), onClick: () => dialog.close() }),
      button({ label: confirmLabel || t('confirm'), variant: danger ? 'danger' : 'primary', onClick: () => { confirmed = true; dialog.close(); } }),
    ] });
  });
}
export function secretOnce({ title, label, secret }) {
  const dialog = modal({ title, body: [
    h('p', { class: 'secret-warning row gap-1' }, svgIcon('triangle-alert'), t('secret.once')),
    field({ label, input: textInput({ value: secret, readonly: true, class: 'mono', autocomplete: 'off', spellcheck: 'false' }) }), copyButton(secret),
  ], actions: [button({ label: t('close'), onClick: () => dialog.close() })] });
  return dialog;
}

// ---- Toasts: leave on their own (4.5 s, errors 8 s), pause on hover or focus, at most three ----
const TOAST_MAX = 3;
const TOAST_MS = { ok: 4500, warn: 6000, danger: 8000 };
const TOAST_ICONS = { ok: 'circle-check', warn: 'triangle-alert', danger: 'circle-x' };
let toastStack;
function dismissToast(el) {
  if (el.dataset.gone) return;
  el.dataset.gone = '1';
  clearTimeout(el.toastTimer);
  const finish = () => { el.remove(); if (toastStack && !toastStack.childElementCount) toastStack.remove(); };
  if (prefersReducedMotion()) { finish(); return; }
  el.setAttribute('data-leaving', '');
  el.addEventListener('animationend', finish, { once: true });
  setTimeout(finish, 400);
}
export function toast(message, kind = 'ok') {
  if (!toastStack?.isConnected) { toastStack = h('div', { class: 'toast-stack' }); document.body.append(toastStack); }
  const live = [...toastStack.children].filter(child => !child.dataset.gone);
  while (live.length >= TOAST_MAX) { const old = live.shift(); old.dataset.gone = '1'; clearTimeout(old.toastTimer); old.remove(); }
  const state = kind in TOAST_MS ? kind : 'ok';
  const el = h('div', { class: ['toast', state], role: state === 'danger' ? 'alert' : 'status', 'aria-live': state === 'danger' ? 'assertive' : 'polite' },
    svgIcon(TOAST_ICONS[state]), h('span', {}, message),
    button({ icon: 'x', variant: 'ghost', ariaLabel: t('toast.close'), onClick: () => dismissToast(el) }));
  let left = TOAST_MS[state];
  let since = 0;
  const arm = () => { since = Date.now(); clearTimeout(el.toastTimer); el.toastTimer = setTimeout(() => dismissToast(el), left); };
  const hold = () => { if (el.dataset.gone || !el.toastTimer) return; clearTimeout(el.toastTimer); el.toastTimer = 0; left = Math.max(1000, left - (Date.now() - since)); };
  const release = () => { if (el.dataset.gone || el.toastTimer || el.matches(':hover') || el.contains(document.activeElement)) return; arm(); };
  el.addEventListener('pointerenter', hold);
  el.addEventListener('pointerleave', release);
  el.addEventListener('focusin', hold);
  el.addEventListener('focusout', () => setTimeout(release, 0));
  el.addEventListener('keydown', event => { if (event.key === 'Escape') dismissToast(el); });
  toastStack.append(el);
  arm();
  return el;
}
export function formError(form, err) {
  form.querySelector('[data-form-error]')?.remove();
  if (!err) return;
  const box = errorBox(err);
  box.setAttribute('data-form-error', '');
  form.prepend(box); box.focus();
  return box;
}
export function submitForm(form, fn, { lock = [], validate, onError } = {}) {
  let busy = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || validate?.() === false) return;
    // Read at submit time: a button tied by form= joins form.elements only once both are in the document.
    const locked = [[...form.elements].find(el => el.type === 'submit'), ...lock].filter(Boolean);
    busy = true; locked.forEach(el => { el.disabled = true; }); form.setAttribute('aria-busy', 'true'); formError(form, null);
    try { await fn(); }
    catch (err) { if (onError) onError(err); else formError(form, err); }
    finally { busy = false; locked.forEach(el => { el.disabled = false; }); form.removeAttribute('aria-busy'); }
  });
}
