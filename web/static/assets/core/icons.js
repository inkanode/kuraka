// Lucide icons, ISC license. Copyright (c) Lucide Contributors 2022.
// Permission to use, copy, modify, and/or distribute this software for any purpose
// with or without fee is hereby granted, provided that the above copyright notice
// and this permission notice appear in all copies.
// THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
// REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
// AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
// INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
// LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
// OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
// PERFORMANCE OF THIS SOFTWARE.
const paths = {
  book: ['M12 7v14', 'M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z'],
  mail: ['M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', 'm22 6-10 7L2 6'],
  globe: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', 'M3 12h18', 'M12 3a16 16 0 0 1 0 18 16 16 0 0 1 0-18Z'],
  users: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
  building: ['M6 22V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v19', 'M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-2', 'M10 6h4m-4 4h4m-4 4h4m-4 8v-4h4v4'],
  shield: ['M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z'],
  list: ['M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'],
  user: ['M20 21v-2a7 7 0 0 0-14 0v2', 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z'],
  'log-out': ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'm16 17 5-5-5-5M21 12H9'],
  message: ['M7.9 20A9 9 0 1 0 4 16.1L2 22Z'], code: ['m16 18 6-6-6-6', 'm8 6-6 6 6 6'],
  plus: ['M12 5v14M5 12h14'], trash: ['M3 6h18M19 6v14H5V6M9 6V3h6v3M10 10v7M14 10v7'],
  edit: ['m16 3 5 5-12 12-6 1 1-6Z', 'm14 5 5 5'],
  copy: ['M9 9h13v13H9Z', 'M5 15H2V2h13v3'], check: ['m20 6-11 11-5-5'], x: ['M18 6 6 18M6 6l12 12'],
  key: ['M16 8a5 5 0 1 1-3 9L3 21v-4l5-5a5 5 0 0 1 8-4Z', 'M16 8h.01M5 17l2 2'],
  refresh: ['M3 11a9 9 0 0 1 15.4-6.4L21 7M21 3v4h-4', 'M21 13a9 9 0 0 1-15.4 6.4L3 17M7 17H3v4'],
  menu: ['M4 6h16M4 12h16M4 18h16'],
  languages: ['m5 8 6 6m-7 0 6-6 2-5M2 5h12M7 2v3', 'm14 22 5-11 5 11m-8-4h6'],
  'chevron-right': ['m9 18 6-6-6-6'],
  alert: ['m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z', 'M12 9v4m0 4h.01'],
  inbox: ['M22 12h-6l-2 3h-4l-2-3H2', 'M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z'],
  link: ['M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71', 'M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'],
  image: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z', 'M11 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z', 'm21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21'],
  info: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M12 16v-4m0-4h.01'],
  download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5M12 15V3'],
  'house': ['M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8','M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
  'life-buoy': ['M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0','m4.93 4.93 4.24 4.24','m14.83 9.17 4.24-4.24','m14.83 14.83 4.24 4.24','m9.17 14.83-4.24 4.24','M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0'],
  'palette': ['M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z','M13 6.5a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0','M17 10.5a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0','M6 12.5a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0','M8 7.5a0.5 0.5 0 1 0 1 0a0.5 0.5 0 1 0 -1 0'],
  'server': ['M4 2h16a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2v-4a2 2 0 0 1 2 -2z','M4 14h16a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2v-4a2 2 0 0 1 2 -2z','M6 6L6.01 6','M6 18L6.01 18'],
  'circle-check': ['M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0','m9 12 2 2 4-4'],
  'circle-check-big': ['M21.801 10A10 10 0 1 1 17 3.335','m9 11 3 3L22 4'],
  'clock': ['M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0','M12 6v6l4 2'],
  'triangle-alert': ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3','M12 9v4','M12 17h.01'],
  'circle-x': ['M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0','m15 9-6 6','m9 9 6 6'],
  'circle-help': ['M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0','M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3','M12 17h.01'],
  'bell-ring': ['M10.268 21a2 2 0 0 0 3.464 0','M22 8c0-2.3-.8-4.3-2-6','M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326','M4 2C2.8 3.7 2 5.7 2 8'],
  'arrow-up-circle': ['M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0','m16 12-4-4-4 4','M12 16V8'],
  'circle-pause': ['M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0','M10 15L10 9','M14 15L14 9'],
  'hourglass': ['M5 22h14','M5 2h14','M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22','M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2'],
  'shield-check': ['M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z','m9 12 2 2 4-4'],
  'shield-alert': ['M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z','M12 8v4','M12 16h.01'],
  'loader-circle': ['M21 12a9 9 0 1 1-6.219-8.56'],
  'ban': ['M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0','m4.9 4.9 14.2 14.2'],
  'circle-minus': ['M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0','M8 12h8'],
  'sun': ['M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0','M12 2v2','M12 20v2','m4.93 4.93 1.41 1.41','m17.66 17.66 1.41 1.41','M2 12h2','M20 12h2','m6.34 17.66-1.41 1.41','m19.07 4.93-1.41 1.41'],
  'moon': ['M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z'],
  'monitor': ['M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2v-10a2 2 0 0 1 2 -2z','M8 21L16 21','M12 17L12 21'],
  'search': ['M3 11a8 8 0 1 0 16 0a8 8 0 1 0 -16 0','m21 21-4.3-4.3'],
  'chevron-down': ['m6 9 6 6 6-6'],
  'activity': ['M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2'],
  'layers': ['M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z','M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12','M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17'],
  'arrow-right': ['M5 12h14', 'm12 5 7 7-7 7'],
  'upload': ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm17 8-5-5-5 5', 'M12 3v12'],
  'eye-off': ['M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49', 'M14.084 14.158a3 3 0 0 1-4.242-4.242', 'M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143', 'm2 2 20 20'],
  'rotate-ccw': ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5'],
  'pencil': ['M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z','m15 5 4 4'],
};
const ns = 'http://www.w3.org/2000/svg';
export function icon(name, { label, size = 18 } = {}) {
  const svg = document.createElementNS(ns, 'svg');
  const attrs = { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', focusable: 'false' };
  if (label) { attrs.role = 'img'; attrs['aria-label'] = label; } else attrs['aria-hidden'] = 'true';
  for (const [key, value] of Object.entries(attrs)) svg.setAttribute(key, value);
  for (const d of paths[name] || paths.alert) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d); svg.append(path);
  }
  return svg;
}
