import '../i18n/home.js';
import '../i18n/monitoring.js';
import '../i18n/integrations.js';
import '../i18n/system.js';
import '../i18n/admin.js';
import '../i18n/domains.js';
import '../i18n/onboard.js';
import { auditAction } from '../i18n/audit.js';
import { h, mount } from '../core/h.js';
import { api, errorMessage } from '../core/api.js';
import { t, getLang, formatDate } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { isSuperadmin } from '../core/session.js';
import { button, badge, toast, tooltip, showTip, prefersReducedMotion } from '../core/ui.js';
import { sparkline } from './dashboard.js';

const number = value => new Intl.NumberFormat(getLang(), { maximumFractionDigits: 2 }).format(value);
const METRICS = ['stalwart_queue_messages', 'stalwart_delivery_delivered_total', 'stalwart_delivery_dsn_perm_fail_total', 'stalwart_auth_failed_total', 'stalwart_smtp_active_connections'];
const MAIL_ROWS = 5;
const RANK = { danger: 0, warn: 1, info: 2 };
// state -> [badge kind, icon]; the badge text is the one System > Updates already shows.
const UPDATE_STATES = { current: ['ok'], available: ['info', 'arrow-up-circle'], waiting: ['info', 'hourglass'], updating: ['neutral', 'loader-circle'], error: ['danger'], unknown: ['neutral', 'circle-help'] };
const UPDATE_WORST = ['error', 'available', 'updating', 'waiting', 'unknown', 'current'];

// One request per endpoint and refresh; the blocks that need the same data share it.
function source(path) {
  let pending = null;
  return { get: () => (pending ||= api('GET', path)), reset: () => { pending = null; } };
}
const plural = (key, n, vars = {}) => t(n === 1 && key ? `${key}1` : key, { n, ...vars });

// A number that counts up to its value when its block appears; with reduced motion it is just the value.
function countUp(el, to) {
  el.textContent = number(to);
  if (prefersReducedMotion() || !to) return;
  const start = performance.now();
  const tick = now => {
    const k = Math.min(1, (now - start) / 600);
    el.textContent = number(Math.round(to * (1 - (1 - k) ** 3)));
    if (k < 1 && el.isConnected) requestAnimationFrame(tick); else el.textContent = number(to);
  };
  el.textContent = number(0);
  requestAnimationFrame(tick);
}
function when(at) {
  const date = new Date(typeof at === 'number' ? at * 1000 : at);
  if (Number.isNaN(date.getTime())) return '—';
  const today = date.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat(getLang(), today ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' }).format(date);
}
const more = (href, label) => h('a', { class: 'more', href: `#${href}` }, h('span', {}, label), icon('arrow-right', { size: 16 }));

// Summary strip: an icon, one line of text and a help button with the shared tooltip.
function strip(name, text, help) {
  const helpButton = button({ icon: 'circle-help', variant: 'ghost', ariaLabel: t('home.help') });
  helpButton.classList.add('sum-help');
  helpButton.addEventListener('click', () => showTip(helpButton));
  tooltip(helpButton, help);
  return h('div', { class: 'sum-strip' }, icon(name, { size: 18 }), h('p', { class: 'sum-text' }, text), helpButton);
}

// A block loads on its own: loading, empty and error states and a retry that asks again only for its data.
function block({ id, title, link, sources = [], empty, className, load, done }) {
  const body = h('div', { class: 'hb-body' });
  const emptyText = h('p', {}, empty?.text);
  const errorText = h('p', {});
  const count = h('span', { class: 'hb-count' });
  const retry = button({ label: t('home.retry'), icon: 'refresh', onClick: () => { sources.forEach(entry => entry.reset()); refresh(); } });
  const el = h('section', { class: ['hblock', className], 'data-block': id, 'data-state': 'loading', 'aria-busy': 'true', 'aria-labelledby': `home-${id}` },
    h('div', { class: 'hb-head' }, h('h2', { id: `home-${id}` }, title), count, link ? more(link[0], link[1]) : null),
    h('div', { class: 'hb-state hb-skel', role: 'status' }, h('span', { class: 'sr-only' }, t('loading')), h('span', { class: 'skel skel-w60' }), h('span', { class: 'skel skel-w45' }), h('span', { class: 'skel skel-w20' })),
    h('div', { class: 'hb-state hb-empty' }, icon(empty?.icon || 'inbox', { size: 24 }), h('strong', {}, empty?.title), emptyText),
    h('div', { class: 'hb-state hb-error', role: 'alert' }, icon('triangle-alert', { size: 24 }), h('strong', {}, t('home.load.error')), errorText, retry),
    body);
  let run = 0;
  async function refresh() {
    const mine = ++run;
    el.dataset.state = 'loading';
    el.setAttribute('aria-busy', 'true');
    try {
      const result = (await load(body)) || {};
      if (mine !== run) return null;
      if (result.emptyText) emptyText.textContent = result.emptyText;
      count.textContent = result.count || '';
      el.dataset.state = result.empty ? 'empty' : 'ready';
      done?.(result);
      return result;
    } catch (err) {
      if (mine !== run) return null;
      errorText.textContent = errorMessage(err);
      el.dataset.state = 'error';
      done?.(null);
      return null;
    } finally { if (mine === run) el.removeAttribute('aria-busy'); }
  }
  return { el, refresh };
}

const stateBadge = status => {
  if (status === 'ready') return badge(t('integrations.ready'), 'ok');
  if (status === 'pending') return badge(t('integrations.pending'), 'neutral', 'clock');
  return badge(t('home.status.error'), 'danger');
};
// Readable text for an audit action, with the raw code in the tooltip; an unknown code shows as it is.
const auditLabel = code => {
  const action = auditAction(code);
  return action.known ? tooltip(h('strong', { tabindex: 0 }, action.text), code) : h('strong', { class: 'mono' }, action.text);
};
const listItem = (main, sub, side, mono = true) => h('li', {}, h('div', {}, h('strong', {}, main), sub ? h('span', { class: ['dim', mono && 'mono'] }, sub) : null), side);

export async function homeView() {
  const admin = isSuperadmin();
  const src = {
    domains: source('/domains'), helpdesks: source('/helpdesks'), providers: source('/dns-providers'), audit: source('/audit?limit=5'),
    metrics: source('/metrics'), alerts: source('/alerts'), updates: source('/updates'), tenants: source('/tenants'), users: source('/users'),
  };
  const sub = h('p', { class: 'home-sub muted', role: 'status', 'aria-live': 'polite' }, t('home.sub.loading'));

  const attention = block({
    id: 'attn', title: t('home.attn.title'), className: 'hblock-attn', sources: [src.domains, src.helpdesks, src.alerts, src.updates],
    empty: { icon: 'circle-check', title: t('home.attn.empty.title'), text: t('home.attn.empty.text') },
    done: result => { sub.textContent = result ? (result.items ? plural('home.sub.attn', result.items) : t('home.sub.ok')) : ''; },
    async load(body) {
      // A failed source only drops its items; its own block shows the error.
      const wait = (condition, source) => (condition ? source.get() : Promise.resolve(null));
      const [domains, desks, rules, updates] = await Promise.allSettled([wait(true, src.domains), wait(true, src.helpdesks), wait(admin, src.alerts), wait(admin, src.updates)]);
      if ([domains, desks, rules, updates].filter(entry => entry.status === 'rejected').length === (admin ? 4 : 2)) throw domains.reason;
      const items = [];
      const loaded = entry => (entry.status === 'fulfilled' ? entry.value : null);
      const noDNS = (loaded(domains) || []).filter(domain => domain.dns_provider_id == null).length;
      if (noDNS) items.push({ kind: 'warn', icon: 'triangle-alert', title: plural('home.attn.dns', noDNS), text: t('home.attn.dns.text'), href: '/domains', action: t('home.attn.dns.action') });
      const deskRows = loaded(desks) || [];
      const failed = deskRows.filter(row => row.status !== 'ready' && row.status !== 'pending').length;
      const waiting = deskRows.filter(row => row.status === 'pending').length;
      if (failed) items.push({ kind: 'danger', icon: 'circle-x', title: plural('home.attn.deskError', failed), text: t('home.attn.deskError.text'), href: '/integrations', action: t('home.attn.deskError.action') });
      if (waiting) items.push({ kind: 'info', icon: 'clock', title: plural('home.attn.deskPending', waiting), text: t('home.attn.deskPending.text'), href: '/integrations', action: t('home.attn.deskPending.action') });
      const firing = (loaded(rules) || []).filter(rule => rule.firing_since != null);
      if (firing.length) items.push({ kind: 'danger', icon: 'bell-ring', title: plural('home.attn.alert', firing.length), text: t('home.attn.alert.text', { metric: firing[0].metric, date: formatDate(firing[0].firing_since) }), href: '/dashboard', action: t('home.attn.alert.action') });
      const versions = loaded(updates);
      if (versions) {
        const rows = [['Kuraka', versions.kuraka], [t('system.updates.stalwart'), versions.stalwart], [t('system.updates.webui'), versions.webui], ...(versions.libredesk?.helpdesks || []).map(row => [row.name, row])];
        const names = state => rows.filter(([, row]) => row?.state === state).map(([name]) => name).join(', ');
        if (names('error')) items.push({ kind: 'danger', icon: 'circle-x', title: t('home.attn.updateError'), text: t('home.attn.updateError.text', { names: names('error') }), href: '/system', action: t('home.attn.updateError.action') });
        if (names('available')) items.push({ kind: 'info', icon: 'arrow-up-circle', title: t('home.attn.update'), text: t('home.attn.update.text', { names: names('available') }), href: '/system', action: t('home.attn.update.action') });
      }
      items.sort((a, b) => RANK[a.kind] - RANK[b.kind]);
      if (!items.length) return { empty: true, items: 0 };
      body.replaceChildren(h('ul', { class: 'attn' }, items.map(item => h('li', { class: `is-${item.kind}` },
        h('span', { class: 'attn-ic' }, icon(item.icon)), h('div', {}, h('strong', {}, item.title), h('span', {}, item.text)),
        h('a', { class: 'btn btn-secondary', href: `#${item.href}` }, h('span', {}, item.action))))));
      return { items: items.length, count: plural('home.attn.count', items.length) };
    },
  });

  const mail = block({
    id: 'mail', title: t('home.mail.title'), link: ['/domains', t('home.mail.link')], sources: [src.domains],
    empty: { icon: 'globe', title: t('home.mail.empty.title'), text: t('home.mail.empty.text') },
    async load(body) {
      const domains = await src.domains.get();
      if (!domains.length) return { empty: true };
      const managed = domains.filter(domain => domain.dns_provider_id != null).length;
      const unmanaged = domains.length - managed;
      const shown = [...domains].sort((a, b) => a.name.localeCompare(b.name)).slice(0, MAIL_ROWS);
      // frugal: no DNS check per domain and mailboxes only for the first rows; the list's dns_provider_id
      // and one request per shown domain replace N DNS lookups plus N mailbox lists.
      const counts = await Promise.all(shown.map(domain => api('GET', `/domains/${domain.id}/mailboxes`).then(list => list.length, () => null)));
      const top = Math.max(1, ...counts.filter(value => value != null));
      const segments = [[managed, 'ok', 'home.mail.managed'], [unmanaged, 'warn', 'home.mail.unmanaged']].filter(([n]) => n > 0);
      mount(body,
        strip('info', plural('home.mail.sum', domains.length, { domains: number(domains.length), managed: number(managed) }), t('home.mail.help')),
        h('div', { class: 'segbar', 'aria-hidden': 'true' }, segments.map(([n, kind], index) => {
          const seg = h('span', { class: `seg seg-${kind}` });
          seg.style.setProperty('--n', String(n)); seg.style.setProperty('--i', String(index));
          return seg;
        })),
        h('ul', { class: 'legend' }, segments.map(([n, kind, key]) => h('li', {}, badge(t(key, { n }), kind)))),
        h('h3', { class: 'hb-sub' }, t('home.mail.mailboxes')),
        h('ul', { class: 'bars' }, shown.map((domain, index) => {
          const fill = h('span', { class: 'hbar-fill' });
          fill.style.setProperty('--v', String(counts[index] == null ? 0 : counts[index] / top)); fill.style.setProperty('--i', String(index));
          const value = h('span', { class: 'mono' }, '—');
          if (counts[index] != null) countUp(value, counts[index]);
          return h('li', {}, h('a', { class: 'mono', href: `#/domains/${domain.id}` }, domain.name), h('span', { class: 'hbar', 'aria-hidden': 'true' }, fill), value);
        })),
        domains.length > shown.length ? h('p', { class: 'dim' }, t('home.mail.mailboxes.help', { n: shown.length })) : null);
      return {};
    },
  });

  const monitoring = admin ? block({
    id: 'mon', title: t('home.mon.title'), link: ['/dashboard', t('home.mon.link')], sources: [src.metrics, src.alerts],
    empty: { icon: 'activity', title: t('home.mon.title'), text: t('dashboard.disabled') },
    async load(body) {
      const [metrics, rules] = await Promise.all([src.metrics.get(), src.alerts.get()]);
      if (!metrics.enabled) return { empty: true };
      const firing = rules.filter(rule => rule.firing_since != null);
      const names = METRICS.filter(name => name in metrics.series);
      body.replaceChildren(
        strip('activity', plural('home.mon.sum', firing.length, { firing: firing.length, total: rules.length }), t('home.mon.help')),
        h('ul', { class: 'metrics' }, names.map(name => {
          const alarm = firing.some(rule => rule.metric === name);
          const latest = metrics.latest[name];
          return h('li', { class: alarm ? 'is-danger' : null },
            h('div', {}, h('span', {}, t(`metric.${name}`)), h('span', { class: 'dim mono' }, name)),
            sparkline(metrics.series[name], 'spark'), h('strong', {}, latest == null ? t('dashboard.noSamples') : number(latest)));
        })),
        rules.length ? h('ul', { class: 'alerts' }, rules.slice(0, 4).map(rule => h('li', {},
          rule.firing_since != null ? badge(t('alerts.firing'), 'danger', 'bell-ring') : badge(t('alerts.resolved'), 'ok', 'circle-check-big'),
          h('span', { class: 'mono' }, t('home.mon.rule', { metric: rule.metric, threshold: rule.threshold })),
          h('span', { class: 'dim' }, rule.firing_since != null ? formatDate(rule.firing_since) : '')))) : h('p', { class: 'dim' }, t('home.mon.noRules')));
      return {};
    },
  }) : null;

  const desks = block({
    id: 'desk', title: t('home.desk.title'), link: ['/integrations', t('home.desk.link')], sources: [src.helpdesks],
    empty: { icon: 'life-buoy', title: t('home.desk.empty.title'), text: t('home.desk.empty.text') },
    async load(body) {
      const rows = await src.helpdesks.get();
      if (!rows.length) return { empty: true };
      body.replaceChildren(h('ul', { class: 'plain' }, rows.slice(0, 4).map(row => listItem(row.name, row.url, stateBadge(row.status)))));
      return {};
    },
  });

  const integrations = block({
    id: 'int', title: t('home.int.title'), link: ['/integrations', t('home.desk.link')], sources: [src.providers, src.helpdesks],
    empty: { icon: 'link', title: t('home.int.empty.title'), text: t('home.int.empty.text') },
    async load(body) {
      const [providers, rows] = await Promise.all([src.providers.get(), src.helpdesks.get()]);
      if (!providers.length && !rows.length) return { empty: true };
      const by = status => rows.filter(row => (status === 'error' ? row.status !== 'ready' && row.status !== 'pending' : row.status === status)).length;
      const parts = ['ready', 'pending', 'error'].filter(status => by(status))
        .map(status => t(`home.int.count.${status}`, { n: by(status) })).join(', ');
      const worst = by('error') ? 'error' : by('pending') ? 'pending' : 'ready';
      body.replaceChildren(
        strip('info', t('home.int.sum', { dns: providers.length, desks: rows.length, errors: by('error') }), t('home.int.help')),
        h('ul', { class: 'plain' }, providers.slice(0, 3).map(row => listItem(row.name, row.kind, badge(t('home.int.saved'), 'ok'))),
          rows.length ? listItem(t('home.int.desks'), parts, stateBadge(worst), false) : null));
      return {};
    },
  });

  const tenants = admin ? block({
    id: 'tu', title: t('home.tu.title'), link: ['/tenants', t('nav.tenants')], sources: [src.tenants, src.users],
    empty: { icon: 'building', title: t('home.tu.empty.title'), text: t('home.tu.empty.text') },
    async load(body) {
      const [rows, users] = await Promise.all([src.tenants.get(), src.users.get()]);
      const enrolled = users.filter(user => user.totp_enabled).length;
      const all = enrolled === users.length;
      body.replaceChildren(
        strip('info', t('home.tu.sum', { tenantsLabel: t('nav.tenants'), tenants: rows.length, usersLabel: t('nav.users'), users: users.length }), t('home.tu.help')),
        h('ul', { class: 'plain' },
          h('li', {}, h('div', {}, h('strong', {}, t('admin.2fa')), h('span', { class: 'dim' }, t('home.tu.2fa', { n: enrolled, total: users.length }))),
            all ? badge(t('admin.enabled'), 'ok', 'shield-check') : badge(t('admin.notEnabled'), 'warn', 'shield-alert')),
          h('li', {}, h('div', {}, h('strong', {}, t('nav.branding')), h('span', { class: 'dim' }, t('home.tu.brand'))), more('/branding', t('home.more')))));
      return {};
    },
  }) : null;

  const updates = admin ? block({
    id: 'upd', title: t('home.upd.title'), link: ['/system', t('home.upd.link')], sources: [src.updates],
    empty: { icon: 'arrow-up-circle', title: t('home.upd.empty.title'), text: t('home.upd.empty.text') },
    async load(body) {
      const data = await src.updates.get();
      if (!data?.kuraka) return { empty: true };
      const rows = [['Kuraka', data.kuraka], [t('system.updates.stalwart'), data.stalwart]];
      const helpdesks = data.libredesk?.helpdesks || [];
      if (helpdesks.length) {
        const state = UPDATE_WORST.find(name => helpdesks.some(row => row.state === name)) || 'unknown';
        const desk = helpdesks.find(row => row.state === state) || helpdesks[0];
        rows.push([t('system.desk'), { state, current: desk.current, latest: data.libredesk.latest }]);
      }
      body.replaceChildren(h('ul', { class: 'plain' }, rows.filter(([, row]) => row).map(([name, row]) => {
        const [kind, iconName] = UPDATE_STATES[row.state] || UPDATE_STATES.unknown;
        const versions = row.state === 'available' && row.latest ? `${row.current} → ${row.latest}` : row.current;
        return listItem(name, versions, badge(t(`system.updates.state.${UPDATE_STATES[row.state] ? row.state : 'unknown'}`, { latest: row.latest }), kind, iconName));
      })));
      return {};
    },
  }) : null;

  const audit = block({
    id: 'audit', title: t('home.audit.title'), link: ['/audit', t('home.audit.link')], sources: [src.audit],
    empty: { icon: 'list', title: t('home.audit.empty.title'), text: t('home.audit.empty.text') },
    async load(body) {
      const rows = await src.audit.get();
      if (!rows.length) return { empty: true };
      body.replaceChildren(h('ul', { class: 'timeline' }, rows.slice(0, 5).map(row => h('li', {},
        h('span', { class: 'mono dim' }, when(row.at)),
        h('div', {}, auditLabel(row.action),
          h('span', { class: 'mono dim' }, String(row.target || '').slice(0, 64)),
          row.result && row.result !== 'ok' ? badge(t(`audit.${row.result}`), row.result === 'denied' ? 'warn' : 'danger') : null)))));
      return {};
    },
  });

  const shortcuts = [
    ...(admin ? [['/onboard', 'onboard.title', 'plus']] : []),
    ['/domains', 'nav.domains', 'globe'], ['/queue', 'nav.queue', 'inbox'], ['/integrations', 'nav.integrations', 'link'],
    ...(admin ? [['/branding', 'nav.branding', 'palette'], ['/system', 'nav.system', 'server']] : []),
    ['/audit', 'nav.audit', 'list'], ['/docs', 'nav.docs', 'book'],
  ];
  const quick = h('section', { class: 'hblock quick', 'aria-labelledby': 'home-quick' }, h('div', { class: 'hb-head' }, h('h2', { id: 'home-quick' }, t('home.quick.title'))),
    h('div', { class: 'quick-row' }, shortcuts.map(([href, label, name]) => h('a', { class: 'btn btn-secondary', href: `#${href}` }, icon(name), h('span', {}, t(label))))));

  const all = [attention, mail, monitoring, desks, integrations, tenants, updates, audit].filter(Boolean);
  const group = (className, ...items) => { const list = items.filter(Boolean); return list.length ? h('div', { class: className }, list.map(item => item.el)) : null; };
  const trio = [desks, integrations, tenants].filter(Boolean);
  const refreshButton = button({ label: t('home.refresh'), icon: 'refresh', onClick: async () => {
    if (refreshButton.disabled) return;
    refreshButton.disabled = true;
    Object.values(src).forEach(entry => entry.reset());
    await Promise.all(all.map(item => item.refresh()));
    refreshButton.disabled = false;
    toast(t('home.refreshed'));
  } });
  const root = h('div', { class: 'stack gap-2 home' },
    h('header', { class: 'page-header page-header-lede' }, h('div', {}, h('h1', {}, t('nav.home')), sub),
      h('div', { class: 'row gap-1' }, refreshButton, admin ? h('a', { class: 'btn btn-primary', href: '#/onboard' }, icon('plus'), h('span', {}, t('onboard.title'))) : null)),
    attention.el, group('home-cols', mail, monitoring), group(trio.length === 3 ? 'home-trio' : 'home-cols', ...trio), group('home-cols', updates, audit), quick);
  all.forEach(item => item.refresh());
  return root;
}
