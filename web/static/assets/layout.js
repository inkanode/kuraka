import { h } from './core/h.js';
import { t, getLang, setLang } from './core/i18n.js';
import { icon } from './core/icons.js';
import { api, errorMessage } from './core/api.js';
import { clearMe } from './core/session.js';
import { button, toast, tooltip } from './core/ui.js';
import { navigate, currentPath } from './core/router.js';
import { brandLockup, loadBranding, sealSlot } from './core/branding.js';
import { themeMenu } from './core/theme-menu.js';
import { PALETTES, MODES, setPalette, setMode, hasCustom } from './core/theme.js';
import { openPalette, registerPaletteShortcut } from './core/palette.js';

// Sidebar model. Role conditions are the ones the routes enforce; the groups only organise them.
export function navGroups(me) {
  const superadmin = me?.role === 'superadmin';
  return [
    { id: 'top', label: null, items: [['/home', 'nav.home', 'house']] },
    { id: 'mail', label: 'nav.group.mail', items: [
      ['/domains', 'nav.domains', 'globe'], ['/queue', 'nav.queue', 'inbox'],
      ...(superadmin ? [['/dashboard', 'nav.dashboard', 'activity']] : []),
    ] },
    { id: 'care', label: 'nav.group.care', items: [['/integrations', 'nav.integrations', 'link']] },
    { id: 'admin', label: 'nav.group.admin', items: [
      ...(superadmin ? [['/tenants', 'nav.tenants', 'building'], ['/users', 'nav.users', 'users'], ['/branding', 'nav.branding', 'palette'], ['/security', 'nav.security', 'shield'], ['/system', 'nav.system', 'server']] : []),
      ['/audit', 'nav.audit', 'list'],
    ] },
    { id: 'end', label: null, items: [['/docs', 'nav.docs', 'book'], ['/account', 'nav.account', 'user']] },
  ];
}
// Pages that live under another page in the sidebar.
const PARENTS = { '/onboard': '/domains', '/': '/home' };
const isActive = (path, href) => path === href || path.startsWith(`${href}/`);

function match(groups, path) {
  const target = PARENTS[path] || path;
  for (const group of groups) for (const [href, label, name] of group.items) if (isActive(target, href)) return { group, href, label, name, exact: path === href };
  return null;
}
// "Section / Page" above the title; a sub-page adds its own heading.
function breadcrumb(groups, path, content) {
  const found = match(groups, path);
  if (!found) return null;
  const trail = [];
  if (found.group.label) trail.push({ label: t(found.group.label) });
  else if (found.group.id === 'top') trail.push({ label: t('nav.panel') });
  trail.push({ label: t(found.label), href: found.exact ? null : found.href });
  const heading = !found.exact && content instanceof Node ? content.querySelector('h1')?.textContent : null;
  if (heading && found.href !== '/home') trail.push({ label: heading });
  return h('nav', { class: 'crumbs', 'aria-label': t('nav.crumbs') }, h('ol', {}, trail.map((step, index) => {
    const last = index === trail.length - 1;
    return h('li', {}, step.href ? h('a', { href: `#${step.href}` }, step.label) : h('span', { 'aria-current': last ? 'page' : null }, step.label),
      last ? null : icon('chevron-right', { size: 14 }));
  })));
}

let paletteSource = null;
let closeMenu = () => {};
const small = typeof matchMedia === 'function' ? matchMedia('(max-width: 768px)') : null;
small?.addEventListener('change', () => closeMenu());
registerPaletteShortcut(() => (document.querySelector('.app-layout') && paletteSource ? paletteSource() : null));

async function logOut(trigger) {
  trigger.disabled = true;
  try { await api('POST', '/auth/logout'); clearMe(); await loadBranding(); navigate('/login'); }
  catch (err) { if (err.status !== 401) toast(errorMessage(err), 'danger'); }
  finally { trigger.disabled = false; }
}

export function renderLayout(me, content) {
  const path = currentPath();
  const groups = navGroups(me);
  const mac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || '');
  const shortcut = mac ? '⌘ K' : 'Ctrl K';
  const openSearch = () => { if (small?.matches) setMenu(false); openPalette(paletteSource()); };
  const toggle = button({ icon: 'menu', variant: 'ghost', ariaLabel: t('nav.menu'), onClick: () => setMenu(!root.classList.contains('menu-open')) });
  toggle.classList.add('menu-toggle');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'sidebar-menu');
  function setMenu(open) {
    root.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    sidebar.inert = Boolean(small?.matches) && !open;
    if (open) sidebar.querySelector('.nav a')?.focus();
  }
  closeMenu = () => setMenu(false);
  const logout = button({ icon: 'log-out', variant: 'ghost', ariaLabel: t('nav.logout'), onClick: () => logOut(logout) });
  tooltip(logout, t('nav.logout'));
  const searchLaunch = h('button', { class: 'btn btn-secondary search-launch', type: 'button', 'aria-keyshortcuts': 'Control+K Meta+K', onclick: openSearch },
    icon('search'), h('span', {}, t('nav.search')), h('kbd', { class: 'kbd' }, shortcut));
  const searchTop = button({ icon: 'search', variant: 'ghost', ariaLabel: t('nav.search'), onClick: openSearch });
  searchTop.classList.add('search-top');
  const crumbs = breadcrumb(groups, path, content);
  const current = match(groups, path)?.href;
  const navGroup = group => {
    const labelId = group.label ? `nav-${group.id}` : null;
    const list = h('ul', { 'aria-labelledby': labelId }, group.items.map(([href, label, name]) => h('li', {},
      h('a', { href: `#${href}`, 'aria-current': current === href ? 'page' : null }, icon(name), t(label)))));
    return h('div', { class: ['nav-group', group.id === 'end' && 'nav-end', group.id === 'top' && 'nav-top'] }, group.label ? h('span', { class: 'nav-label', id: labelId }, t(group.label)) : null, list);
  };
  const sidebar = h('aside', { class: 'sidebar', id: 'sidebar-menu' },
    brandLockup({ href: '#/home' }),
    searchLaunch,
    h('nav', { class: 'nav', 'aria-label': t('nav.main') },
      h('div', { class: 'nav-scroll' }, groups.filter(group => group.id !== 'end').map(navGroup)), groups.filter(group => group.id === 'end').map(navGroup)),
    h('div', { class: 'sidebar-foot' },
      h('div', { class: 'foot-row' }, themeMenu(), h('div', { class: 'language-switch' }, ['es', 'en'].map(lang => {
        const el = button({ label: t(`lang.short.${lang}`), ariaLabel: t(`lang.${lang}`), onClick: () => setLang(lang) });
        el.setAttribute('aria-pressed', String(getLang() === lang));
        el.setAttribute('lang', lang);
        return el;
      }))),
      h('div', { class: 'user' }, icon('user'), h('div', { class: 'user-text' }, h('strong', {}, me?.name), h('span', { class: 'mono muted' }, me?.email)), logout),
      sealSlot()));
  const root = h('div', { class: 'app-layout', onkeydown: event => {
    if (event.key === 'Escape' && root.classList.contains('menu-open') && !document.querySelector('dialog[open]')) { setMenu(false); toggle.focus(); }
  } },
    h('a', { class: 'skip-link', href: '#main-content', onclick: event => { event.preventDefault(); root.querySelector('main').focus(); } }, t('nav.skip')),
    h('header', { class: 'topbar' }, brandLockup({ href: '#/home', size: 26 }), h('div', { class: 'topbar-actions' }, searchTop, toggle)),
    h('div', { class: 'scrim-nav', onclick: () => { setMenu(false); toggle.focus(); } }),
    sidebar,
    h('div', { class: 'main-shell' }, h('main', { id: 'main-content', class: 'main-content', tabindex: -1 }, crumbs, content)));
  sidebar.inert = Boolean(small?.matches);
  paletteSource = () => {
    const pages = groups.flatMap(group => group.items.map(([href, label, name]) => ({ group: t('palette.pages'), label: t(label), icon: name, run: () => navigate(href) })));
    const actions = [
      ...PALETTES.filter(value => value !== 'custom' || hasCustom()).map(value => ({ group: t('palette.actions'), label: `${t('theme.palette')}: ${t(`theme.${value}`)}`, icon: 'palette', run: () => setPalette(value) })),
      ...MODES.map(value => ({ group: t('palette.actions'), label: `${t('theme.mode')}: ${t(`theme.${value}`)}`, icon: value === 'dark' ? 'moon' : value === 'light' ? 'sun' : 'monitor', run: () => setMode(value) })),
      { group: t('palette.actions'), label: t(getLang() === 'es' ? 'lang.en' : 'lang.es'), icon: 'languages', run: () => setLang(getLang() === 'es' ? 'en' : 'es') },
      { group: t('palette.actions'), label: t('nav.logout'), icon: 'log-out', run: () => logOut(logout) },
    ];
    return [...pages, ...actions];
  };
  return root;
}
