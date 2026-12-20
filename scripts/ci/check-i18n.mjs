// Checks that every extra language has every English key, no others, and the same {placeholders}.
import { readFileSync } from 'node:fs';

const root = new URL('../../web/static/assets/', import.meta.url);
const i18n = readFileSync(new URL('core/i18n.js', root), 'utf8');
const list = name => JSON.parse(i18n.match(new RegExp(`export const ${name} = (\\[[^\\]]*\\])`))[1].replaceAll("'", '"'));
const extra = list('LANGS').filter(lang => lang !== 'es' && lang !== 'en');
const holes = text => [...text.matchAll(/\{([^{}]+)\}/g)].map(m => m[1]).sort().join(',');

let failed = 0;
const fail = message => { console.error(message); failed = 1; };
for (const bundle of list('BUNDLES')) {
  // Run the bundle with a stub registerMessages; its other imports are only used at call time.
  const source = readFileSync(new URL(`i18n/${bundle}.js`, root), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '');
  let en;
  new Function('registerMessages', source)(messages => { en = { ...en, ...messages.en }; });
  for (const lang of extra) {
    const file = new URL(`i18n/locales/${lang}/${bundle}.js`, root);
    let messages;
    try { messages = (await import(file.href)).default; } catch (err) { fail(`${lang}/${bundle}: ${err.message}`); continue; }
    for (const key of Object.keys(en)) {
      if (typeof messages[key] !== 'string') fail(`${lang}/${bundle}: missing ${key}`);
      else if (holes(messages[key]) !== holes(en[key])) fail(`${lang}/${bundle}: placeholders differ in ${key}`);
    }
    for (const key of Object.keys(messages)) if (!(key in en)) fail(`${lang}/${bundle}: unknown ${key}`);
  }
}
process.exit(failed);
