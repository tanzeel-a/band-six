/* Tests for the study engine and the saved progress. Run them with: node --test tools/test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const at = new URL('../public/', import.meta.url), store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)};
for (const f of readdirSync(new URL('data', at))) (0, eval)(readFileSync(new URL('data/' + f, at), 'utf8'));
const E = await import(new URL('js/engine.js', at)), K = await import(new URL('js/bank.js', at)), St = await import(new URL('js/store.js', at)), U = await import(new URL('js/util.js', at));

const DAY = 864e5, T0 = Date.UTC(2026, 0, 5, 10);
let x = 7; const rnd = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; };
const copy = o => JSON.parse(JSON.stringify(o));
/* A made-up learner sits the next test. `skill` runs from about -2 (beginner) to 2 (advanced). */
function sit(p, skill, when) {
  const t = E.newTest(p), ok = level => rnd() < 1 / (1 + Math.exp(-(skill - (level - 3) * 0.6))); t.started = when - 36e5; t.id = t.n + '-' + t.started.toString(36); p.active = t;
  for (t.i = 0; t.i < t.steps.length; t.i++) {
    const s = t.steps[t.i]; if (s.k === 'route') E.routeModule(p, t, s.s);
    const e = s.id && K.IDX[s.id]; if (!e) continue;
    if (s.k === 'ct') t.ans[s.id] = U.ctest(e.it[2]).blanks.map(b => ok(e.it[1]) ? b.miss : 'x');
    else if (s.k === 'q') t.ans[s.id + '#' + s.qi] = ok(e.it[1]) ? 0 : 1;
    else if (s.k === 'car') t.ans[s.id] = ok(e.it[1]) ? 0 : 1;
    else if (s.k === 'lr' || s.k === 'iv') t.ans[s.id + '#' + s.si] = {self: 3, mode: 'self'};
  }
  return E.finishTest(p, t, when);
}
const learner = (uid, skill, n, from = T0) => { const p = St.blank(uid, 'Test', 'guest'); for (let i = 0; i < n; i++) sit(p, skill, from + i * 3 * DAY); return p; };
const count = (r, sec) => r.steps.reduce((n, s) => { const e = s.id && K.IDX[s.id]; return n + (e && !['audio', 'spi'].includes(s.k) && K.secOfType(e.type) === sec ? s.k === 'ct' ? 10 : 1 : 0); }, 0);

const people = [-2, -1, 0, 1, 2].map((s, i) => learner('P' + i, s, 10));

test('ten tests never use the same text twice and have the full length', () => {
  for (const p of people) {
    const seen = new Set();
    for (const r of p.tests) {
      const ids = new Set(r.steps.map(s => s.id).filter(Boolean));
      ids.forEach(id => { assert(!seen.has(id), id + ' appears twice'); seen.add(id); });
      const R = count(r, 'R'), L = count(r, 'L'); assert(R >= 44 && R <= 54, 'Reading has ' + R); assert(L >= 39 && L <= 45, 'Listening has ' + L);
      assert.equal(count(r, 'W'), 12); assert.equal(count(r, 'S'), 11);
    }
  }
});
test('bands stay on the 1 to 6 scale and follow the learner', () => {
  const last = people.map(p => p.tests.slice(-5).reduce((n, r) => n + (r.bands.R + r.bands.L) / 2, 0) / 5);
  people.forEach(p => p.tests.forEach(r => Object.values(r.bands).forEach(b => assert(b >= 1 && b <= 6 && b * 2 === Math.round(b * 2)))));
  for (let i = 1; i < last.length; i++) assert(last[i] > last[i - 1], last.join(' '));
});
test('the next test gets harder for strong learners and easier for weak ones', () => {
  const lv = p => E.newTest(p).plan.lv; assert(lv(people[4]).R > lv(people[0]).R); assert(lv(people[4]).L > lv(people[0]).L);
});
test('a mistake comes back after 1, 3, 7, 16 and 35 days and starts again when missed', () => {
  const p = St.blank('M', 'Test', 'guest'), id = 'x#0'; let now = T0; E.markMistake(p, id, false, now);
  for (const gap of [1, 3, 7, 16, 35]) { assert.equal(p.miss[id].due, U.addDays(U.dayKey(now), gap)); now += gap * DAY; E.markMistake(p, id, true, now); }
  assert.equal(p.miss[id].due, null); E.markMistake(p, id, false, now); assert.equal(p.miss[id].due, U.addDays(U.dayKey(now), 1));
});
test('a backup code brings everything back', () => {
  const p = people[2], q = St.readBackup(St.backupCode(p));
  for (const k of ['uid', 'name', 'goal', 'tests', 'miss', 'words', 'act', 'mast', 'abil']) assert.deepEqual(copy(q[k]), copy(p[k]), k);
  assert.equal(St.readBackup('B6:nonsense'), null); assert.equal(St.readBackup(''), null);
});
test('two copies of one learner merge without losing anything, in either order', () => {
  const base = learner('D', 0, 2), a = copy(base), b = copy(base);
  sit(a, 0, T0 + 20 * DAY); sit(b, 0, T0 + 21 * DAY); E.markWord(b, 'academic', true); b.metaAt = T0 + 22 * DAY; b.goal = 6;
  const m = St.merge(copy(a), copy(b)), w = St.merge(copy(b), copy(a));
  for (const r of [m, w]) { assert.equal(r.tests.length, 4); assert.deepEqual(r.tests.map(t => t.n), [1, 2, 3, 4]); assert(r.words.academic); assert.equal(r.goal, 6); }
  assert.deepEqual(copy(m.mast), copy(w.mast)); assert.deepEqual(copy(St.merge(copy(m), copy(m)).tests), copy(m.tests));
});
test('starting over wins over older results from another device', () => {
  const a = learner('O', 0, 2), b = copy(a); Object.assign(a, {resetAt: T0 + 30 * DAY, tests: [], miss: {}, drills: [], words: {}, act: {}, active: null});
  const m = St.merge(copy(b), copy(a)); assert.equal(m.tests.length, 0); assert.equal(Object.keys(m.miss).length, 0);
});
test('two open tabs do not overwrite each other', () => {
  St.S.profiles = {}; St.addProfile(learner('T', 0, 1)); const other = copy(St.P()); sit(other, 0, T0 + 9 * DAY);
  store.set(St.KEY, JSON.stringify({profiles: {T: other}, cur: 'T'})); E.markWord(St.P(), 'benefit', true); St.save(true);
  const kept = JSON.parse(store.get(St.KEY)).profiles.T; assert.equal(kept.tests.length, 2); assert(kept.words.benefit);
  store.set(St.KEY, JSON.stringify({profiles: {}, cur: null})); assert(St.catchUp()); assert.equal(St.P(), null);
});
