/* Builds the site into dist/. Run it with: node tools/build.mjs
   - adds a content hash to every script and stylesheet address, so visitors never mix two versions
   - writes a strict security policy with only the hosts that are needed
   - fills in sw.js, which makes the site work without a connection */
import { createHash } from 'node:crypto';
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { firebase, googleSignIn } from '../public/js/config.js';

const root = fileURLToPath(new URL('..', import.meta.url)), dist = join(root, 'dist');
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 10);
const read = f => readFileSync(join(dist, f), 'utf8'), write = (f, s) => writeFileSync(join(dist, f), s);
const swap = (s, from, to) => { if (!s.includes(from)) throw new Error('Not found: ' + from); return s.replace(from, () => to); };

rmSync(dist, {recursive: true, force: true});
cpSync(join(root, 'public'), dist, {recursive: true, filter: f => !f.endsWith('.DS_Store')});

/* The modules import each other, so they share one version. */
const modules = readdirSync(join(dist, 'js')).filter(f => f.endsWith('.js') && f !== 'theme.js').sort();
const mv = hash(modules.map(f => read('js/' + f)).join('\n'));
for (const f of modules) {
  const s = read('js/' + f).replace(/(from '\.\/[\w-]+\.js)'/g, `$1?v=${mv}'`);
  if (/'\.\/[\w-]+\.js'/.test(s)) throw new Error('Import without a version in js/' + f);
  write('js/' + f, s);
}

let html = read('index.html');
const files = ['./'];
html = html.replace(/(src|href)="((?:js|css|data)\/[\w.-]+)"/g, (_, attr, f) => {
  const url = f + '?v=' + (f.startsWith('js/') && f !== 'js/theme.js' ? mv : hash(read(f)));
  files.push(url); return `${attr}="${url}"`;
});
const rest = modules.map(f => `js/${f}?v=${mv}`).filter(u => !files.includes(u));
files.push(...rest);
html = swap(html, '<script type="module"', rest.map(u => `<link rel="modulepreload" href="${u}">\n`).join('') + '<script type="module"');

const google = !!firebase && googleSignIn, list = (...x) => x.filter(Boolean).join(' ');
const policy = [
  "default-src 'self'",
  'script-src ' + list("'self'", firebase && 'https://www.gstatic.com', google && 'https://apis.google.com'),
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  'connect-src ' + list("'self'", 'https://api.languagetool.org', firebase && 'https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com'),
  'frame-src ' + (google ? `https://${firebase.authDomain}` : "'none'"),
  "object-src 'none'", "base-uri 'self'", "form-action 'self'"
].join('; ');
html = swap(html, /<meta http-equiv="Content-Security-Policy" content="[^"]*">/.exec(html)[0], `<meta http-equiv="Content-Security-Policy" content="${policy}">`);
write('index.html', html);

files.push('manifest.webmanifest', 'icons/icon.svg');
const version = hash(html + files.map(f => f.includes('?') || f === './' ? f : read(f)).join('\n') + read('sw.js'));
write('sw.js', swap(swap(read('sw.js'), "const VERSION = 'dev';", `const VERSION = '${version}';`), 'const FILES = [];', `const FILES = ${JSON.stringify(files)};`));
console.log(`Built version ${version}: ${files.length} files for offline use, accounts ${firebase ? 'on' : 'off'}${google ? ', Google sign-in on' : ''}.`);
