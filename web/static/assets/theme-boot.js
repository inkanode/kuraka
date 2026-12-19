// Runs in <head> before the first paint so the saved palette and mode show without a flash.
// core/theme.js takes over once the app loads and adds the tenant's defaults.
(function () {
  var root = document.documentElement;
  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  var palette = read('kuraka.palette') === 'lapis' ? 'lapis' : 'oxido';
  var mode = read('kuraka.mode');
  var dark = mode === 'dark' || (mode !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.setAttribute('data-palette', palette);
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
})();
