# Web UI (Phase 2)

The panel is plain HTML, CSS and JavaScript modules embedded in the Go binary (`web/static`). There is no build step and no framework, so the code a self-hoster runs is the code they can read.

## Rules

- **No external requests.** No CDNs, no external fonts, no analytics. Fonts are self-hosted. The CSP is `default-src 'self'`, with no inline scripts, styles, `style=` or `on*=` attributes; scripts set styles only through classes or `element.style.setProperty` with values computed at runtime.
- **No `innerHTML` with data.** Every DOM node is built with the `h()` helper (`textContent`, attributes set one by one). Values from the API are never parsed as HTML.
- **Multilingual.** Every visible string goes through `t('key')`. Spanish and English live in `assets/i18n/*.js`; Portuguese, French, German and Italian live in `assets/i18n/locales/<lang>/<bundle>.js` (`export default { key: text }`), load only when chosen and fall back to English per key. The language comes from `localStorage`, then the browser, then Spanish, and is chosen from a menu that names each language in itself.
- **Works without JS errors on 375px to 1440px.** At 768px and below, the sidebar becomes a side menu opened from a top bar (menu button, search button), with a scrim; it is `inert` while closed.
- **Accessible.** Visible focus ring, labels on every input, `aria-label` on icon buttons, 4.5:1 contrast, keyboard-operable dialogs (focus trap, Esc closes), `prefers-reduced-motion` respected.

## Design tokens

Style: Kuraka proposal C, "Sereno + Consola": warm paper, hairline tables instead of boxed cards, one accent colour, a calm sidebar. The tokens are `final/tokens.css` of the brand kit, in four themes, with state colours, shape, spacing and motion. Spacing is a 4px grid.

**Themes.** `core/theme.js` sets `data-palette` (`oxido`, `lapis`, `custom`) and `data-theme` (`light`, `dark`) on `<html>`; `theme-boot.js` (a plain script in `<head>`) applies the saved choice before the first paint.

| Theme | Selector | Page | Surface | Text | Accent |
|---|---|---|---|---|---|
| Óxido, light (default) | `:root` | `#F7F4EF` | `#FCFAF7` | `#1F1B18` | `#A8441F` |
| Óxido, dark | `[data-theme="dark"]` | `#1F1B18` | `#2A2521` | `#F7F4EF` | `#A8441F` (as text `#E0845A`) |
| Lapislázuli, light | `[data-palette="lapis"]` | `#F4F7FA` | `#FAFCFD` | `#173C79` | `#173C79` |
| Lapislázuli, dark | `[data-palette="lapis"][data-theme="dark"]` | `#0F2A57` | `#173C79` | `#F4F7FA` | `#F4F7FA` |

| Token | Use |
|---|---|
| `--color-bg`, `--color-surface`, `--color-surface2` | page, dialogs/menus/tooltips, hover and inset areas |
| `--color-border`, `--color-border-strong` | hairlines; table header rule, control borders |
| `--color-text`, `--color-muted` | body, secondary text (4.5:1 or better in every theme) |
| `--color-accent`, `--color-on-accent`, `--color-accent-text`, `--color-accent-hover` | primary buttons; text on them; links and active nav; hover |
| `--color-ok`, `--color-warn`, `--color-danger`, `--color-info` | states (AA on bg and surface in the four themes) |
| `--color-focus` | focus ring (2px, 2px offset) |
| `--color-node`, `--mark-stroke` | the brand sign: the gold or green node and the line |
| `--shadow-sm`, `--shadow-md`, `--shadow-float` | elevation (menus, dialogs, toasts) |
| `--radius-ctl` 8px, `--radius-nav` 10px, `--radius-panel` 12px, `--radius-pill` | shape |
| `--space-1` to `--space-8` (4, 8, 12, 16, 24, 32, 48, 72px) | spacing |
| `--duration-fast/base/slow/theme` (120, 200, 360, 380ms), `--ease-out`, `--ease-in-out` | motion; all `0ms` under `prefers-reduced-motion` |

The colour tokens are registered with `@property`, so changing the theme fades them in `--duration-theme` instead of jumping. Derived tints (`--accent-soft`, `--hover-soft`, `--ok-soft`, `--danger-soft`...) are `color-mix()` of the tokens above. No component hard-codes a colour.

**Tenant brand and personal choice.** The public branding endpoint may return `theme` (`oxido`, `lapis`, `custom`), `mode` (`light`, `dark`, `system`), `color` and `accent_color`. `core/branding.js` passes them to `setTenantTheme()`: they are the default for everybody. With `theme=custom`, `core/theme.js` derives the accent, the text on it, the hover, and a link colour that reaches 4.5:1 on each background, and sets them as CSS variables. A brand with only `color` (older backend) counts as custom. The selector at the bottom of the sidebar (palette Óxido / Lapislázuli / the tenant's own, mode Light / Dark / System) saves the person's choice in `localStorage` (`kuraka.palette`, `kuraka.mode`) and overrides the default for them only. The icon and label of the selector animate on change.

**Type.** Outfit (variable, 400 to 700) for text and headings, DM Mono (400, 500) for DNS values, IDs and email addresses, both self-hosted in `assets/vendor/fonts` (latin subsets, OFL 1.1, licences beside the files); other scripts fall back to the system stack. 16px base, 1.6 line height, tabular numbers in tables. Icons: inline SVG (Lucide paths in `core/icons.js`, ISC license), `aria-hidden` when next to text.

**States are an icon plus text, never a dot of colour.** `badge(text, kind, iconName)` draws a pill with a Lucide icon (`ok` circle-check, `warn` triangle-alert, `danger` circle-x, `info` info; neutral labels have none unless the view passes one, such as clock for pending, circle-help for unverified, shield-check or shield-alert for two-step) in the state colour and the text in `--color-text`. Toasts, error boxes and empty states follow the same rule.

## Components (`core/ui.js` and friends)

- **Buttons** `button({ label, icon, variant })`: primary, secondary, ghost, danger; an icon without a label is a 40px square and needs `ariaLabel`.
- **Inputs** are plain elements styled by the base rules; a `<select>` is replaced on the fly by a listbox popover (`core/listbox.js`: arrows, Home, End, type to jump, Esc) while the native element stays as the value, so views keep reading `.value` and `change`. `checkbox()` and `switchField()` for toggles.
- **Tables** `table({ columns, rows, filter })`: hairlines, sticky header; `filter: true` adds a search field above the table (accents and case ignored, live count, "no results" row). `tableFilter(wrap)` is the same bar for custom tables. Used in domains, tenants, users and audit.
- **Tabs** with a sliding underline; **dialogs** are `<dialog>` with an animated `::backdrop`, focus trap and Esc; **menus** and the theme selector are popovers.
- **Tooltip**: one shared manual popover, `tooltip(el, text)` or `infoTip(text)`, shown on hover, keyboard focus or tap, `aria-describedby` while visible, Esc hides it. Never `title=`. It uses the surface, border and text of the active theme.
- **Toasts** `toast(message, 'ok' | 'warn' | 'danger')`: leave after 4.5s (errors 8s), pause on hover or focus, close button, Esc, at most three.
- **Empty, loading, error** states: `emptyState()`, `spinner()`, `errorBox()`; always with an icon and a way forward.
- **Motion**: view entry, dialogs, toasts and theme change; with `prefers-reduced-motion` the CSS drops every transition and animation, and JS skips the ones it starts (theme selector swap, toast exit).

## Screens

| Route | Who | Content |
|---|---|---|
| `#/setup` | first run | token, name, email, password |
| `#/login` | anyone | email + password, then 6-digit code step when required |
| `#/domains` | all | table: domain, alias domains, tenant (superadmin), mailbox count link |
| `#/domains/:id` | all | tabs **Mailboxes** (table + create/edit dialog; live chats below with embed code, edit, delete; **WhatsApp** below with its numbers and status (connect by QR code; disconnect, reconnect, delete; official Meta API under an **Advanced** disclosure, with webhook, edit, delete)); **Instagram and Facebook** below WhatsApp with the linked accounts, their inbox and status, **Unlink**, and a dialog to use a Rizamo account or connect a new one; without Rizamo set up, a note for tenant admins and a link to Integrations for superadmins); **Comments, reviews and Bluesky** below that, by account: status, reconnect, Telegram and Instagram notes, its inboxes per kind with **Delete**, an **Add** button per possible kind (or why not), and **Connect an account** with a billing note when the tenant may connect accounts), **Alias domains** (chips + add/remove), **DNS** (records per zone with copy buttons, DKIM selectors) |
| `#/integrations` | superadmin, tenant admin | Cloudflare DNS providers and Libredesk helpdesks; superadmin also **Rizamo** (write-only API key, configured and webhook status, remove, and the tenants whose admins may connect new accounts) |
| `#/tenants` | superadmin | table + create/rename/delete; per tenant: add domain (create or import) |
| `#/users` | superadmin | table + create/edit (role, tenant, disable, reset password) |
| `#/audit` | all | table: time, user, action, target, result badge, IP; "load more" |
| `#/account` | all | change password; enable/disable two-step verification with QR code |
| `#/docs` | all | documentation in the panel language, table of contents, section links via `?s=<id>` |

Layout:

- **Sidebar** (light, grouped): the brand sign and the brand name (from the tenant's branding; the default sign is `assets/brand/mark.svg`, drawn inline so it follows the theme), a **Search** button that opens the command palette, and the navigation under section headings: **Mail** (Domains, Mail queue, Monitoring), **Support** (Integrations), **Administration** (Tenants, Users, Appearance at `#/branding`, Security, System, Audit); then Documentation and My account. The role conditions are the routes': Monitoring, Tenants, Users, Appearance, Security and System are superadmin only. At the bottom: the theme selector, the language menu, the user with a log-out icon button, and the footer seal.
- **Command palette** (`Ctrl+K` or `Cmd+K`, also the Search button): every page the role may open, plus theme, language and log-out actions; type to filter (accents ignored), arrows, Home and End to move, Enter to run, Esc to close; combobox with `aria-activedescendant`.
- **Content**: a breadcrumb "Section / Page" (a sub-page adds its own title) above the page title, the primary action on the right of the title. The title takes focus after navigation.
- **Footer seal**: an `<img>` of `assets/brand/powered-by-light.svg` or `powered-by-dark.svg` (copies of the InkaNode brand files, unchanged) chosen by the active theme, 146px wide (never under 138px). The branding endpoint can set `seal`: `hidden` shows nothing; `custom` uses `seal_light` and `seal_dark` (same-origin images) and, if given, `seal_url` as an `https` link with `rel="noopener noreferrer"`. The sign-in page shows the same seal under the form.
- **Favicon**: `assets/favicon.svg` (`favicon-lapis.svg` under the Lapislázuli palette), unless the tenant sets its own icon.
- **Sign-in and setup**: no card; the brand sign and name, title, form, then the seal; language and theme selectors at the top right. The two-step code step keeps the same layout.

Generated passwords (new mailbox, new user, reset) appear once in a dialog with a copy button and a warning that they will not be shown again.
