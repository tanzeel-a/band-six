/* The Words page: a short daily round of new and due words, the full list, and the learner's own words. */
import { esc, plural, dayKey, daysBetween, shuf } from './util.js';
import { WIDX } from './bank.js';
import { markWord, wordSession, wordsDue, wordsNew, wordList, wordStats, bump } from './engine.js';
import { P, save } from './store.js';
import { TTS } from './audio.js';
import { $, ic, toast } from './ui.js';

let W = null, list = {q: '', f: 'all', n: 40};
export const wordOpen = () => !!W;
const get = w => { const own = P().my.find(x => x.w === w && !x.del); return own ? [own.w, 'own', 0, own.d, own.x || ''] : WIDX[w]; };
const POS = {n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb', prep: 'preposition', own: 'your word'};
const sent = (x, f) => esc(x).replace(/\*([^*]+)\*/, (m, w) => f(w));

function open() {
  const p = P(), ids = wordSession(p, 10).filter(get); if (!ids.length) { toast('Every word is learned or waiting for its next review.'); return; }
  const fresh = ids.filter(w => !p.words[w]), due = ids.filter(w => p.words[w]);
  /* new words are shown first and asked a few cards later */
  const q = due.map(w => ({w, ask: true}));
  for (let i = 0; i < fresh.length; i += 5) { const g = fresh.slice(i, i + 5); q.push(...g.map(w => ({w})), ...shuf(g, Math.random).map(w => ({w, ask: true}))); }
  W = {q, i: 0, res: {}, ok: null}; vWords($('#app')); scrollTo(0, 0);
}
const say = w => TTS.speak([['W', w]]);
function parts(it) {
  const m = /\*([^*]+)\*/.exec(it[4]), w = m ? m[1] : it[0], keep = Math.max(1, Math.floor(w.length / 2));
  return {w, vis: w.slice(0, keep), miss: w.slice(keep)};
}
function card() {
  const c = W.q[W.i], it = get(c.w), done = W.ok !== null, x = parts(it), asks = W.q.filter(y => y.ask).length;
  const top = `<header class="runbar"><div class="where"><h1 class="hl" style="--cw:var(--hl)">Words</h1><span>${W.i + 1} of ${W.q.length}</span></div><button class="btn sm" data-act="wend">End round</button></header><div class="progress"><i style="width:${Math.round(W.i / W.q.length * 100)}%;background:var(--ink)"></i></div>`;
  const meaning = `<p class="wdef"><span class="mut">${POS[it[1]]}</span> ${esc(it[3])}</p>`;
  if (!c.ask) return `<div class="run drill">${top}<div class="stage"><div class="narrow wcard"><p class="dir">New word</p><p class="wbig">${esc(it[0])} <button class="icb" data-act="wsay" data-w="${esc(it[0])}" aria-label="Hear the word">${ic('sound')}</button></p>${meaning}${it[4] ? `<p class="cpara">${sent(it[4], w => `<mark>${w}</mark>`)}</p>` : ''}</div></div><footer class="runnav"><span></span><span class="navq"></span><button class="btn pri" data-act="wnext">Next</button></footer></div>`;
  const inp = done ? `${esc(x.vis)}<b class="${W.ok ? 'ok' : 'no'}">${esc(x.miss)}</b>` : `<span class="gap">${esc(x.vis)}<input type="text" id="wtype" aria-label="Missing letters, ${x.miss.length}" maxlength="${x.miss.length}" style="--n:${x.miss.length}" placeholder="${'_'.repeat(x.miss.length)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"></span>`;
  return `<div class="run drill">${top}<div class="stage"><div class="narrow wcard"><p class="dir">Complete the word</p>${meaning}<p class="cpara">${it[4] ? sent(it[4], () => inp) : inp}</p>
    ${done ? `<div class="fbk ${W.ok ? 'good' : 'bad'}" role="status"><b>${W.ok ? 'Correct' : 'The word is ' + esc(x.w)}</b><span>${W.ok ? '' : W.typed ? `You wrote ${esc(x.vis + W.typed)}. ` : ''}${esc(when(c.w))}</span></div>` : ''}</div></div>
    <footer class="runnav"><span></span><span class="navq">${done ? `<button class="btn sm" data-act="wsay" data-w="${esc(x.w)}">${ic('sound', 18)}Hear it</button>` : ''}</span>${done ? '<button class="btn pri" data-act="wnext">Next</button>' : '<button class="btn pri" data-act="wcheck">Check</button>'}</footer></div>`;
}
function when(w) { const m = P().words[w]; if (!m) return ''; if (!m.due) return 'Learned.'; const d = daysBetween(dayKey(), m.due); return 'Back ' + (d <= 1 ? 'tomorrow.' : 'in ' + d + ' days.'); }
function check() {
  const el = $('#wtype'); if (!el || W.ok !== null) return;
  const c = W.q[W.i], x = parts(get(c.w)), v = el.value.trim(); W.typed = v;
  W.ok = v.toLowerCase() === x.miss.toLowerCase();
  if (!(c.w in W.res)) { W.res[c.w] = W.ok; markWord(P(), c.w, W.ok); bump(P(), 1); save(); }
  if (!W.ok) W.q.push({w: c.w, ask: true});
  vWords($('#app'));
}
function summary() {
  const r = Object.entries(W.res), ok = r.filter(x => x[1]).length; W = null;
  return `<div class="run drill"><div class="stage"><div class="pane"><h1>Round done</h1><div class="fscore"><b>${ok}</b><span>of ${plural(r.length, 'word')} right the first time</span></div><p>Missed words come back tomorrow. The others return after longer and longer breaks.</p><div class="row"><button class="btn pri" data-act="wstart">Another round</button><a class="btn" href="#home">Go to Home</a></div></div></div></div>`;
}

export function vWords(app) {
  if (W) {
    app.innerHTML = W.i >= W.q.length ? summary() : card();
    const f = $('#wtype') || $('[data-act="wnext"]'); if (f) f.focus({preventScroll: true});
    return;
  }
  const p = P(), due = wordsDue(p).length, fresh = wordsNew(p).length, st = wordStats(p);
  app.innerHTML = `<div class="page"><header class="ph"><div><h1>Words</h1><p>Academic words from the kind of texts you meet in the test. You type the missing half, as in Complete the Words.</p></div></header>
    <section class="next slim"><div><h2>${due ? plural(due, 'word') + ' to review' : fresh ? 'Ten new words' : 'All caught up'}</h2><p>${st.started ? `${st.learned} learned, ${st.started - st.learned} in progress, ${fresh} still new.` : 'A round takes about four minutes.'}</p></div>${due || fresh ? '<button class="btn pri big" data-act="wstart">Start a round</button>' : ''}</section>
    <section><h2>Add your own</h2><form id="addword" class="addw" autocomplete="off"><div><label for="aw">Word</label><input id="aw" maxlength="40" required></div><div class="gr"><label for="ad">Meaning</label><input id="ad" maxlength="160" required></div><div class="gr"><label for="ax">Example (optional)</label><input id="ax" maxlength="200"></div><button class="btn" type="submit">${ic('plus', 18)}Add</button></form></section>
    <section><div class="lh"><h2>All words</h2><input type="search" id="wq" placeholder="Search" aria-label="Search words" value="${esc(list.q)}"><select id="wf" aria-label="Show">${[['all', 'All'], ['new', 'New'], ['prog', 'In progress'], ['done', 'Learned'], ['own', 'Your words']].map(([v, l]) => `<option value="${v}"${list.f === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div><div id="wlist">${rows()}</div></section></div>`;
}
function rows() {
  const p = P(), q = list.q.toLowerCase(), state = w => { const m = p.words[w]; return !m ? 'new' : !m.due || m.lv >= 3 ? 'done' : 'prog'; };
  const all = wordList(p).filter(w => (!q || w[0].toLowerCase().includes(q) || w[3].toLowerCase().includes(q)) && (list.f === 'all' || (list.f === 'own' ? w[1] === 'own' : state(w[0]) === list.f)));
  if (!all.length) return '<p class="mut">No words match.</p>';
  return `<ul class="wl">${all.slice(0, list.n).map(w => `<li><span class="bub sm ${state(w[0]) === 'done' ? 'fill' : state(w[0]) === 'prog' ? 'halfb' : ''}" title="${{new: 'New', prog: 'In progress', done: 'Learned'}[state(w[0])]}"></span><b>${esc(w[0])}</b><span>${esc(w[3])}</span><button class="icb" data-act="wsay" data-w="${esc(w[0])}" aria-label="Hear ${esc(w[0])}">${ic('sound', 18)}</button>${w[1] === 'own' ? `<button class="icb" data-act="wdel" data-w="${esc(w[0])}" aria-label="Delete ${esc(w[0])}">${ic('trash', 18)}</button>` : ''}</li>`).join('')}</ul>${all.length > list.n ? `<button class="btn" data-act="wmore">Show more (${all.length - list.n} left)</button>` : ''}`;
}
export function closeWords() { W = null; }
export const wordActs = {
  wstart: open, wsay: b => say(b.dataset.w), wcheck: check,
  wnext: () => { W.i++; W.ok = null; W.typed = ''; vWords($('#app')); scrollTo(0, 0); },
  wend: () => { W.i = W.q.length; if (Object.keys(W.res).length) vWords($('#app')); else { W = null; vWords($('#app')); } },
  wmore: () => { list.n += 60; $('#wlist').innerHTML = rows(); },
  wdel: b => { const w = P().my.find(x => x.w === b.dataset.w); if (w) { w.del = 1; w.at = Date.now(); delete P().words[w.w]; save(true); $('#wlist').innerHTML = rows(); toast('Deleted ' + w.w + '.'); } }
};
export function wordInput(el) { if (el.id === 'wq') { list.q = el.value; list.n = 40; $('#wlist').innerHTML = rows(); return true; } if (el.id === 'wf') { list.f = el.value; list.n = 40; $('#wlist').innerHTML = rows(); return true; } return false; }
export function wordKey(e) { if (!W || e.key !== 'Enter') return false; if ($('#wtype')) { e.preventDefault(); check(); return true; } return false; }
export function addWord() {
  const p = P(), w = $('#aw').value.trim(), d = $('#ad').value.trim(), x = $('#ax').value.trim(); if (!w || !d) return;
  if (WIDX[w.toLowerCase()] || p.my.some(o => !o.del && o.w.toLowerCase() === w.toLowerCase())) { toast('“' + w + '” is already in your list.'); return; }
  const at = x.toLowerCase().indexOf(w.toLowerCase()), ex = at >= 0 ? x.slice(0, at) + '*' + x.slice(at, at + w.length) + '*' + x.slice(at + w.length) : '';
  p.my = p.my.filter(o => o.w !== w); p.my.push({w, d, x: ex, at: Date.now()}); save(true); vWords($('#app')); toast('Added ' + w + '. It comes up in your next round.');
}
