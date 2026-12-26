/* The study engine: builds tests from earlier results, scores answers, and schedules reviews. No page access here. */
import { clamp, half, avg, curve, rng, ctest, okBlank, bsOk, normW, align, dayKey, addDays, daysBetween } from './util.js';
import { BANK, PRACT, WORDS, IDX, QI, qsOf, secOfType, SK, SKORDER, bOf } from './bank.js';

export const TESTS = 10;
export const mast = (p, k) => (p.mast[k] ? p.mast[k].m : 0.65);

/* ---------- planning the next test ---------- */
export function plan(p) {
  const n = p.tests.length + 1, first = n === 1, a = p.abil;
  const lv = first ? {R: 3, L: 3, W: 3, S: 3} : {
    R: clamp(3 + a.R / 1.2, 2, 4), L: clamp(3 + a.L / 1.2, 2, 4),
    W: clamp(1 + (2.5 + a.W) * 0.8, 1, 5), S: clamp(1 + (2.5 + a.S) * 0.8, 1, 5)};
  return {n, lv, focus: first ? [] : weakest(p, 3)};
}
/* Skills with results so far, weakest first, leaving out those already above 80%. */
export function weakest(p, n) {
  return SKORDER.filter(k => p.mast[k] && p.mast[k].n > 0 && p.mast[k].m < 0.8).sort((x, y) => p.mast[x].m - p.mast[y].m).slice(0, n);
}
const weightFn = (p, focus, sec) => sk => { const k = sec + '.' + sk; return clamp((0.85 - mast(p, k)) / 0.45, 0, 1) + (focus.includes(k) ? 0.4 : 0); };

function pick(p, t, type, count, target, wfn, salt) {
  const pool = BANK[type] || [], used = new Set(t.used);
  const r = rng(t.seed + ':' + type + ':' + (salt || '') + ':' + target.toFixed(2));
  let cand = pool.filter(it => !used.has(it[0]) && !p.seen[it[0]]);
  if (cand.length < count) {
    const old = pool.filter(it => !used.has(it[0]) && p.seen[it[0]]).sort((x, y) => p.seen[x[0]] - p.seen[y[0]]);
    cand = cand.concat(old.slice(0, count - cand.length));
  }
  const qi = QI[type];
  const cost = it => Math.abs(it[1] - target) - (qi !== undefined && wfn ? 0.35 * avg(it[qi].map(q => wfn(q[0]))) : 0) + r() * 0.3;
  const out = cand.map(it => [cost(it), it]).sort((x, y) => x[0] - y[0]).slice(0, count).map(x => x[1]);
  out.forEach(it => t.used.push(it[0]));
  return out;
}
const easyFirst = a => a.sort((x, y) => x[1] - y[1]);
function rModule(p, t, m, tg) {
  const g = 'R' + m, w = weightFn(p, t.plan.focus, 'R'), out = [];
  pick(p, t, 'ct', 1, tg).forEach(it => out.push({k: 'ct', id: it[0], g}));
  easyFirst(pick(p, t, 'dl', 2, tg, w)).forEach(it => it[5].forEach((q, qi) => out.push({k: 'q', id: it[0], qi, g})));
  easyFirst(pick(p, t, 'ap', 2, tg, w)).forEach(it => it[4].forEach((q, qi) => out.push({k: 'q', id: it[0], qi, g})));
  return out;
}
function lModule(p, t, m, tg) {
  const g = 'L' + m, w = weightFn(p, t.plan.focus, 'L'), out = [];
  easyFirst(pick(p, t, 'car', 8, tg)).forEach(it => out.push({k: 'car', id: it[0], g}));
  const rec = it => { out.push({k: 'audio', id: it[0], g}); it[4].forEach((q, qi) => out.push({k: 'q', id: it[0], qi, g})); };
  pick(p, t, 'cv', 1, tg, w).forEach(rec);
  pick(p, t, 'an', 1, tg, w).forEach(rec);
  easyFirst(pick(p, t, 'tk', 2, tg, w)).forEach(rec);
  return out;
}
export function newTest(p) {
  const pl = plan(p), now = Date.now();
  const t = {n: pl.n, id: pl.n + '-' + now.toString(36), seed: p.uid + '#' + pl.n, plan: pl, started: now, at: now, steps: [], i: 0, used: [], ans: {}, time: {}, route: {}, played: {}, flag: {}};
  const S = t.steps;
  S.push({k: 'intro', s: 'R'}, ...rModule(p, t, 1, pl.lv.R), {k: 'route', s: 'R'}, {k: 'end', s: 'R'});
  S.push({k: 'intro', s: 'L'}, ...lModule(p, t, 1, pl.lv.L), {k: 'route', s: 'L'}, {k: 'end', s: 'L'});
  S.push({k: 'intro', s: 'W'});
  easyFirst([-1, -0.5, -0.5, 0, 0, 0, 0.5, 0.5, 1, 1].map((o, i) => pick(p, t, 'bs', 1, clamp(pl.lv.W + o, 1, 5), null, 'b' + i)[0]).filter(Boolean))
    .forEach(it => S.push({k: 'bs', id: it[0], g: 'W1'}));
  pick(p, t, 'em', 1, pl.lv.W).forEach(it => S.push({k: 'em', id: it[0], g: 'W2'}));
  pick(p, t, 'ad', 1, pl.lv.W).forEach(it => S.push({k: 'ad', id: it[0], g: 'W3'}));
  S.push({k: 'end', s: 'W'}, {k: 'intro', s: 'S'});
  pick(p, t, 'lr', 1, pl.lv.S).forEach(it => { S.push({k: 'spi', id: it[0]}); it[4].forEach((x, si) => S.push({k: 'lr', id: it[0], si})); });
  pick(p, t, 'iv', 1, pl.lv.S).forEach(it => { S.push({k: 'spi', id: it[0]}); it[4].forEach((x, si) => S.push({k: 'iv', id: it[0], si})); });
  S.push({k: 'finish'});
  return t;
}
/* Part 2 of Reading and Listening is chosen from the answers in part 1. */
export function routeModule(p, t, s) {
  if (t.route[s]) return;
  const g = s + '1';
  let got = 0, tot = 0;
  t.steps.filter(st => st.g === g).forEach(st => {
    if (st.k === 'ct') { const a = t.ans[st.id] || []; ctest(IDX[st.id].it[2]).blanks.forEach((b, j) => { tot += 0.5; got += okBlank(a[j], b) ? 0.5 : 0; }); }
    else if (st.k === 'q') { tot++; if (t.ans[st.id + '#' + st.qi] === 0) got++; }
    else if (st.k === 'car') { tot++; if (t.ans[st.id] === 0) got++; }
  });
  const share = tot ? got / tot : 0, up = share >= 0.6;
  const target = clamp(t.plan.lv[s] + (up ? 1.3 : -1.3), 1, 5);
  t.route[s] = {path: up ? 'upper' : 'lower', share, target};
  const mod = s === 'R' ? rModule(p, t, 2, target) : lModule(p, t, 2, target);
  t.steps.splice(t.steps.findIndex(st => st.k === 'route' && st.s === s) + 1, 0, ...mod);
}

/* ---------- ability: Rasch model, expected value with a normal prior ---------- */
export function eap(items, mu = 0, sd = 1.5) {
  if (!items.length) return mu;
  const th = [], ll = [];
  for (let x = -4; x <= 4.0001; x += 0.05) {
    let l = -((x - mu) ** 2) / (2 * sd * sd);
    for (const it of items) { const pr = 1 / (1 + Math.exp(-(x - it.b))); l += it.w * Math.log(it.x ? pr : 1 - pr); }
    th.push(x); ll.push(l);
  }
  const mx = Math.max(...ll); let num = 0, den = 0;
  ll.forEach((l, i) => { const e = Math.exp(l - mx); num += th[i] * e; den += e; });
  return num / den;
}

/* ---------- writing estimates ---------- */
const CONN = ['however', 'therefore', 'moreover', 'furthermore', 'in addition', 'for example', 'for instance', 'because', 'although', 'while', 'as a result', 'on the other hand', 'first', 'second', 'finally', 'consequently', 'such as', 'since', 'instead', 'also', 'overall', 'in conclusion', 'unless', 'whereas', 'that said', 'in fact', 'so that', 'even though', 'besides', 'otherwise', 'similarly', 'in contrast', 'actually', 'so'];
const MISSP = {recieve: 'receive', beleive: 'believe', belive: 'believe', definately: 'definitely', seperate: 'separate', untill: 'until', wich: 'which', becuase: 'because', becasue: 'because', alot: 'a lot', thier: 'their', tommorow: 'tomorrow', tomorow: 'tomorrow', accomodate: 'accommodate', occured: 'occurred', wierd: 'weird', goverment: 'government', enviroment: 'environment', adress: 'address', embarass: 'embarrass', recomend: 'recommend', sucess: 'success', begining: 'beginning', freind: 'friend', writting: 'writing', studing: 'studying', comming: 'coming', diffrent: 'different', realy: 'really', finaly: 'finally', basicly: 'basically', arguement: 'argument', knowlege: 'knowledge', truely: 'truly', occassion: 'occasion', neccessary: 'necessary', necesary: 'necessary', responsability: 'responsibility', oppinion: 'opinion', opinon: 'opinion', advertisment: 'advertisement', publically: 'publicly', experiance: 'experience', independant: 'independent', grammer: 'grammar', wether: 'whether', libary: 'library', probaly: 'probably', beautifull: 'beautiful', succesful: 'successful', sincerly: 'sincerely', apreciate: 'appreciate', appriciate: 'appreciate', calender: 'calendar', foward: 'forward', persue: 'pursue', reccomend: 'recommend'};
export const countWords = t => (String(t || '').match(/[A-Za-z][A-Za-z']*/g) || []).length;
export function textStats(t, opt = {}) {
  t = String(t || '').replace(/[’‘]/g, "'");
  const lower = (t.match(/[A-Za-z][A-Za-z']*/g) || []).map(w => w.toLowerCase()), n = lower.length;
  const head = lower.slice(0, 150), uniq = head.length ? new Set(head).size / head.length : 0;
  const sents = t.split(/[.!?]+(?=\s|$)/).map(s => s.trim()).filter(s => /[A-Za-z]/.test(s));
  const sl = sents.map(countWords), al = avg(sl), sd = Math.sqrt(avg(sl.map(x => (x - al) ** 2)));
  const paras = t.split(/\n\s*\n/).filter(x => x.trim()).length, low = ' ' + t.toLowerCase() + ' ';
  const conn = CONN.filter(c => new RegExp('[^a-z]' + c.replace(/ /g, '\\s+') + '[^a-z]').test(low));
  const issues = [];
  const caps = sents.filter(s => /^[a-z]/.test(s)).length; if (caps) issues.push(caps + ' sentence' + (caps > 1 ? 's start' : ' starts') + ' with a lowercase letter');
  const li = (t.match(/(^|[^A-Za-z'])i(?=[^A-Za-z']|$)/g) || []).length; if (li) issues.push('"i" should be "I" (' + li + 'x)');
  const rep = (t.match(/\b([A-Za-z]+)\s+\1\b/gi) || []).filter(x => !/^(had\s+had|that\s+that)$/i.test(x)); if (rep.length) issues.push('repeated word: ' + rep.slice(0, 3).join(', '));
  const sp = [...new Set(lower.filter(w => Object.hasOwn(MISSP, w)))]; if (sp.length) issues.push('spelling: ' + sp.slice(0, 5).map(w => w + ' → ' + MISSP[w]).join(', '));
  const nosp = (t.match(/[,;](?=[A-Za-z])/g) || []).length; if (nosp) issues.push('missing space after a comma (' + nosp + 'x)');
  const long = sl.filter(x => x > 40).length; if (long) issues.push(long + ' very long sentence' + (long > 1 ? 's' : '') + ' (over 40 words); check for run-ons');
  const noEnd = n && !opt.letter && !/[.!?]["')]?\s*$/.test(t.trim()); if (noEnd) issues.push('the response does not end with punctuation');
  return {n, uniq, sents: sl.length, al, sd, paras, conn, issues, errs: caps + li + rep.length + sp.length + nosp + long + (noEnd ? 1 : 0)};
}
const linkNote = (c, min, ex) => [c.length >= min, c.length >= min ? 'Linking words: ' + c.slice(0, 6).join(', ') : c.length ? `Few linking words (${c.join(', ')}). Try: ${ex}` : `No linking words. Try: ${ex}`];
export function scoreEmail(text, it) {
  text = String(text || '');
  const S = textStats(text, {letter: true}), low = text.toLowerCase().replace(/[’‘]/g, "'");
  const hitsPer = it[5].map(list => list.filter(k => low.includes(k)).length), pts = hitsPer.map(h => h > 0);
  const cov = avg(hitsPer.map(h => h >= 2 ? 1 : h === 1 ? 0.6 : 0));
  const greet = /^\s*(dear|hi|hello|hey|good (morning|afternoon|evening)|to whom)/i.test(text);
  const close = /(sincerely|regards|best|thank you|thanks|cheers|yours|warm wishes|take care|all the best)[^\n]{0,30}(\n[^\n]{0,40}){0,2}\s*$/i.test(text.trim());
  const polite = /(please|could you|would you|would it be possible|i would appreciate|i'd appreciate|thank you|thanks|grateful)/i.test(text);
  const len = curve(S.n, [[0, 0], [20, 0.1], [50, 0.5], [80, 0.85], [110, 1]]);
  const org = (greet ? 0.4 : 0) + (close ? 0.4 : 0) + (S.paras >= 2 ? 0.2 : 0);
  const lang = 0.4 * curve(S.uniq, [[0.35, 0], [0.5, 0.5], [0.65, 1]]) + 0.3 * curve(S.conn.length, [[0, 0], [2, 0.6], [4, 1]]) + 0.3 * (S.al >= 8 && S.al <= 26 ? 1 : 0.4);
  const mech = 1 - Math.min(1, S.errs / Math.max(2, S.n / 30));
  let raw = 5 * (0.38 * cov + 0.2 * len + 0.14 * org + 0.16 * lang + 0.06 * (polite ? 1 : 0) + 0.06 * mech);
  if (S.n < 25) raw = Math.min(raw, 1); else if (S.n < 50) raw = Math.min(raw, 2.5);
  if (cov === 0) raw = Math.min(raw, 1.5); else if (pts.filter(Boolean).length <= 1) raw = Math.min(raw, 2);
  return {score: half(clamp(raw, 0, 5)), n: S.n, checks: [
    [S.n >= 80, `Length: ${S.n} words (aim for about 80–150 in 7 minutes)`],
    ...it[4].map((pt, i) => [pts[i], (pts[i] ? 'Covered: ' : 'Not clearly covered: ') + pt]),
    [greet, greet ? 'Opens with a greeting' : 'No greeting (start with “Dear …” or “Hi …”)'],
    [close, close ? 'Ends with a closing and your name' : 'No clear closing (for example “Best regards,” and your name)'],
    [polite, polite ? 'Polite request language' : 'Add polite language such as “Could you…” or “I would appreciate…”'],
    linkNote(S.conn, 2, 'because, however, for example'),
    [!S.issues.length, S.issues.length ? 'Check: ' + S.issues.join('; ') : 'No common mechanical errors found']]};
}
export function scoreDisc(text, it) {
  text = String(text || '');
  const S = textStats(text), low = text.toLowerCase().replace(/[’‘]/g, "'");
  const stance = /(i (strongly |firmly |partly )?(believe|think|agree|disagree|feel|would argue|support|prefer|am convinced)|in my (opinion|view)|from my (perspective|point of view)|it seems to me|my view|i side with)/i.test(text);
  const hits = it[5].filter(k => low.includes(k)).length;
  const rel = curve(hits, [[0, 0], [1, 0.3], [2, 0.6], [4, 1]]);
  const sup = curve((low.match(/\b(because|for example|for instance|such as|since|this means|as a result|in my experience|when i|studies|research|for this reason|therefore)\b/g) || []).length, [[0, 0], [1, 0.5], [3, 1]]);
  const engage = it[4].some(x => low.includes(x[0].toLowerCase())) || /(agree with|disagree with|classmate|both of|my peers|point about|argument that)/i.test(text);
  const len = curve(S.n, [[0, 0], [30, 0.15], [70, 0.55], [100, 0.85], [130, 1]]);
  const lang = 0.35 * curve(S.uniq, [[0.35, 0], [0.5, 0.5], [0.65, 1]]) + 0.35 * curve(S.conn.length, [[0, 0], [3, 0.6], [5, 1]]) + 0.3 * curve(S.sd, [[0, 0.3], [4, 0.7], [7, 1]]);
  const mech = 1 - Math.min(1, S.errs / Math.max(2, S.n / 30));
  let raw = 5 * (0.14 * (stance ? 1 : 0) + 0.14 * rel + 0.16 * sup + 0.08 * (engage ? 1 : 0) + 0.24 * len + 0.16 * lang + 0.08 * mech);
  if (S.n < 30) raw = Math.min(raw, 1); else if (S.n < 60) raw = Math.min(raw, 2.5); else if (S.n < 90) raw = Math.min(raw, 3.5);
  if (!hits) raw = Math.min(raw, 2); else if (hits < 2) raw = Math.min(raw, 3);
  return {score: half(clamp(raw, 0, 5)), n: S.n, checks: [
    [S.n >= 100, `Length: ${S.n} words (an effective response usually has at least 100)`],
    [stance, stance ? 'States a clear opinion' : 'State your position clearly (“I believe…”, “In my view…”)'],
    [sup >= 0.5, sup >= 0.5 ? 'Supports the opinion with reasons or examples' : 'Add a reason and a specific example (“because…”, “for example…”)'],
    [engage, engage ? 'Responds to the other students’ posts' : 'Respond to a classmate by name (“I agree with ' + it[4][0][0] + ' that…”)'],
    [hits >= 2, hits >= 2 ? 'Stays on the professor’s topic' : 'Use the key ideas from the professor’s question'],
    linkNote(S.conn, 3, 'however, for example, therefore'),
    [!S.issues.length, S.issues.length ? 'Check: ' + S.issues.join('; ') : 'No common mechanical errors found']]};
}

/* ---------- speaking estimates (from the transcript, or a self-rating) ---------- */
export function scoreLR(target, a) {
  if (!a) return {score: 0, mode: 'none'};
  if (typeof a.self === 'number') return {score: a.self, mode: 'self'};
  const T = normW(target), al = align(T, normW(a.tx)), acc = T.length ? Math.max(0, 1 - al.dist / T.length) : 0;
  return {score: acc >= 0.97 ? 5 : acc >= 0.88 ? 4 : acc >= 0.72 ? 3 : acc >= 0.5 ? 2 : acc >= 0.2 ? 1 : 0, acc, ok: al.ok, tx: a.tx, mode: 'auto'};
}
const STOP = new Set('a an the and or but if to of in on at for with about from by as is are was were be been do does did you your yours i me my we our they their it its this that these those what which who whom why how when where would could should can will there than then so not no yes some any more most very tell describe explain think agree'.split(' '));
export function scoreIV(q, a) {
  if (!a) return {score: 0, mode: 'none'};
  if (typeof a.self === 'number') return {score: a.self, mode: 'self'};
  const W = normW(a.tx), n = W.length, dur = clamp(a.dur || 45, 10, 45), wpm = n / (dur / 60);
  const qk = normW(q).filter(w => !STOP.has(w) && w.length > 3), rel = qk.some(k => W.some(w => w.startsWith(k.slice(0, 5)))) ? 1 : 0.4;
  const conn = CONN.filter(c => (' ' + W.join(' ') + ' ').includes(' ' + c + ' ')).length, uniq = n ? new Set(W).size / n : 0;
  let raw = 5 * (0.35 * curve(n, [[0, 0], [10, 0.15], [30, 0.5], [60, 0.85], [85, 1]]) + 0.25 * curve(wpm, [[0, 0], [50, 0.3], [90, 0.8], [120, 1]]) + 0.15 * curve(conn, [[0, 0], [1, 0.5], [3, 1]]) + 0.1 * rel + 0.15 * (n >= 20 ? curve(uniq, [[0.4, 0], [0.55, 0.6], [0.7, 1]]) : 0.2));
  if (n < 5) raw = 0;
  return {score: half(clamp(raw, 0, 5)), n, wpm: Math.round(wpm), conn, tx: a.tx, mode: 'auto'};
}

/* ---------- scoring a list of steps ----------
   Returns the scored items per section, the share earned per skill, and each answer as [key, right?]. */
export function tally(steps, ans) {
  const items = {R: [], L: [], W: []}, sk = {}, marks = [];
  const add = (k, x, n = 1) => { const s = sk[k] || (sk[k] = [0, 0]); s[0] += x; s[1] += n; };
  for (const st of steps) {
    const e = st.id && IDX[st.id]; if (!e) continue; const it = e.it;
    if (st.k === 'ct') { const a = ans[st.id] || []; let ok = 0; ctest(it[2]).blanks.forEach((b, j) => { const x = okBlank(a[j], b) ? 1 : 0; ok += x; items.R.push({b: bOf(it[1]), x, w: 0.6}); add('R.w', x); }); marks.push([st.id, ok >= 9]); }
    else if (st.k === 'q') { const sec = secOfType(e.type), q = qsOf(st.id)[st.qi], key = st.id + '#' + st.qi, x = ans[key] === 0 ? 1 : 0; items[sec].push({b: bOf(it[1], q[0]), x, w: 1}); add(sec + '.' + q[0], x); marks.push([key, !!x]); }
    else if (st.k === 'car') { const x = ans[st.id] === 0 ? 1 : 0; items.L.push({b: bOf(it[1]), x, w: 1}); add('L.r', x); marks.push([st.id, !!x]); }
    else if (st.k === 'bs') { const x = bsOk(it, ans[st.id]) ? 1 : 0; items.W.push({b: bOf(it[1]), x, w: 1}); add('W.b', x); marks.push([st.id, !!x]); }
  }
  return {items, sk, add, marks};
}
export function grade(t) {
  const {items, sk, add, marks} = tally(t.steps, t.ans);
  const thR = eap(items.R), thL = eap(items.L), thB = eap(items.W);
  const one = (k, f) => { const s = t.steps.find(x => x.k === k); return s ? f(t.ans[s.id] || '', IDX[s.id].it) : {score: 0, checks: [], n: 0}; };
  const em = one('em', scoreEmail), ad = one('ad', scoreDisc);
  add('W.e', em.score / 5); add('W.a', ad.score / 5);
  const sp = (k, f) => t.steps.filter(s => s.k === k).map(s => f(IDX[s.id].it[4][s.si], t.ans[s.id + '#' + s.si]));
  const lr = sp('lr', scoreLR), iv = sp('iv', scoreIV);
  lr.forEach(x => add('S.rp', x.score / 5)); iv.forEach(x => add('S.iv', x.score / 5));
  const r = avg(lr.map(x => x.score)), v = avg(iv.map(x => x.score)), band = x => half(clamp(x, 1, 6));
  const bands = {R: band(3.5 + thR), L: band(3.5 + thL), W: band(0.3 * clamp(3.5 + thB, 1, 6) + 0.35 * (1 + em.score) + 0.35 * (1 + ad.score)), S: band(0.45 * (1 + r) + 0.55 * (1 + v))};
  bands.overall = half((bands.R + bands.L + bands.W + bands.S) / 4);
  const cnt = a => [a.filter(x => x.x).length, a.length];
  return {bands, th: {R: thR, L: thL, W: bands.W - 3.5, S: bands.S - 3.5}, raw: {R: cnt(items.R), L: cnt(items.L), B: cnt(items.W), lr: r, iv: v}, sk, em, ad, marks,
    speech: lr.concat(iv).some(x => x.mode === 'auto') ? 'auto' : 'self'};
}

/* ---------- results become the learner profile ---------- */
function learn(p, sk, damp = 1) {
  Object.entries(sk).forEach(([k, [x, n]]) => {
    if (!SK[k] || !n) return;
    const old = mast(p, k), w = Math.min(0.7, n / (n + 3)) * damp, prev = p.mast[k] || {m: 0.65, n: 0};
    p.mast[k] = {m: old + (x / n - old) * w, n: prev.n + n};
  });
}
/* Rebuild levels, skill shares and "already seen" from the stored tests and drills, in date order.
   Because it only depends on the records, two devices that merge their records end up with the same profile. */
export function replay(p) {
  p.mast = {}; p.abil = {R: 0, L: 0, W: 0, S: 0}; p.seen = {};
  p.tests.sort((a, b) => a.date - b.date).forEach((r, i) => { r.n = i + 1; });
  p.drills.sort((a, b) => a.at - b.at);
  let d = 0, first = true;
  const drillsUntil = ts => { while (d < p.drills.length && p.drills[d].at <= ts) { learn(p, p.drills[d].sk || {}, 0.5); d++; } };
  p.tests.forEach(r => {
    drillsUntil(r.date);
    learn(p, r.sk);
    const th = r.th || {R: r.bands.R - 3.5, L: r.bands.L - 3.5, W: r.bands.W - 3.5, S: r.bands.S - 3.5};
    Object.keys(th).forEach(s => { p.abil[s] = first ? th[s] : 0.4 * p.abil[s] + 0.6 * th[s]; });
    first = false;
    r.steps.forEach(st => { if (st.id) p.seen[st.id] = r.n; });
  });
  drillsUntil(Infinity);
  return p;
}
export function finishTest(p, t, now = Date.now()) {
  const g = grade(t);
  const rec = {n: t.n, id: t.id || t.n + '-' + t.started.toString(36), date: now, started: t.started, bands: g.bands, th: g.th, raw: g.raw, sk: g.sk, route: t.route, lv: t.plan.lv, focus: t.plan.focus,
    em: g.em, ad: g.ad, speech: g.speech, steps: t.steps, ans: t.ans, played: t.played};
  p.tests.push(rec); p.active = null;
  g.marks.forEach(([k, ok]) => markMistake(p, k, ok, now));
  bump(p, g.marks.length + 13, now);
  replay(p);
  return rec;
}

/* ---------- mistakes notebook: missed questions come back after 1, 3, 7, 16 and 35 days ---------- */
export const GAPS = [1, 3, 7, 16, 35];
export function markMistake(p, key, ok, now = Date.now()) {
  const m = p.miss[key], today = dayKey(now);
  if (!m && ok) return;
  if (!ok) p.miss[key] = {lv: 0, due: addDays(today, GAPS[0]), at: now, n: (m ? m.n : 0) + 1};
  else if (m.due && m.due <= today) { const lv = m.lv + 1; p.miss[key] = {lv, due: lv >= GAPS.length ? null : addDays(today, GAPS[lv]), at: now, n: m.n}; }
}
export const missOpen = p => Object.keys(p.miss).filter(k => p.miss[k].due && known(k));
export const missDue = (p, now) => missOpen(p).filter(k => p.miss[k].due <= dayKey(now)).sort((a, b) => p.miss[a].due < p.miss[b].due ? -1 : 1);
export const missDone = p => Object.keys(p.miss).filter(k => !p.miss[k].due && known(k));
const known = k => { const [id, qi] = k.split('#'), e = IDX[id]; return !!e && (qi === undefined || (QI[e.type] !== undefined && !!qsOf(id)[+qi])); };
export const skillOfKey = k => { const [id, qi] = k.split('#'), e = IDX[id]; return e.type === 'ct' ? 'R.w' : e.type === 'car' ? 'L.r' : e.type === 'bs' ? 'W.b' : secOfType(e.type) + '.' + qsOf(id)[+qi][0]; };

/* ---------- words ---------- */
export const WGAPS = [1, 3, 7, 16, 35];
export function markWord(p, w, ok, now = Date.now()) {
  const m = p.words[w], today = dayKey(now), lv = ok ? Math.min((m ? m.lv : -1) + 1, WGAPS.length) : 0;
  p.words[w] = {lv, due: lv >= WGAPS.length ? null : addDays(today, ok ? WGAPS[lv] : 1), at: now};
}
/* own words first, then the list, easiest first, starting one level below the learner's reading level */
export function wordList(p) {
  const base = p.tests.length ? clamp(Math.round(3 + p.abil.R / 1.2) - 1, 1, 4) : 2;
  const own = p.my.filter(w => !w.del).map(w => [w.w, 'own', 0, w.d, w.x || '']);
  const sorted = WORDS.slice().sort((a, b) => (a[2] < base) - (b[2] < base) || a[2] - b[2]);
  return own.concat(sorted);
}
export function wordsDue(p, now) { const t = dayKey(now); return wordList(p).filter(w => p.words[w[0]] && p.words[w[0]].due && p.words[w[0]].due <= t); }
export function wordsNew(p) { return wordList(p).filter(w => !p.words[w[0]]); }
export function wordSession(p, size = 10, now) {
  const due = wordsDue(p, now).slice(0, size);
  return due.concat(wordsNew(p).slice(0, Math.max(0, size - due.length))).map(w => w[0]);
}
export const wordStats = p => { const v = Object.values(p.words); return {started: v.length, learned: v.filter(x => !x.due || x.lv >= 3).length}; };

/* ---------- daily activity ---------- */
export function bump(p, n, now = Date.now()) { const k = dayKey(now); p.act[k] = (p.act[k] || 0) + n; }
export function streak(p, now) {
  const today = dayKey(now); let d = p.act[today] ? today : addDays(today, -1), n = 0;
  while (p.act[d]) { n++; d = addDays(d, -1); }
  return n;
}

/* ---------- drills ----------
   Items come from the practice pool and from tests already taken, never from tests still to come. */
const DRILL = {ct: 1, dl: 1, ap: 1, car: 8, cv: 1, an: 1, tk: 1, bs: 8, em: 1, ad: 1, lr: 1, iv: 1};
export const levelFor = (p, type) => { const s = secOfType(type); return p.tests.length ? plan(p).lv[s] : 3; };
export function drillPool(p, type) { return (PRACT[type] || []).concat((BANK[type] || []).filter(it => p.seen[it[0]])); }
/* kind: a task type ('tk', 'bs', …), 'skill' with opt.sk ('R.i', 'L.f', …), or 'mix' for a short warm-up. */
export function makeDrill(p, kind, opt = {}) {
  const now = Date.now(), last = {}, r = rng('drill' + now);
  p.drills.forEach(d => (d.ids || []).forEach(id => { last[id] = d.at; }));
  const [sec, want] = kind === 'skill' ? opt.sk.split('.') : [];
  const choose = (types, n) => types.flatMap(type => drillPool(p, type).filter(it => !want || it[QI[type]].some(q => q[0] === want)).map(it => {
    /* close to the learner's level, not practiced lately, and rather new than already seen in a test */
    const cost = Math.abs(it[1] - levelFor(p, type)) + (last[it[0]] ? 3 - Math.min(2.5, (now - last[it[0]]) / (14 * 864e5)) : 0) + (p.seen[it[0]] ? 0.8 : 0) + r() * 0.6;
    return [cost, type, it];
  })).sort((a, b) => a[0] - b[0]).slice(0, n).sort((a, b) => a[2][1] - b[2][1]);
  const set = kind === 'mix' ? [...choose(['car'], 4), ...choose(['dl'], 1), ...choose(['bs'], 3)] : kind === 'skill' ? choose(sec === 'R' ? ['dl', 'ap'] : ['cv', 'an', 'tk'], sec === 'R' ? 4 : 3) : choose([kind], DRILL[kind]);
  const steps = [];
  set.forEach(([, type, it]) => {
    const id = it[0];
    if (['cv', 'an', 'tk'].includes(type)) steps.push({k: 'audio', id});
    if (QI[type] !== undefined) it[QI[type]].forEach((q, qi) => { if (!want || q[0] === want) steps.push({k: 'q', id, qi}); });
    else if (type === 'lr' || type === 'iv') it[4].forEach((x, si) => steps.push({k: type, id, si}));
    else steps.push({k: type, id});
  });
  return {kind, sk: opt.sk || null, seed: 'd' + now.toString(36), started: now, steps, i: 0, ans: {}, played: {}, done: {}};
}
/* The drill that trains one skill. */
export const drillFor = sk => { const one = {'R.w': 'ct', 'L.r': 'car', 'W.b': 'bs', 'W.e': 'em', 'W.a': 'ad', 'S.rp': 'lr', 'S.iv': 'iv'}[sk]; return one ? {kind: one} : {kind: 'skill', sk}; };
/* A review session shows the text or recording once, then the missed questions about it. */
export function makeReview(p, keys) {
  const by = new Map();
  keys.forEach(k => { const id = k.split('#')[0]; (by.get(id) || by.set(id, []).get(id)).push(k); });
  const steps = [];
  by.forEach((ks, id) => {
    const type = IDX[id].type;
    if (['cv', 'an', 'tk'].includes(type)) steps.push({k: 'audio', id});
    ks.sort().forEach(k => { const qi = k.split('#')[1]; steps.push(qi === undefined ? {k: type, id} : {k: 'q', id, qi: +qi}); });
  });
  return {kind: 'review', seed: 'r' + Date.now().toString(36), started: Date.now(), steps, i: 0, ans: {}, played: {}, done: {}};
}
export function finishDrill(p, d, now = Date.now()) {
  const steps = d.steps.filter(st => d.done[stepKey(st)]);
  const {sk, add, marks} = tally(steps, d.ans);
  steps.forEach(st => {
    const it = IDX[st.id].it, a = d.ans[stepKey(st)];
    if (st.k === 'em') add('W.e', scoreEmail(a, it).score / 5);
    if (st.k === 'ad') add('W.a', scoreDisc(a, it).score / 5);
    if (st.k === 'lr') add('S.rp', scoreLR(it[4][st.si], a).score / 5);
    if (st.k === 'iv') add('S.iv', scoreIV(it[4][st.si], a).score / 5);
  });
  marks.forEach(([k, ok]) => markMistake(p, k, ok, now));
  const got = Object.values(sk).reduce((s, x) => s + x[0], 0), of = Object.values(sk).reduce((s, x) => s + x[1], 0);
  if (!of) return null;
  const rec = {id: d.seed, at: now, kind: d.kind, sk, got, of, ids: [...new Set(steps.map(s => s.id))]};
  p.drills.push(rec);
  bump(p, steps.filter(s => s.k !== 'audio').length, now);
  replay(p);
  return rec;
}
export const stepKey = st => st.k === 'q' ? st.id + '#' + st.qi : st.si !== undefined ? st.id + '#' + st.si : st.id;

/* ---------- pacing up to the exam date ---------- */
export function pace(p, now) {
  if (!p.exam) return null;
  const days = daysBetween(dayKey(now), p.exam), left = Math.max(0, TESTS - p.tests.length);
  return {days, left, every: left && days > 0 ? Math.max(1, Math.floor(days / left)) : null};
}
