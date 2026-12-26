// Checks every question file. Run: node tools/check.mjs
// Exits with an error if any item is broken, so a bad edit cannot be deployed.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ctest } from '../public/js/util.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data');
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['reading-1', 'reading-2', 'listening-1', 'listening-2', 'writing-speaking-1', 'practice', 'words'])
  vm.runInContext(readFileSync(join(root, f + '.js'), 'utf8'), ctx, { filename: f + '.js' });
const { BANK, PRACT, WORDS } = ctx;

const err = [];
const bad = (id, m) => err.push(`${id}: ${m}`);
const ids = new Set();
const idOK = id => { if (ids.has(id)) bad(id, 'used twice'); ids.add(id); };
const words = s => (s.match(/[A-Za-z0-9'’-]+/g) || []).length;
const lvl = (id, d) => { if (!(d >= 1 && d <= 5)) bad(id, 'level must be 1-5'); };
const str = (id, s, what) => { if (typeof s !== 'string' || !s.trim()) bad(id, 'missing ' + what); };

function qs(id, list, skills, text) {
  if (!Array.isArray(list) || !list.length) return bad(id, 'no questions');
  list.forEach((q, i) => {
    const at = `${id} q${i + 1}`;
    if (!skills.includes(q[0])) bad(at, `skill ${q[0]}`);
    str(at, q[1], 'stem'); str(at, q[3], 'explanation');
    opts(at, q[2]);
    if (q[4] && !text.includes(q[4])) bad(at, `highlight "${q[4]}" is not in the text`);
    if (q[0] === 'v' && !q[4]) bad(at, 'vocabulary question without a highlight');
  });
}
function opts(at, o) {
  if (!Array.isArray(o) || o.length !== 4) return bad(at, 'needs 4 options');
  if (new Set(o.map(x => x.trim().toLowerCase())).size !== 4) bad(at, 'options repeat');
  o.forEach(x => str(at, x, 'option'));
}
function turns(id, t) {
  if (!Array.isArray(t) || !t.length) return bad(id, 'no script');
  t.forEach(x => { if (!/^[WM]$/.test(x[0])) bad(id, 'speaker must be W or M'); str(id, x[1], 'line'); });
}
function bs(x) {
  const [id, d, g, prompt, s] = x;
  idOK(id); lvl(id, d); str(id, prompt, 'prompt');
  if (!/^[WM]$/.test(g)) bad(id, 'speaker');
  const parts = s.split('/').map(p => p.replace(/^\^/, ''));
  if (parts.length < 4) bad(id, 'too few chunks');
  if (!/[.?!]$/.test(s)) bad(id, 'no end punctuation');
}

const R = ['m', 'd', 'i', 'v', 'p'], L = ['m', 'd', 'i', 'f'];
for (const [name, B] of [['tests', BANK], ['practice', PRACT]]) {
  for (const x of B.ct) { idOK(x[0]); lvl(x[0], x[1]); const n = ctest(x[2]).blanks.length; if (n !== 10) bad(x[0], `${n} blanks instead of 10`); }
  for (const x of B.dl) { idOK(x[0]); lvl(x[0], x[1]); str(x[0], x[2], 'kind'); str(x[0], x[3], 'heading'); qs(x[0], x[5], R, x[4] + ' ' + x[3]); }
  for (const x of B.ap) { idOK(x[0]); lvl(x[0], x[1]); str(x[0], x[2], 'title'); qs(x[0], x[4], R, x[3]); if (words(x[3]) < 110) bad(x[0], `only ${words(x[3])} words`); }
  for (const x of B.car) { idOK(x[0]); lvl(x[0], x[1]); if (!/^[WM]$/.test(x[2])) bad(x[0], 'speaker'); str(x[0], x[3], 'line'); opts(x[0], x[4]); str(x[0], x[5], 'explanation'); }
  for (const k of ['cv', 'an', 'tk']) for (const x of B[k]) { idOK(x[0]); lvl(x[0], x[1]); if (!/^Listen to /.test(x[2])) bad(x[0], 'intro'); turns(x[0], x[3]); qs(x[0], x[4], L, ''); }
  B.bs.forEach(bs);
  for (const x of B.em) { idOK(x[0]); lvl(x[0], x[1]); if (x[4].length !== 3 || x[5].length !== 3) bad(x[0], 'needs 3 points and 3 keyword lists'); str(x[0], x[6], 'model'); }
  for (const x of B.ad) { idOK(x[0]); lvl(x[0], x[1]); if (x[4].length !== 2) bad(x[0], 'needs 2 classmates'); if (!x[5].length) bad(x[0], 'keywords'); str(x[0], x[6], 'model'); }
  for (const x of B.lr) { idOK(x[0]); lvl(x[0], x[1]); if (x[4].length !== 7) bad(x[0], `${x[4].length} sentences instead of 7`); }
  for (const x of B.iv) { idOK(x[0]); lvl(x[0], x[1]); if (x[4].length !== 4) bad(x[0], `${x[4].length} questions instead of 4`); }
  console.log(name.padEnd(9), Object.keys(B).map(k => `${k} ${B[k].length}`).join(', '));
}
const seen = new Set();
for (const w of WORDS) {
  if (seen.has(w[0])) bad(w[0], 'word twice'); seen.add(w[0]);
  lvl(w[0], w[2]); str(w[0], w[3], 'meaning');
  const m = /\*([^*]+)\*/.exec(w[4] || '');
  if (!m) bad(w[0], 'example has no *word*');
  else if (m[1].toLowerCase() !== w[0].toLowerCase()) bad(w[0], `example marks "${m[1]}"`);
}
console.log('words    ', WORDS.length);

// Ten full tests must be possible without repeating an item.
const need = { ct: 2, dl: 4, ap: 4, car: 16, cv: 2, an: 2, tk: 4, bs: 10, em: 1, ad: 1, lr: 1, iv: 1 };
for (const k in need) if (BANK[k].length < need[k] * 10) bad(k, `${BANK[k].length} items, ten tests need ${need[k] * 10}`);

if (err.length) { console.error('\n' + err.length + ' problem(s):\n' + err.join('\n')); process.exit(1); }
console.log('All question files are fine.');
