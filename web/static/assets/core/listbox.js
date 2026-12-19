import { h } from './h.js';
import { t } from './i18n.js';
import { icon } from './icons.js';

// Places a floating element (a popover) next to its anchor, inside the viewport.
// Positions are set as inline CSSOM values, which the CSP allows.
export function placeFloating(el, anchor, prefer = 'down', sameWidth = false) {
  const a = anchor.getBoundingClientRect();
  const margin = 8;
  if (sameWidth) el.style.setProperty('min-width', `${a.width}px`);
  const { offsetWidth: width, offsetHeight: height } = el;
  const left = Math.min(Math.max(margin, a.left), Math.max(margin, document.documentElement.clientWidth - width - margin));
  const below = a.bottom + 6;
  const above = a.top - height - 6;
  const top = prefer === 'up' ? (above >= margin ? above : below) : (below + height <= window.innerHeight - margin ? below : above);
  el.style.setProperty('left', `${left}px`);
  el.style.setProperty('top', `${Math.max(margin, top)}px`);
}
export const norm = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

let nextId = 0;
const valueDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
const indexDescriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');

// Replaces the look of a native <select> with a button and a listbox popover. The native
// element stays in the page, hidden, as the source of the value, validation and change events.
export function enhanceSelect(sel) {
  if ('listbox' in sel.dataset || !sel.isConnected || sel.multiple || sel.size > 1) return;
  sel.dataset.listbox = '';
  const n = ++nextId;
  const label = sel.id ? document.querySelector(`label[for="${CSS.escape(sel.id)}"]`) : null;
  const text = h('span', { class: 'lb-label' });
  const btn = h('button', { class: 'lb-btn', type: 'button', id: `lb-btn-${n}`, 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': `lb-list-${n}` }, text, icon('chevron-down', { size: 16 }));
  const list = h('ul', { class: 'lb-list', id: `lb-list-${n}`, popover: '', role: 'listbox', tabindex: -1 });
  if (label) { label.setAttribute('for', btn.id); label.id ||= `lb-label-${n}`; list.setAttribute('aria-labelledby', label.id); }
  else list.setAttribute('aria-label', sel.getAttribute('aria-label') || t('select.options'));
  if (sel.getAttribute('aria-label')) btn.setAttribute('aria-label', sel.getAttribute('aria-label'));
  const wrap = h('div', { class: ['select', 'is-enhanced', ...[...sel.classList]] });
  sel.replaceWith(wrap);
  sel.tabIndex = -1;
  sel.setAttribute('aria-hidden', 'true');
  wrap.append(sel, btn, list);

  let options = [];
  const enabled = () => options.filter(option => option.getAttribute('aria-disabled') !== 'true');
  function sync() {
    const current = sel.selectedIndex;
    text.textContent = sel.options[current]?.textContent || '';
    options.forEach((option, i) => option.setAttribute('aria-selected', String(i === current)));
    btn.disabled = sel.disabled;
    if (sel.getAttribute('aria-invalid')) btn.setAttribute('aria-invalid', sel.getAttribute('aria-invalid')); else btn.removeAttribute('aria-invalid');
    if (sel.getAttribute('aria-describedby')) btn.setAttribute('aria-describedby', sel.getAttribute('aria-describedby'));
    btn.setAttribute('aria-required', String(sel.required));
  }
  function build() {
    options = [...sel.options].map((option, i) => h('li', { class: 'lb-opt', id: `lb-o-${n}-${i}`, role: 'option', tabindex: -1, 'aria-disabled': option.disabled || null, 'data-index': i },
      h('span', {}, option.textContent), icon('check', { size: 16 })));
    list.replaceChildren(...options);
    sync();
  }
  function choose(option) {
    if (option.getAttribute('aria-disabled') === 'true') return;
    sel.selectedIndex = options.indexOf(option);
    list.hidePopover();
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    btn.focus();
  }
  list.addEventListener('toggle', event => {
    btn.setAttribute('aria-expanded', String(event.newState === 'open'));
    if (event.newState === 'open') { placeFloating(list, btn, 'down', true); (options[sel.selectedIndex] || enabled()[0])?.focus(); }
  });
  btn.addEventListener('click', () => { if (!btn.disabled) list.togglePopover(); });
  btn.addEventListener('keydown', event => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); if (!btn.disabled) list.showPopover(); } });
  list.addEventListener('click', event => { const option = event.target.closest('.lb-opt'); if (option) choose(option); });
  list.addEventListener('keydown', event => {
    const items = enabled();
    const i = items.indexOf(document.activeElement);
    if (!items.length) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (event.key === 'Home') { event.preventDefault(); items[0].focus(); }
    else if (event.key === 'End') { event.preventDefault(); items.at(-1).focus(); }
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (i >= 0) choose(items[i]); }
    else if (event.key === 'Tab') list.hidePopover();
    else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      const key = norm(event.key);
      items.slice(i + 1).concat(items.slice(0, i + 1)).find(option => norm(option.textContent).startsWith(key))?.focus();
    }
  });
  // Scripts set value and selectedIndex directly; keep the visible label in step.
  Object.defineProperty(sel, 'value', { configurable: true, get() { return valueDescriptor.get.call(sel); }, set(value) { valueDescriptor.set.call(sel, value); sync(); } });
  Object.defineProperty(sel, 'selectedIndex', { configurable: true, get() { return indexDescriptor.get.call(sel); }, set(value) { indexDescriptor.set.call(sel, value); sync(); } });
  sel.addEventListener('change', sync);
  new MutationObserver(records => records.some(record => record.type === 'childList' || record.target !== sel) ? build() : sync())
    .observe(sel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'required', 'aria-invalid', 'aria-describedby'] });
  build();
}

function scan(node) {
  if (node.nodeType !== 1) return;
  if (node.matches('select')) enhanceSelect(node);
  for (const sel of node.querySelectorAll('select')) enhanceSelect(sel);
}
// Every <select> that reaches the page becomes a listbox, whichever view built it.
export function watchSelects() {
  new MutationObserver(records => { for (const record of records) record.addedNodes.forEach(scan); })
    .observe(document.documentElement, { childList: true, subtree: true });
  scan(document.documentElement);
}
