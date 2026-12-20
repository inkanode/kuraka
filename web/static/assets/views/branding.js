import '../i18n/branding.js';
import { h, mount } from '../core/h.js';
import { api, errorMessage } from '../core/api.js';
import { t } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { loadBranding } from '../core/branding.js';
import { deriveCustom, contrast } from '../core/theme.js';
import { button, checkbox, switchField, field, textInput, select, tabs, spinner, errorBox, badge, toast, confirmDialog } from '../core/ui.js';

const APPS = ['default', 'kuraka', 'stalwart', 'desk'];
const THEMED = ['default', 'kuraka'];
const KINDS = { desk: ['design', 'name', 'logo', 'icon'], stalwart: ['design', 'name', 'logo', 'icon', 'banner', 'color', 'gradient'] };
const THEMED_KINDS = ['theme', 'mode', 'color', 'accent', 'name', 'logo', 'icon', 'banner', 'gradient', 'seal'];
const KEYS = {
  name: ['name'], logo: ['logo'], icon: ['icon'], banner: ['banner'], color: ['color'], gradient: ['gradient_from', 'gradient_to'],
  theme: ['theme'], mode: ['mode'], accent: ['accent_color'], seal: ['seal', 'seal_light', 'seal_dark', 'seal_url'],
  design: ['full_design'],
};
const LABELS = { name: 'branding.field.name', logo: 'branding.field.logo', icon: 'branding.field.icon', banner: 'branding.field.banner', color: 'branding.field.color',
  gradient: 'branding.field.gradient', theme: 'branding.theme', mode: 'branding.mode', accent: 'branding.field.accent_color', seal: 'branding.seal', design: 'branding.design.legend' };
const SECTIONS = ['theme', 'mode', 'seal', 'design'];
const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml';
const MAX_IMAGE = 512 * 1024;
// Starting values for colour pickers when nothing is inherited.
const FALLBACK = { color: '#a9502f', accent: '#ae864f', gradient_from: '#a9502f', gradient_to: '#5c2a18' };
const SEALS = { light: '/assets/brand/powered-by-light.svg', dark: '/assets/brand/powered-by-dark.svg' };
const HEX = /^#[0-9a-f]{6}$/i;
// Look of each built-in theme in the mini preview; the live panel gets the same values from app.css.
const PV = {
  oxido: {
    light: { bg: '#F7F4EF', text: '#1F1B18', border: '#DAD5CD', accent: '#A8441F', on: '#F7F4EF', link: '#A8441F', node: '#AE864F' },
    dark: { bg: '#1F1B18', text: '#F7F4EF', border: '#453E37', accent: '#A8441F', on: '#F7F4EF', link: '#E0845A', node: '#AE864F' },
  },
  lapis: {
    light: { bg: '#F4F7FA', text: '#173C79', border: '#D3DCE7', accent: '#173C79', on: '#F4F7FA', link: '#173C79', node: '#1E8A4C' },
    dark: { bg: '#0F2A57', text: '#F4F7FA', border: '#2F5A9C', accent: '#F4F7FA', on: '#173C79', link: '#F4F7FA', node: '#5DCF8B' },
  },
};
const PAGE = { light: '#F7F4EF', dark: '#1F1B18' };
let seq = 0;
const uid = prefix => `${prefix}-${++seq}`;
const assetURL = id => `/branding/assets/${encodeURIComponent(id)}`;
const readFile = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});
const systemDark = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

function previewColors({ theme, mode, color, accent }) {
  const dark = mode === 'dark' || (mode !== 'light' && systemDark());
  const side = dark ? 'dark' : 'light';
  if (theme === 'custom' && HEX.test(color || '')) {
    const base = PV.oxido[side];
    const d = deriveCustom(color, HEX.test(accent || '') ? accent : base.node);
    return { ...base, accent: d.accent, on: d.onAccent, link: dark ? d.textDark : d.textLight, node: d.node };
  }
  return PV[theme === 'lapis' ? 'lapis' : 'oxido'][side];
}

// An image field: drop a file or click to choose it, with a preview and a remove button.
function dropZone({ id: initial, labelledby, onChange, fail }) {
  let id = initial || null;
  let uploading = false;
  let locked = false;
  let shown = null;
  const input = h('input', { type: 'file', accept: ACCEPT, 'aria-labelledby': labelledby });
  const img = h('img', { class: 'drop-img', alt: '' });
  const zone = h('div', { class: 'drop' }, input,
    h('div', { class: 'drop-ph' }, icon('upload', { size: 24 }), h('b', {}, t('branding.drop.title')), h('span', {}, t('branding.drop.or'))), img);
  const remove = button({ label: t('branding.remove'), icon: 'x', onClick: () => { id = null; input.value = ''; fail(null); show(); onChange(); input.focus(); } });
  function show() {
    const src = locked ? shown : id;
    zone.classList.toggle('has-image', Boolean(src));
    zone.classList.toggle('is-disabled', locked);
    if (src) img.src = assetURL(src); else img.removeAttribute('src');
    remove.hidden = locked || !id;
    input.disabled = locked || uploading;
  }
  async function take(file) {
    fail(null);
    zone.classList.remove('is-error');
    if (!file) return;
    const reject = message => { input.value = ''; zone.classList.add('is-error'); fail(message); };
    if (!ACCEPT.split(',').includes(file.type)) return reject(t('branding.badType'));
    if (file.size > MAX_IMAGE) return reject(t('branding.tooLarge'));
    uploading = true; show();
    try { id = (await api('POST', '/branding/assets', { data: await readFile(file) })).id; }
    catch (err) { reject(errorMessage(err)); }
    finally { uploading = false; show(); onChange(); }
  }
  input.addEventListener('change', () => take(input.files[0]));
  for (const type of ['dragenter', 'dragover']) zone.addEventListener(type, event => { event.preventDefault(); if (!locked) zone.classList.add('is-drag'); });
  for (const type of ['dragleave', 'dragend']) zone.addEventListener(type, () => zone.classList.remove('is-drag'));
  zone.addEventListener('drop', event => { event.preventDefault(); zone.classList.remove('is-drag'); if (!locked) take(event.dataTransfer?.files?.[0]); });
  show();
  return {
    el: h('div', { class: 'drop-field' }, zone, h('div', { class: 'drop-actions' }, remove)),
    id: () => id, uploading: () => uploading,
    lock(flag, baseId) { locked = flag; shown = baseId || null; show(); },
  };
}

// A radio group drawn as cards or as a segmented control; read() gives the checked value.
function radios({ name, options, current, labelledby, onChange, className, render }) {
  const inputs = options.map(option => h('input', { type: 'radio', name, value: option.value, checked: option.value === current, onchange: onChange }));
  const group = h('div', { class: className, role: 'radiogroup', 'aria-labelledby': labelledby }, options.map((option, index) => h('label', { class: className === 'rcards' || className === 'rcards rcards-seal' ? 'rcard' : null }, inputs[index], render(option))));
  return {
    el: group, read: () => inputs.find(input => input.checked)?.value || current,
    set(value) { inputs.forEach(input => { input.checked = input.value === value; }); },
    lock(flag) { inputs.forEach(input => { input.disabled = flag; }); },
  };
}

export async function brandingView() {
  const tenants = await api('GET', '/tenants');
  let tenant = '';
  let data = null;
  let active = 'default';
  let token = 0;
  let forms = {};
  let busy = false;
  let reverting = false;
  const panelId = uid('panel');
  const notice = h('div');
  const content = h('div');
  const status = h('p', { class: 'dirty', role: 'status' });
  const saveButton = button({ label: t('branding.saveAll'), icon: 'check', variant: 'primary', onClick: () => save() });
  const discardButton = button({ label: t('branding.discard'), icon: 'rotate-ccw', onClick: () => discard() });
  const scope = select({ value: '', onchange: () => changeScope(), options: [
    { value: '', label: t('branding.global') },
    ...tenants.map(row => ({ value: String(row.id), label: t('branding.tenant', { name: row.name }) })),
  ] });
  const query = () => tenant ? `?tenant=${encodeURIComponent(tenant)}` : '';
  const anyDirty = () => Object.values(forms).some(form => form.dirty());

  function refreshDirty() {
    const dirty = anyDirty();
    status.classList.toggle('is-dirty', dirty);
    status.replaceChildren(icon(dirty ? 'pencil' : 'circle-minus', { size: 16 }), t(dirty ? 'branding.dirty' : 'branding.clean'));
    saveButton.disabled = busy || !dirty;
    discardButton.disabled = busy || !dirty;
  }

  async function load() {
    const mine = ++token;
    mount(notice); mount(content, spinner());
    forms = {};
    refreshDirty();
    try {
      const result = await api('GET', `/branding${query()}`);
      if (mine !== token) return;
      data = { scope: result?.scope || {}, global: result?.global || {} };
      render();
    } catch (err) { if (mine === token) mount(content, errorBox(err)); }
  }

  async function changeScope() {
    if (reverting) return;
    if (anyDirty() && !await confirmDialog({ title: t('branding.leave.title'), message: t('branding.leave.message'), confirmLabel: t('branding.leave.confirm'), danger: true })) {
      reverting = true;
      scope.value = tenant;
      scope.dispatchEvent(new Event('change'));
      reverting = false;
      return;
    }
    tenant = scope.value;
    load();
  }

  // ---- Preview: a miniature of the panel in the colours being edited ----
  const pvMark = () => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 96 96'); svg.setAttribute('class', 'pv-mark'); svg.setAttribute('aria-hidden', 'true');
    for (const d of ['M18 82L26.16 23.97Q26.64 20.5 30.14 20.5L35.5 20.5Q39 20.5 39 17L39 17Q39 13.5 42.5 13.5L53.5 13.5Q57 13.5 57 17L57 17Q57 20.5 60.5 20.5L65.86 20.5Q69.36 20.5 69.84 23.97L78 82', 'M32.5 82L38.27 40.95Q38.96 36 43.96 36L52.04 36Q57.04 36 57.73 40.95L63.5 82']) {
      const path = document.createElementNS(ns, 'path'); path.setAttribute('d', d); svg.append(path);
    }
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', '48'); dot.setAttribute('cy', '80.2'); dot.setAttribute('r', '4.8'); svg.append(dot);
    return svg;
  };
  const pvName = h('b', {});
  const pvLogo = h('div', { class: 'pv-logo' });
  const pvBanner = h('div', { class: 'pv-banner', hidden: true });
  const pvRoot = h('div', { class: 'pv', role: 'img' },
    pvBanner,
    h('div', { class: 'pv-k' },
      h('div', { class: 'pv-side' }, pvLogo, h('span', { class: 'pv-item is-on' }), h('span', { class: 'pv-item' }), h('span', { class: 'pv-item' })),
      h('div', { class: 'pv-main' }, h('span', { class: 'pv-h' }), h('span', { class: 'pv-l' }), h('span', { class: 'pv-l pv-l2' }),
        h('span', { class: 'pv-btn' }, t('save')), h('span', { class: 'pv-link' }, t('branding.preview.link')))));
  const pvNote = h('p', { class: 'pv-note' });
  const previewEl = h('aside', { class: 'ap-preview', 'aria-label': t('branding.preview') }, h('p', { class: 'pv-cap' }, t('branding.preview')), pvRoot, pvNote);
  function renderPreview() {
    const form = forms[active];
    if (!form) return;
    const live = form.live();
    const themed = THEMED.includes(active);
    const color = active === 'desk' ? inherited(active, 'color') : live.color;
    const theme = themed ? (live.theme || 'oxido') : (color ? 'custom' : 'oxido');
    pvRoot.dataset.app = active;
    const mode = themed ? (live.mode || 'system') : 'light';
    const colors = previewColors({ theme, mode, color, accent: live.accent_color });
    for (const [name, value] of Object.entries(colors)) pvRoot.style.setProperty(`--pv-${name}`, value);
    const name = live.name || ({ stalwart: 'Stalwart', desk: 'Libredesk' })[active] || t('brand');
    pvName.textContent = name;
    pvLogo.replaceChildren(live.logo ? h('img', { class: 'pv-img', src: assetURL(live.logo), alt: '' }) : themed ? pvMark() : icon(active === 'stalwart' ? 'mail' : 'life-buoy', { size: 16 }), pvName);
    pvBanner.hidden = !live.banner;
    pvBanner.replaceChildren(...(live.banner ? [h('img', { class: 'pv-img', src: assetURL(live.banner), alt: '' })] : []));
    const caption = themed ? t('theme.current', { palette: t(`theme.${theme}`), mode: t(`theme.${mode}`) }) : name;
    pvRoot.setAttribute('aria-label', caption);
    pvNote.textContent = caption;
  }
  const changed = () => { refreshDirty(); renderPreview(); };

  // ---- Page ----
  function render() {
    // Stalwart's brand is global only: a scoped view explains it instead of offering the form.
    forms = Object.fromEntries(APPS.filter(app => !(tenant && app === 'stalwart')).map(app => [app, appForm(app)]));
    if (!APPS.includes(active)) active = 'default';
    const tabId = app => `${panelId}-${app}`;
    const panel = h('div', { id: panelId, role: 'tabpanel', tabindex: 0, class: 'stack gap-2' });
    const show = () => {
      panel.setAttribute('aria-labelledby', tabId(active));
      mount(panel, forms[active]
        ? h('div', { class: 'ap-grid' }, forms[active].el, previewEl)
        : h('div', { class: 'callout', role: 'note' }, icon('info'), h('p', {}, t('branding.stalwartGlobal'))));
      renderPreview();
    };
    const tabBar = tabs({ items: APPS.map(app => ({ id: app, label: t(`branding.tab.${app}`) })), active, onChange: app => { active = app; show(); } });
    [...tabBar.children].forEach((el, index) => { if (APPS[index]) { el.id = tabId(APPS[index]); el.setAttribute('aria-controls', panelId); } });
    render.open = app => [...tabBar.children].find(el => el.id === tabId(app))?.click();
    show();
    mount(content, tabBar, panel);
    refreshDirty();
  }

  async function save() {
    if (busy) return;
    const targets = Object.keys(forms).filter(app => forms[app].dirty());
    if (!targets.length) return;
    for (const app of targets) {
      if (forms[app].check()) continue;
      if (app !== active) render.open(app);
      forms[app].valid();
      return;
    }
    busy = true; saveButton.setAttribute('aria-busy', 'true'); refreshDirty(); mount(notice);
    const saved = [];
    const desks = [];
    try {
      for (const app of targets) {
        const body = forms[app].value();
        const result = await api('PUT', `/branding/${app}${query()}`, body);
        data.scope[app] = body;
        forms[app].commit();
        saved.push(app);
        desks.push(...(result?.desks || []));
      }
      const failed = desks.filter(desk => desk.error);
      toast(desks.length > failed.length ? t('branding.savedDesks', { count: desks.length - failed.length }) : t('branding.saved'));
      mount(notice, failed.length ? h('div', { class: 'error error-box row gap-1', role: 'alert', tabindex: -1 }, icon('alert'),
        h('div', { class: 'stack gap-1' }, h('strong', {}, t('branding.deskErrors')),
          h('ul', {}, failed.map(desk => h('li', {}, h('span', { class: 'mono' }, desk.url), ` ${desk.error}`))))) : null);
      notice.firstElementChild?.focus();
    } catch (err) {
      mount(notice, errorBox(err)); notice.firstElementChild.focus();
      toast(errorMessage(err), 'danger');
    } finally { busy = false; saveButton.removeAttribute('aria-busy'); }
    // The brand in use follows without a reload; scoped brands do not change this session's look.
    if (saved.length && !tenant) await loadBranding();
    // Other tabs show Default as their inherited value.
    if (saved.includes('default') && !anyDirty()) render();
    refreshDirty();
  }
  function discard() {
    if (busy) return;
    mount(notice);
    render();
    toast(t('branding.discarded'));
  }

  // The design switch inherits from Global (or its original value), never from Default.
  const source = (app, kind) => t(`branding.use.${kind === 'design' ? (tenant ? 'global' : 'original') : tenant ? (app === 'default' ? 'global' : 'tenantDefault') : (app === 'default' ? 'original' : 'default')}`);
  function inherited(app, key) {
    const { scope: own, global } = data;
    if (!tenant) return app === 'default' ? undefined : own.default?.[key];
    if (app === 'default') return global.default?.[key];
    return own.default?.[key] ?? global[app]?.[key] ?? global.default?.[key];
  }

  // ---- One tab: its controls, the contrast readout and the dirty state ----
  function appForm(app) {
    const own = data.scope[app] || {};
    const themed = THEMED.includes(app);
    const kinds = themed ? THEMED_KINDS : KINDS[app];
    const c = Object.fromEntries(kinds.map(kind => [kind, control(app, kind, own, () => { sync(); changed(); })]));
    const extras = [];
    const live = () => Object.assign({}, ...Object.values(c).map(entry => entry.live()));
    const theme = () => (themed ? live().theme || 'oxido' : '');

    let contrastBox = null;
    let customOnly = null;
    let colorsSet = null;
    if (themed) {
      contrastBox = h('div', { class: 'contrast', 'aria-live': 'polite' });
      customOnly = h('div', { class: 'custom-box custom-only' }, c.accent.el, contrastBox);
      colorsSet = h('fieldset', { class: 'fs' }, h('legend', {}, t('branding.colors')), c.color.el, customOnly);
    }
    function paintContrast() {
      const values = live();
      if (!HEX.test(values.color || '')) { contrastBox.replaceChildren(); return; }
      const accent = HEX.test(values.accent_color || '') ? values.accent_color : FALLBACK.accent;
      const d = deriveCustom(values.color, accent);
      const rows = [
        ['branding.contrast.button', contrast(d.accent, d.onAccent), 4.5],
        ['branding.contrast.linkLight', contrast(d.textLight, PAGE.light), 4.5],
        ['branding.contrast.linkDark', contrast(d.textDark, PAGE.dark), 4.5],
        ['branding.contrast.accentLight', contrast(d.node, PAGE.light), 3],
        ['branding.contrast.accentDark', contrast(d.node, PAGE.dark), 3],
      ];
      contrastBox.replaceChildren(h('h3', { class: 'label' }, t('branding.contrast.title')), h('ul', {}, rows.map(([key, ratio, min]) => h('li', {},
        h('span', {}, t(key)), h('span', { class: 'mono' }, `${ratio.toFixed(1)}:1`),
        ratio >= min ? badge(t('branding.contrast.pass'), 'ok') : badge(t('branding.contrast.fail'), 'warn')))));
    }
    function sync() {
      if (!themed) return;
      const custom = theme() === 'custom';
      customOnly.hidden = !custom;
      // Kuraka's own colour matters only for the custom theme; Default also feeds Stalwart and Libredesk.
      colorsSet.hidden = app === 'kuraka' && !custom;
      if (custom) paintContrast();
    }

    const sections = [];
    if (c.design) sections.push(c.design.el);
    if (themed) sections.push(c.theme.el, c.mode.el, colorsSet);
    else if (c.color) sections.push(h('fieldset', { class: 'fs' }, h('legend', {}, t('branding.colors')), c.color.el));
    sections.push(h('fieldset', { class: 'fs' }, h('legend', {}, t('branding.identity')), c.name.el,
      h('div', { class: 'drop-pair' }, c.logo.el, c.icon.el), c.banner ? c.banner.el : null,
      c.gradient ? h('details', { class: 'advanced' }, h('summary', {}, t('branding.field.gradient')), c.gradient.el) : null));
    if (app === 'kuraka' && !tenant) {
      const area = h('textarea', { name: 'maintenance_message', maxlength: 500, value: own.maintenance_message || '', oninput: () => changed() });
      extras.push({ value: () => ({ maintenance_message: area.value }), restore: () => { area.value = ''; } });
      sections.push(h('fieldset', { class: 'fs' }, h('legend', {}, t('branding.field.maintenance_message')),
        field({ label: t('branding.field.maintenance_message'), input: area, help: t('branding.maintenanceHelp') })));
    }
    if (themed) sections.push(c.seal.el);
    const note = app === 'default' ? (tenant ? 'defaultTenant' : 'default') : app === 'kuraka' ? null : app;
    const restore = button({ label: t('branding.restore'), icon: 'rotate-ccw', onClick: () => {
      Object.values(c).forEach(entry => entry.restore());
      extras.forEach(entry => entry.restore());
      sync(); changed(); toast(t('branding.restored'), 'warn');
    } });
    const form = h('form', { class: 'ap-form', onsubmit: event => event.preventDefault() },
      note ? h('p', { class: 'muted' }, t(`branding.note.${note}`)) : null, sections, h('div', {}, restore));
    const value = () => {
      const body = Object.assign({}, ...Object.values(c).map(entry => entry.value()), ...extras.map(entry => entry.value()));
      if (themed && theme() !== 'custom') delete body.accent_color;
      return body;
    };
    sync();
    let baseline = JSON.stringify(value());
    return {
      el: form, live, value, dirty: () => JSON.stringify(value()) !== baseline, commit: () => { baseline = JSON.stringify(value()); },
      check: () => form.checkValidity() && Object.values(c).map(entry => entry.valid(false)).every(Boolean),
      valid: () => form.reportValidity() && Object.values(c).map(entry => entry.valid(true)).every(Boolean),
    };
  }

  // A field that is inherited as a whole (checkbox) or set here.
  function control(app, kind, own, changedHook) {
    const keys = KEYS[kind];
    // Booleans (full_design) travel as 'true' / 'false'; an unset value is ''.
    const mine = keys.map(key => (own[key] == null ? '' : String(own[key])));
    const base = keys.map(key => String(inherited(app, key) ?? ''));
    const section = SECTIONS.includes(kind);
    const legendId = uid('legend');
    const error = h('p', { class: 'error', id: uid('error'), hidden: true, role: 'alert' });
    const fail = message => { error.textContent = message || ''; error.hidden = !message; };
    const box = checkbox({ label: source(app, kind), checked: !mine.some(Boolean), onChange: () => { fail(null); apply(); changedHook(); } });
    const inherit = box.querySelector('input');
    const hint = h('p', { class: 'help' });
    const part = MAKE[kind === 'accent' ? 'color' : kind]({ keys, mine, base, legendId, fail, changed: changedHook, label: t(LABELS[kind]) });
    function apply() {
      part.lock(inherit.checked, base);
      hint.hidden = !inherit.checked;
      hint.textContent = !base.some(Boolean) ? t('branding.original') : part.describe ? t('branding.inherited', { value: part.describe(base) }) : '';
      hint.hidden = hint.hidden || !hint.textContent;
    }
    apply();
    const label = h('legend', { class: section ? null : 'label', id: legendId }, t(LABELS[kind]));
    const el = h('fieldset', { class: section ? 'fs' : 'brand-field stack gap-1' }, label, box, part.nodes, hint, error);
    return {
      el,
      value: () => (inherit.checked ? {} : Object.fromEntries(keys.map((key, index) => [key, part.read()[index]]).filter(([, value]) => value)
        .map(([key, value]) => [key, kind === 'design' ? value === 'true' : value]))),
      live: () => Object.fromEntries(keys.map((key, index) => [key, inherit.checked ? base[index] : part.read()[index]])),
      valid: report => {
        if (inherit.checked) return true;
        const message = part.check?.();
        if (report) fail(message ? t(message) : null);
        return !message;
      },
      restore: () => { inherit.checked = true; fail(null); apply(); },
    };
  }

  const MAKE = {
    name({ mine, base, legendId, changed: onChange }) {
      const input = textInput({ maxlength: 64, required: true, pattern: '.*\\S.*', autocomplete: 'off', 'aria-labelledby': legendId, value: mine[0] || base[0] || '', oninput: () => onChange() });
      return { nodes: [input], read: () => [input.value.trim()], lock(flag, values) { input.disabled = flag; if (flag) input.value = values[0] || ''; }, describe: values => values[0] };
    },
    color({ keys, mine, base, legendId, changed: onChange }) {
      const fallback = FALLBACK[keys[0] === 'color' ? 'color' : 'accent'];
      const input = h('input', { type: 'color', value: mine[0] || base[0] || fallback, 'aria-labelledby': legendId });
      const code = h('code', { class: 'mono' }, input.value.toUpperCase());
      input.addEventListener('input', () => { code.textContent = input.value.toUpperCase(); onChange(); });
      return { nodes: [h('div', { class: 'color-row' }, input, code)], read: () => [input.value],
        lock(flag, values) { input.disabled = flag; if (flag) { input.value = values[0] || fallback; code.textContent = input.value.toUpperCase(); } }, describe: values => values[0].toUpperCase() };
    },
    gradient({ keys, mine, base, changed: onChange }) {
      const inputs = keys.map((key, index) => h('input', { type: 'color', value: mine[index] || base[index] || FALLBACK[key], oninput: () => onChange() }));
      return { nodes: [h('div', { class: 'row gap-2' }, inputs.map((input, index) => field({ label: t(`branding.field.${keys[index]}`), input })))],
        read: () => inputs.map(input => input.value),
        lock(flag, values) { inputs.forEach((input, index) => { input.disabled = flag; if (flag) input.value = values[index] || FALLBACK[keys[index]]; }); },
        describe: values => values.join(' → ') };
    },
    theme({ mine, base, legendId, changed: onChange }) {
      const options = [
        { value: 'oxido', swatches: ['o1', 'o2', 'o3'] }, { value: 'lapis', swatches: ['l1', 'l2', 'l3'] }, { value: 'custom', swatches: ['c1', 'c2'] },
      ];
      const group = radios({ name: uid('theme'), options, current: mine[0] || base[0] || 'oxido', labelledby: legendId, className: 'rcards', onChange: () => onChange(),
        render: option => [h('span', { class: 'rc-sw', 'aria-hidden': 'true' }, option.swatches.map(name => h('span', { class: `sw sw-${name}` }))),
          h('span', { class: 'rc-t' }, t(`branding.theme.${option.value}`)), h('span', { class: 'rc-d' }, t(`branding.theme.${option.value}.d`))] });
      return { nodes: [group.el], read: () => [group.read()], lock(flag, values) { group.lock(flag); if (flag) group.set(values[0] || 'oxido'); }, describe: values => t(`branding.theme.${values[0]}`) };
    },
    mode({ mine, base, legendId, changed: onChange }) {
      const options = [{ value: 'light', icon: 'sun' }, { value: 'dark', icon: 'moon' }, { value: 'system', icon: 'monitor' }];
      const group = radios({ name: uid('mode'), options, current: mine[0] || base[0] || 'system', labelledby: legendId, className: 'seg-radio', onChange: () => onChange(),
        render: option => [icon(option.icon, { size: 16 }), h('span', {}, t(`theme.${option.value}`))] });
      return { nodes: [group.el, h('p', { class: 'help' }, t('branding.mode.help'))], read: () => [group.read()], lock(flag, values) { group.lock(flag); if (flag) group.set(values[0] || 'system'); }, describe: values => t(`theme.${values[0]}`) };
    },
    design({ mine, base, changed: onChange }) {
      const on = values => (values[0] || 'true') === 'true';
      const sw = switchField({ label: t('branding.design'), checked: on(mine[0] ? mine : base), onChange: () => onChange() });
      const input = sw.querySelector('input');
      return { nodes: [sw, h('p', { class: 'help' }, t('branding.design.help'))], read: () => [String(input.checked)],
        lock(flag, values) { input.disabled = flag; if (flag) input.checked = on(values); },
        describe: values => t(on(values) ? 'branding.design.on' : 'branding.design.off') };
    },
    image({ mine, base, legendId, fail, changed: onChange }) {
      const zone = dropZone({ id: mine[0], labelledby: legendId, onChange, fail });
      return { nodes: [zone.el], read: () => [zone.id() || ''], lock: (flag, values) => zone.lock(flag, values[0]),
        check: () => (zone.uploading() ? 'branding.uploading' : zone.id() ? null : 'branding.chooseImage') };
    },
    seal({ mine, base, legendId, fail, changed: onChange }) {
      const options = [{ value: 'inkanode', icon: 'shield' }, { value: 'custom', icon: 'image' }, { value: 'hidden', icon: 'eye-off' }];
      const group = radios({ name: uid('seal'), options, current: mine[0] || base[0] || 'inkanode', labelledby: legendId, className: 'rcards rcards-seal', onChange: () => { sync(); onChange(); },
        render: option => [h('span', { class: 'rc-ic' }, icon(option.icon)), h('span', { class: 'rc-t' }, t(`branding.seal.${option.value}`)), h('span', { class: 'rc-d' }, t(`branding.seal.${option.value}.d`))] });
      const lightId = uid('seal-light');
      const darkId = uid('seal-dark');
      const light = dropZone({ id: mine[1], labelledby: lightId, onChange: () => { sync(); onChange(); }, fail });
      const dark = dropZone({ id: mine[2], labelledby: darkId, onChange: () => { sync(); onChange(); }, fail });
      const url = h('input', { type: 'url', class: 'mono', maxlength: 2048, autocomplete: 'off', spellcheck: 'false', placeholder: 'https://', value: mine[3] || base[3] || '', oninput: () => onChange() });
      const own = h('div', { class: 'seal-own' },
        h('div', { class: 'drop-pair' }, h('div', { class: 'drop-field' }, h('span', { class: 'label', id: lightId }, t('branding.seal.light')), light.el),
          h('div', { class: 'drop-field' }, h('span', { class: 'label', id: darkId }, t('branding.seal.dark')), dark.el)),
        h('div', { class: 'seal-link' }, field({ label: t('branding.seal.url'), input: url, help: t('branding.seal.urlHelp') })));
      const lightBody = h('div', { class: 'sp-body' });
      const darkBody = h('div', { class: 'sp-body' });
      const previews = h('div', {}, h('p', { class: 'pv-cap' }, t('branding.seal.preview')), h('div', { class: 'seal-prev-row' },
        h('div', { class: 'sp sp-light' }, h('span', { class: 'sp-cap' }, t('branding.seal.previewLight')), lightBody),
        h('div', { class: 'sp sp-dark' }, h('span', { class: 'sp-cap' }, t('branding.seal.previewDark')), darkBody)));
      let locked = false;
      let shown = base;
      const read = () => {
        const mode = group.read();
        return mode === 'custom' ? [mode, light.id() || '', dark.id() || '', url.value.trim()] : [mode, '', '', ''];
      };
      function sync() {
        const [mode, lightValue, darkValue] = locked ? [shown[0] || 'inkanode', shown[1], shown[2]] : read();
        own.hidden = mode !== 'custom' || locked;
        const draw = (body, side, id) => body.replaceChildren(mode === 'hidden' ? h('span', { class: 'sp-none' }, t('branding.seal.none'))
          : h('img', { src: mode === 'custom' && id ? assetURL(id) : SEALS[side], alt: '' }));
        draw(lightBody, 'light', lightValue || darkValue);
        draw(darkBody, 'dark', darkValue || lightValue);
      }
      sync();
      return {
        nodes: [h('p', { class: 'help' }, t('branding.seal.help')), group.el, own, previews],
        read,
        lock(flag, values) {
          locked = flag; shown = values;
          group.lock(flag);
          if (flag) group.set(values[0] || 'inkanode');
          light.lock(flag, values[1]); dark.lock(flag, values[2]); url.disabled = flag;
          if (flag) url.value = values[3] || '';
          sync();
        },
        describe: values => t(`branding.seal.${values[0] || 'inkanode'}`),
        check() {
          const [mode, lightValue, , link] = read();
          if (mode !== 'custom') return null;
          if (light.uploading() || dark.uploading()) return 'branding.uploading';
          if (!lightValue) return 'branding.seal.needLight';
          if (link && !/^https:\/\/[^\s/]+\S*$/.test(link)) return 'branding.seal.badUrl';
          return null;
        },
      };
    },
  };
  for (const kind of ['logo', 'icon', 'banner']) MAKE[kind] = options => MAKE.image(options);

  await load();
  return h('div', { class: 'stack gap-2' },
    h('header', { class: 'page-header page-header-lede' }, h('div', {}, h('h1', {}, t('nav.branding')), h('p', { class: 'page-lede' }, t('branding.lede'))),
      h('div', { class: 'row gap-1' }, discardButton, saveButton)),
    h('div', { class: 'scope-row' }, field({ label: t('branding.scope'), input: scope }),
      h('p', { class: 'scope-note' }, icon('info', { size: 18 }), h('span', {}, t('branding.scopeNote'))), status),
    notice, content);
}
