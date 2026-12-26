/* The test screen and the practice screen. A test and a drill are both a list of steps; a drill adds feedback after each answer. */
import { esc, fb, clamp, wait, pct, mmss, plural, perm, ctest, okBlank, bsParse, bsOk, bsText, normW } from './util.js';
import { IDX, qsOf, secOfType, SEC, SK, TASK, TIMED, GNAME, TIPS } from './bank.js';
import { routeModule, finishTest, finishDrill, countWords, scoreEmail, scoreDisc, scoreLR, scoreIV, stepKey } from './engine.js';
import { P, save } from './store.js';
import { TTS, SR, REC } from './audio.js';
import { $, $$, ic, toast, ask, wave } from './ui.js';
import { grammarBox } from './grammar.js';

export const R = {mode: null, d: null, go: () => {}};
const T = () => R.mode === 'drill' ? R.d : (P() && P().active);
const cur = () => { const t = T(); return t ? t.steps[t.i] : null; };
const keep = now => { if (R.mode !== 'test') return; const p = P(); if (p && p.active) p.active.at = p.activeAt = Date.now(); save(now); };
const drill = () => R.mode === 'drill';

/* ---------- shared parts ---------- */
export function optsHtml(seed, key, opts, chosen, done) {
  return `<div class="opts" role="radiogroup" aria-label="Answer choices">${perm(seed, key, opts.length).map((oi, i) => {
    const c = done ? (oi === 0 ? ' right' : chosen === oi ? ' wrong' : ' dim') : chosen === oi ? ' sel' : '';
    return `<button type="button" class="opt${c}" role="radio" aria-checked="${chosen === oi}" data-act="opt" data-key="${esc(key)}" data-v="${oi}"${done ? ' disabled' : ''}><span class="bub">${done && oi === 0 ? ic('check', 18) : done && chosen === oi ? ic('x', 18) : 'ABCD'[i]}</span><span>${esc(opts[oi])}</span></button>`;
  }).join('')}</div>`;
}
export function passageHtml(e, hl) {
  const it = e.it;
  const mk = s => { let h = esc(s); if (hl) h = h.replace(new RegExp('(' + esc(hl).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'i'), '<mark>$1</mark>'); return h; };
  return e.type === 'dl' ? `<article class="doc"><header><h2>${esc(it[3])}</h2><span>${esc(it[2])}</span></header><div class="body">${mk(it[4])}</div></article>`
    : `<article class="passage"><h2>${esc(it[2])}</h2>${it[3].split(/\n\n/).map(pa => `<p>${mk(pa)}</p>`).join('')}</article>`;
}
export const scriptHtml = it => it[3].map(([g, s]) => `<p>${it[3].length > 1 ? `<b>${g === 'W' ? 'Woman' : 'Man'}:</b> ` : ''}${esc(s)}</p>`).join('');
export function ctHtml(it, a, done) {
  const c = ctest(it[2]); let j = 0;
  return `<p class="cpara">${esc(c.first)}${c.parts.map(x => {
    if (x.s !== undefined) return esc(x.s);
    const k = j++;
    if (done) { const ok = okBlank(a[k], x); return `${esc(x.pre)}${esc(x.vis)}<b class="${ok ? 'ok' : 'no'}">${esc(x.miss)}</b>${ok ? '' : `<span class="was">${a[k] ? 'not ' + esc(a[k]) : 'empty'}</span>`}${esc(x.post)}`; }
    return `<span class="gap">${esc(x.pre)}${esc(x.vis)}<input type="text" data-ct="${k}" aria-label="${esc(x.vis)}, ${x.miss.length} letters missing" maxlength="${x.miss.length}" style="--n:${x.miss.length}" placeholder="${'_'.repeat(x.miss.length)}" value="${esc(a[k] || '')}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="${k < c.blanks.length - 1 ? 'next' : 'done'}">${esc(x.post)}</span>`;
  }).join('')}</p>`;
}
const ctResult = (it, a) => { const n = ctest(it[2]).blanks.filter((b, j) => okBlank(a[j], b)).length; return `<div class="fbk ${n >= 9 ? 'good' : 'bad'}" role="status"><b>${n} of 10 words right</b>${n < 10 ? '<span>The letters in red were wrong or missing.</span>' : ''}</div>`; };
const explain = (ok, text) => `<div class="fbk ${ok ? 'good' : 'bad'}" role="status"><b>${ok ? 'Correct' : 'Not quite'}</b><span>${esc(text)}</span></div>`;

/* ---------- frame ---------- */
const isLast = t => { const st = t.steps[t.i], nx = t.steps[t.i + 1]; return !!(st && st.g && (!nx || nx.g !== st.g)); };
const freeMove = st => !!(st && st.g && (st.g[0] === 'R' || st.g === 'W1'));
const canBack = t => { const st = t.steps[t.i], pv = t.steps[t.i - 1]; return freeMove(st) && !!pv && pv.g === st.g; };
const answered = (t, st) => { const a = t.ans[stepKey(st)]; return st.k === 'ct' ? (a || []).filter(Boolean).length >= ctest(IDX[st.id].it[2]).blanks.length : st.k === 'bs' ? !!a && a.length === bsParse(IDX[st.id].it[4]).ch.length : a != null && a !== ''; };
const partSteps = (t, g) => t.steps.map((s, i) => [s, i]).filter(([s]) => s.g === g && s.k !== 'audio');

export function vTest(app) {
  const p = P(), t = T(); if (!t) { R.go('home'); return; }
  const st = cur();
  if (st.k === 'route') routeModule(p, t, st.s);
  if (st.g && t.time[st.g] == null) t.time[st.g] = TIMED[st.g];
  keep();
  const sec = st.s || (st.g ? st.g[0] : st.k === 'finish' ? 'S' : 'S'), part = st.g ? partSteps(t, st.g) : [], at = part.findIndex(x => x[0] === st);
  const nextable = st.g && st.k !== 'audio';
  const sub = at >= 0 && part.length > 1 ? `Question ${at + 1} of ${part.length}` : st.k === 'audio' ? 'Recording' : st.k === 'lr' ? `Sentence ${st.si + 1} of 7` : st.k === 'iv' ? `Question ${st.si + 1} of 4` : 'Test ' + t.n;
  const nm = st.g ? GNAME[st.g] : st.k === 'lr' ? TASK.lr : st.k === 'iv' ? TASK.iv : SEC[sec];
  const nav = freeMove(st) && part.length > 1 ? `<div class="navq" role="group" aria-label="Questions in this part">${part.map(([s, i], n) => `<button type="button" class="bub${i === t.i ? ' cur' : ''}${answered(t, s) ? ' fill' : ''}${t.flag[stepKey(s)] ? ' flagged' : ''}" data-act="jump" data-i="${i}" aria-label="Question ${n + 1}${answered(t, s) ? ', answered' : ''}${t.flag[stepKey(s)] ? ', flagged' : ''}"${i === t.i ? ' aria-current="step"' : ''}>${n + 1}</button>`).join('')}</div>` : '<span class="navq"></span>';
  app.innerHTML = `<div class="run" style="--c:var(--${sec});--cw:var(--${sec}w)">
    <header class="runbar"><div class="where"><h1 class="hl">${esc(nm)}</h1><span>${esc(sub)}</span></div>
      ${st.g ? `<div class="clockbox${p.set.hideClock ? ' off' : ''}"><span class="clock" id="clock" role="timer">${mmss(t.time[st.g])}</span><button class="icb" data-act="hideclock" aria-label="${p.set.hideClock ? 'Show' : 'Hide'} the clock">${ic(p.set.hideClock ? 'eyeoff' : 'eye')}</button></div>` : ''}
      <button class="btn sm" data-act="exit" aria-label="Save and exit"><span class="long">Save and exit</span><span class="short">Exit</span></button></header>
    <div class="stage" id="stage">${testStep(t, st)}</div>
    ${nextable ? `<footer class="runnav">${canBack(t) ? `<button class="btn" data-act="back">${ic('left')}<span>Back</span></button>` : '<span></span>'}${nav}
      <span class="row nowrap">${freeMove(st) && part.length > 1 ? `<button class="btn icbtn${t.flag[stepKey(st)] ? ' on' : ''}" data-act="flag" aria-pressed="${!!t.flag[stepKey(st)]}" aria-label="Flag this question">${ic('flag')}</button>` : ''}
      <button class="btn pri" data-act="next">${st.k === 'em' || st.k === 'ad' ? 'Submit' : isLast(t) ? 'Finish part' : 'Next'}</button></span></footer>` : ''}</div>`;
  const nq = $('.navq .cur'); if (nq) nq.parentElement.scrollLeft = nq.offsetLeft - nq.parentElement.clientWidth / 2;
  focusStep(st);
}
export function vDrill(app) {
  const d = R.d; if (!d) { R.go('practice'); return; }
  const st = cur();
  if (!st) { app.innerHTML = `<div class="run"><div class="stage">${drillEnd()}</div></div>`; return; }
  const sec = secOfType(IDX[st.id].type), list = d.steps.filter(s => s.k !== 'audio'), at = list.indexOf(st), key = stepKey(st), done = d.done[key];
  const nm = d.kind === 'review' ? 'Mistakes review' : d.kind === 'mix' ? 'Quick mix' : d.kind === 'skill' ? SK[d.sk] : TASK[d.kind];
  const last = d.i === d.steps.length - 1;
  app.innerHTML = `<div class="run drill" style="--c:var(--${sec});--cw:var(--${sec}w)">
    <header class="runbar"><div class="where"><h1 class="hl">${esc(nm)}</h1><span>${at >= 0 ? `${at + 1} of ${list.length}` : 'Recording'}${!TASK[d.kind] ? ' · ' + esc(TASK[IDX[st.id].type]) : ''}</span></div><button class="btn sm" data-act="enddrill" aria-label="End practice"><span class="long">End practice</span><span class="short">End</span></button></header>
    <div class="progress"><i style="width:${Math.round(list.filter(s => d.done[stepKey(s)]).length / list.length * 100)}%"></i></div>
    <div class="stage" id="stage">${drillStep(d, st)}</div>
    <footer class="runnav"><span></span><span class="navq"></span>${st.k === 'audio' ? `<button class="btn pri" data-act="dnext"${d.played[st.id] ? '' : ' disabled'}>Go to the questions</button>`
      : done ? `<button class="btn pri" data-act="dnext">${last ? 'See results' : 'Next'}</button>`
      : ['ct', 'bs', 'em', 'ad'].includes(st.k) ? `<button class="btn pri" data-act="check">${st.k === 'em' || st.k === 'ad' ? 'Get feedback' : 'Check'}</button>`
      : `<button class="btn" data-act="skip">Skip</button>`}</footer></div>`;
  if (!done) focusStep(st);
}
function focusStep(st) {
  if (matchMedia('(pointer: coarse)').matches) return;
  const f = st.k === 'ct' ? $$('[data-ct]').find(x => !x.value) : st.k === 'em' || st.k === 'ad' ? $('#essay') : null;
  if (f) f.focus({preventScroll: true});
}
export function rerender() { const app = $('#app'); if (R.mode === 'test') vTest(app); else if (R.mode === 'drill') vDrill(app); }

/* ---------- steps ---------- */
function testStep(t, st) {
  switch (st.k) {
    case 'intro': return introView(st.s);
    case 'route': return `<div class="pane"><h2>${SEC[st.s]}, part 1 is done</h2><p>Part 2 is chosen from your answers in part 1, so it may feel easier or harder. Its clock starts when you continue.</p><button class="btn pri big" data-act="adv">Start part 2</button></div>`;
    case 'end': { const nx = {R: 'Listening', L: 'Writing', W: 'Speaking'}[st.s]; return `<div class="pane"><h2>${SEC[st.s]} is done</h2><p>Take a short break if you need one. Everything is saved, so you can also leave now and continue later.</p><div class="row"><button class="btn pri big" data-act="adv">Continue to ${nx}</button><button class="btn big" data-act="exit">Save and exit</button></div></div>`; }
    case 'finish': return `<div class="pane"><h2>That was the end of test ${t.n}</h2><p>Your report shows a band for every section, each answer with its explanation, and what was checked in your writing and speaking.</p><button class="btn pri big" data-act="score">See my report</button></div>`;
    case 'spi': return spIntro(st);
    case 'audio': return audioView(t, st);
  }
  return taskView(t, st);
}
function drillStep(d, st) { return st.k === 'audio' ? audioView(d, st) : taskView(d, st); }
function taskView(t, st) {
  const e = IDX[st.id], it = e.it, key = stepKey(st), done = drill() && t.done[key], a = t.ans[key];
  switch (st.k) {
    case 'ct': return `<div class="narrow"><p class="dir">Fill in the missing letters in the paragraph.</p>${ctHtml(it, a || [], done)}${done ? ctResult(it, a || []) : ''}</div>`;
    case 'q': return qView(t, st, e, key, done, a);
    case 'car': {
      const pl = heard(t, st.id), open = done || pl === 'tx';
      const top = open ? `<blockquote class="line">${esc(it[3])}</blockquote>${done ? again(st.id) : ''}` : pl === 'done' ? (drill() ? again(st.id) : `<p class="dir">Recording finished.</p>`) : player(st.id, 'Play the speaker');
      return `<div class="narrow"><p class="dir">Listen to the speaker, then choose the best response.</p>${top}${pl || done ? optsHtml(t.seed, st.id, it[4], a, done) : '<p class="mut">The choices appear after the recording.</p>'}${done ? explain(a === 0, it[5]) : ''}</div>`; }
    case 'bs': return `<div class="narrow" id="bsbox">${bsView(t, st, done)}</div>`;
    case 'em': case 'ad': return essayView(t, st, it, done);
    case 'lr': case 'iv': return `<div class="narrow" id="spbox">${spView(t, st)}</div>`;
  }
  return '';
}
function qView(t, st, e, key, done, a) {
  const q = qsOf(st.id)[st.qi], qh = `<h2 class="q">${esc(q[1])}</h2>${optsHtml(t.seed, key, q[2], a, done)}${done ? explain(a === 0, q[3]) : ''}`;
  if (e.type === 'dl' || e.type === 'ap') return `<div class="split"><div class="src" tabindex="0">${passageHtml(e, q[4])}</div><div><p class="dir">${TASK[e.type]}, question ${st.qi + 1} of ${qsOf(st.id).length}</p>${qh}</div></div>`;
  return `<div class="narrow"><p class="dir">${esc(e.it[2].replace(/^Listen to /, 'You heard '))}</p>${drill() ? again(st.id) : ''}${qh}${done ? `<details class="tx"><summary>Transcript</summary>${scriptHtml(e.it)}</details>` : ''}${drill() ? '' : notes(t)}</div>`;
}
/* 'done' or 'tx' (read instead). A device that just failed to speak goes straight to the text. */
const heard = (t, id) => t.played[id] || (TTS.dead() ? (t.played[id] = 'tx') : undefined);
const KIND = {cv: 'conversation', an: 'announcement', tk: 'talk', car: 'speaker'};
function audioView(t, st) {
  const e = IDX[st.id], it = e.it, pl = heard(t, st.id);
  const body = pl === 'tx' ? `<div class="script">${scriptHtml(it)}</div>` : pl === 'done' ? (drill() ? again(st.id) : `<p class="dir">Recording finished. The questions come next, and it does not play again.</p>`) : player(st.id, 'Play the ' + KIND[e.type]);
  return `<div class="narrow"><h2 class="q">${esc(it[2])}</h2>${body}${pl && !drill() ? '<p><button class="btn pri big" data-act="next">Go to the questions</button></p>' : ''}${drill() ? '' : notes(t)}</div>`;
}
const player = (id, label) => `<div class="player" id="player"><button class="playbtn" data-act="play" data-id="${esc(id)}" aria-label="${esc(label)}">${ic('play', 40)}</button><div><b>${esc(label)}</b><span class="mut">${drill() ? 'You can play it again.' : 'It plays once.'}</span></div><button class="link" data-act="tx" data-id="${esc(id)}">No sound? Read it instead</button></div>`;
const again = id => `<div class="row again"><button class="btn sm" data-act="play" data-id="${esc(id)}">${ic('play', 16)}Play again</button><button class="btn sm" data-act="playslow" data-id="${esc(id)}">Play slower</button></div>`;
const notes = t => `<details class="notes"${t.notesOpen ? ' open' : ''}><summary>${ic('note', 18)}Notes</summary><textarea id="notes" rows="5" aria-label="Your notes" placeholder="Numbers, names, reasons…">${esc(t.notes || '')}</textarea></details>`;

function introView(s) {
  const X = {
    R: ['About 30 minutes, in two parts of 15 minutes each.', ['ct', 'dl', 'ap'], ['Type the missing letters to finish each word in a short paragraph.', 'Notices, emails, messages and schedules, with a few questions each.', 'Short academic texts: main idea, details, inference, vocabulary and purpose.'], 'Within a part you can go back, skip and flag questions.', 'Keys: A–D choose, arrow keys move, F flags.'],
    L: ['About 30 minutes, in two parts. You get 8 minutes per part to answer; the clock stops while a recording plays.', ['car', 'cv', 'tk'], ['Hear one line and pick the best reply.', 'Conversations and announcements from campus and daily life.', 'Short talks from different subjects.'], 'Each recording plays once, as in the real test. You can take notes.'],
    W: ['23 minutes: 6 for the sentences, 7 for the email, 10 for the discussion.', ['bs', 'em', 'ad'], ['Put the word groups in order to make a correct reply.', 'Answer a situation and cover all three points.', 'Give and support your opinion in a class discussion, in 100 words or more.'], 'Each task has its own clock. When it runs out, your work is handed in as it is.'],
    S: ['About 8 minutes.', ['lr', 'iv'], ['Hear seven sentences and repeat each one exactly.', 'Answer four questions, 45 seconds each, without preparation time.'], micNote()]}[s];
  return `<div class="pane intro"><h2>${SEC[s]}</h2><p class="lead">${esc(X[0])}</p><dl>${X[1].map((k, i) => `<div><dt>${esc(k === 'cv' ? 'Conversations and announcements' : TASK[k])}</dt><dd>${esc(X[2][i])}</dd></div>`).join('')}</dl><p class="mut">${esc(X[3])}${X[4] ? ` <span class="keys">${esc(X[4])}</span>` : ''}</p>
    ${s === 'L' ? (TTS.ok ? `<p><button class="btn" data-act="testaudio">${ic('sound')}Test the sound</button></p><p class="mut touch">On a phone, turn off silent mode first.</p>` : '<p class="warn">This browser cannot speak text aloud, so you will read the transcripts instead.</p>') : ''}
    ${s === 'S' ? micCheck() : ''}
    <button class="btn pri big" data-act="adv">Begin ${SEC[s]}</button></div>`;
}
const micNote = () => SR.usable() ? 'Recording starts by itself after each prompt. Your browser turns your speech into text, and the text is scored.'
  : REC.usable() ? 'This browser cannot turn speech into text. You can listen back to each answer and rate it with a short guide. Chrome or Edge on a computer scores it for you.'
  : 'This browser cannot record or transcribe you. Speak aloud to the timer, then rate each answer with a short guide. Chrome or Edge on a computer scores it for you.';
const micCheck = () => SR.usable() || REC.usable() ? `<div class="miccheck"><button class="btn" data-act="miccheck">${ic('mic')}Check the microphone</button><span id="micres" role="status">Your browser asks for permission the first time.</span></div>` : '';

function bsView(t, st, done) {
  const it = IDX[st.id].it, ps = bsParse(it[4]), order = t.ans[st.id] || [], ok = done && bsOk(it, order);
  const all = perm(t.seed, st.id, ps.ch.length), bank = all.filter(i => !order.includes(i));
  return `<p class="dir">Put the word groups in order to make a reply.</p><blockquote class="line">${esc(it[3])}</blockquote>
    <div class="slots${done ? (ok ? ' good' : ' bad') : ''}" aria-label="Your sentence">${ps.given ? `<span class="given">${esc(ps.given)}</span>` : ''}${order.map((ci, k) => `<button class="chip in" data-act="bsout" data-k="${k}" aria-label="Remove ${esc(ps.ch[ci])}"${done ? ' disabled' : ''}>${esc(ps.ch[ci])}</button>`).join('')}${done ? '' : bank.map(() => '<span class="ghost"></span>').join('')}<span class="given">${esc(ps.end)}</span></div>
    ${done ? explain(ok, bsText(it)) : `<div class="wbank" aria-label="Word groups">${all.map(ci => order.includes(ci) ? `<span class="chip used" aria-hidden="true">${esc(ps.ch[ci])}</span>` : `<button class="chip" data-act="bsin" data-c="${ci}">${esc(ps.ch[ci])}</button>`).join('')}</div><p class="mut small">Tap a group to add it. Tap it in the sentence to take it out. ${order.length ? '<button class="link" data-act="bsclear">Clear all</button>' : ''}</p>`}`;
}
function essayView(t, st, it, done) {
  const em = st.k === 'em', v = t.ans[st.id] || '', ini = nm => esc(nm.replace('Dr. ', '')[0]);
  const left = em ? `<p>${esc(it[2])}</p><p><b>Write an email to ${esc(it[3])}. In your email:</b></p><ul>${it[4].map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="mut small">Write as much as you can, in complete sentences.</p>`
    : `<p class="dir">Your class is having an online discussion.</p><div class="post prof"><b><span class="av">${ini(it[2])}</span>${esc(it[2])}</b><p>${esc(it[3])}</p></div>${it[4].map(([nm, s]) => `<div class="post"><b><span class="av">${ini(nm)}</span>${esc(nm)}</b><p>${esc(s)}</p></div>`).join('')}<p class="mut small">Give your opinion, support it, and add something of your own to the discussion. Aim for at least 100 words.</p>`;
  const right = done ? feedbackHtml(st.k, it, v) : `<label for="essay">${em ? 'Your email' : 'Your post'}</label><textarea class="essay" id="essay" data-id="${esc(st.id)}" spellcheck="false" autocapitalize="sentences">${esc(v)}</textarea><div class="wc"><span id="wc">${plural(countWords(v), 'word')}</span>${drill() ? '<span>No time limit here</span>' : `<span class="nokb">Spell-check is off, as in the real test</span>${P().set.hideClock ? '' : `<span class="kb" id="clock2">${mmss(t.time[st.g])}</span>`}`}</div>`;
  return `<div class="split"><div class="src plain" tabindex="0">${left}</div><div>${right}</div></div>`;
}
export function feedbackHtml(k, it, txt, sc) {
  sc = sc || (k === 'em' ? scoreEmail : scoreDisc)(txt, it);
  return `<div class="fscore"><b>${fb(sc.score)}</b><span>of 5, an automatic estimate</span></div><ul class="checks">${sc.checks.map(([ok, s]) => `<li class="${ok ? 'ok' : 'no'}">${ic(ok ? 'check' : 'x', 18)}<span>${esc(s)}</span></li>`).join('')}</ul>${countWords(txt) ? grammarBox(txt) : ''}
    <details><summary>Your response (${plural(countWords(txt), 'word')})</summary><pre>${esc(txt || '(no response)')}</pre></details><details><summary>Model answer</summary><pre>${esc(it[6])}</pre></details>`;
}

/* ---------- speaking ---------- */
let spx = null, spTimer = 0;
export function quiet() { TTS.stop(); clearInterval(spTimer); SR.abort(); if (!drill()) REC.drop(); spx = null; }
const respSecs = (e, st) => e.type === 'lr' ? clamp(Math.round(5 + e.it[4][st.si].split(/\s+/).length * 0.55), 7, 15) : 45;
function spIntro(st) {
  const e = IDX[st.id], lr = e.type === 'lr';
  return `<div class="pane"><h2>${TASK[e.type]}</h2><p class="lead">${esc(e.it[3])}</p><p>${lr ? 'You will hear seven sentences, one at a time. Each plays once. Repeat it exactly as you heard it.' : 'You will hear four questions. Answer each one right away; you have 45 seconds per answer.'}</p><p class="mut">${esc(micNote())}</p><button class="btn pri big" data-act="adv">Begin</button></div>`;
}
function spView(t, st) {
  const e = IDX[st.id], it = e.it, key = stepKey(st), lr = e.type === 'lr', text = it[4][st.si], done = t.ans[key];
  const head = `<p class="dir">${lr ? 'Listen, then repeat the sentence.' : esc(it[3])}</p>`;
  if (done && drill()) return head + spFeedback(lr, text, done) + `<div class="row again"><button class="btn sm" data-act="spsay">${ic('play', 16)}Hear the ${lr ? 'sentence' : 'question'}</button><button class="btn sm" data-act="spredo">${ic('mic', 16)}Try again</button></div>${REC.url ? `<p class="mut small">Your recording. It stays on this device and is gone when you leave the page.</p><audio controls src="${REC.url}"></audio>` : ''}`;
  if (done) return head + `<div class="player"><b>Answer saved</b><button class="btn pri big" data-act="next">${t.steps[t.i + 1] && t.steps[t.i + 1].k === 'finish' ? 'Finish the test' : 'Next'}</button></div>`;
  if (!spx || spx.key !== key) spx = {key, phase: 'ready', left: respSecs(e, st), auto: SR.usable()};
  const s = spx, show = lr ? s.noAudio && ['ask', 'answer', 'rec'].includes(s.phase) : ['ask', 'answer', 'rec', 'rate'].includes(s.phase);
  if (s.noAudio && !s.note) s.note = 'The audio did not play, so read the ' + (lr ? 'sentence' : 'question') + ' instead.';
  let b = '';
  if (s.phase === 'ready') b = `<button class="playbtn" data-act="spplay" aria-label="Play">${ic('play', 40)}</button><div><b>Play the ${lr ? 'sentence' : 'question'}</b><span class="mut">${SR.usable() || REC.usable() ? 'Recording starts right after it.' : 'Then speak until the time is up.'}</span></div>`;
  else if (s.phase === 'playing') b = `${wave}<b>Listen…</b>`;
  else if (s.phase === 'answer') b = `<button class="playbtn rec" data-act="sprec" aria-label="Start recording">${ic('mic', 36)}</button><div><b>Press to start recording</b><span class="mut">You have ${s.left} seconds.</span></div>`;
  else if (s.phase === 'ask') b = `${ic('mic', 36)}<div><b>Allow the microphone</b><span class="mut">Your browser is asking for permission. Recording starts when you allow it.</span></div><button class="btn" data-act="spskip">Go on without recording</button>`;
  else if (s.phase === 'rec') b = `<div class="clock big" id="spclock">${mmss(s.left)}</div><b>${s.auto || s.recording ? '<span class="live-dot"></span>Speak now' : 'Speak now, out loud'}</b>${s.auto ? '<p class="live" id="live"></p>' : ''}<button class="btn" data-act="spstop">I’m done</button>`;
  else if (s.phase === 'wait') b = '<b>Saving your answer…</b>';
  else if (s.phase === 'rate') b = rateHtml(lr, text);
  return `${head}${s.note ? `<p class="warn">${esc(s.note)}</p>` : ''}${show ? `<blockquote class="line">${esc(text)}</blockquote>` : ''}<div class="player ${s.phase}">${b}</div>`;
}
function rateHtml(lr, text) {
  const L = lr ? [[5, 'Word for word, clearly'], [4, 'One small slip'], [3, 'A few words wrong or missing'], [2, 'Only about half of it'], [1, 'A few words only'], [0, 'I didn’t say it']]
    : [[5, 'Full answer with reasons and examples, speaking most of the time'], [4, 'Clear answer with a reason; a few pauses'], [3, 'An answer, but short or with long pauses'], [2, 'Part of an answer; many pauses or errors'], [1, 'Only a few words'], [0, 'No answer']];
  return `${lr ? `<p>The sentence was:</p><blockquote class="line">${esc(text)}</blockquote>` : ''}${REC.url ? `<audio controls src="${REC.url}"></audio>` : ''}<b>How did it go?</b><span class="mut">Your rating sets the level of the next questions.</span><div class="opts rate">${L.map(([v, l]) => `<button class="opt" data-act="sprate" data-v="${v}"><span class="bub">${v}</span><span>${esc(l)}</span></button>`).join('')}</div>`;
}
export function wordsHtml(text, x) { let k = 0; return text.split(/\s+/).map(w => { const n = normW(w).length, ok = x.ok.slice(k, k + n).every(Boolean); k += n; return ok || !n ? esc(w) : `<u class="miss">${esc(w)}</u>`; }).join(' '); }
export function spFeedback(lr, text, a) {
  const x = lr ? scoreLR(text, a) : scoreIV(text, a);
  if (x.mode === 'self') return `<blockquote class="line">${esc(text)}</blockquote><div class="fscore"><b>${x.score}</b><span>of 5, your own rating</span></div>`;
  return `<blockquote class="line">${lr ? wordsHtml(text, x) : esc(text)}</blockquote><div class="fscore"><b>${fb(x.score)}</b><span>of 5, ${lr ? pct(x.acc) + ' of the words matched' : `${x.n} words, about ${x.wpm} a minute, ${plural(x.conn, 'linking word')}`}</span></div><p><span class="mut">The browser heard:</span> “${esc(a.tx)}”</p>${lr ? '<p class="mut small">Underlined words were missing or different. Speech recognition makes mistakes too.</p>' : `<p class="mut small">${esc(TIPS['S.iv'])} Strong answers usually reach 70 to 110 words.</p>`}`;
}
const spRender = () => { const b = $('#spbox'), st = cur(); if (b && st && (st.k === 'lr' || st.k === 'iv')) { if (T().ans[stepKey(st)] && drill()) rerender(); else b.innerHTML = spView(T(), st); } };
/* Safari plays the start signal only if its audio was opened inside a tap, so Play opens it. */
function audio() { try { const c = beep.c || (beep.c = new (window.AudioContext || window.webkitAudioContext)()); if (c.state !== 'running') c.resume(); return c; } catch (e) {} }
function beep() {
  try { const c = audio(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.15, c.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.22); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 0.25); } catch (e) {}
}
async function spRecord() {
  const s = spx; if (!s) return; const key = s.key;
  s.auto = SR.usable(); s.note = s.noAudio ? s.note : '';
  if (REC.usable() && (drill() || !s.auto)) {
    s.phase = 'ask'; const slow = setTimeout(() => { if (spx === s && s.phase === 'ask') spRender(); }, 400);
    s.recording = await Promise.race([REC.start(), new Promise(r => { s.skip = () => r(false); })]);
    clearTimeout(slow); if (spx !== s) { REC.drop(); return; } if (!s.recording) REC.drop();
  }
  s.phase = 'rec';
  if (s.auto) SR.start(() => {
    const r = SR.cur, l = $('#live'); if (!r) return;
    if (l) l.textContent = (r.fin + ' ' + r.part).trim();
    if (r.err && spx && spx.key === key && spx.phase === 'rec' && spx.auto && !(r.fin + r.part).trim()) {
      const blocked = SR.denied; SR.abort(); spx.auto = false;
      spx.note = blocked ? SR.why() + ', or speak aloud and rate yourself.' : 'Speech to text did not work this time. Keep speaking, then rate yourself.'; spRender();
    }
  });
  beep(); spRender(); clearInterval(spTimer);
  spTimer = setInterval(() => {
    if (!spx || spx.phase !== 'rec') { clearInterval(spTimer); return; }
    spx.left -= 1; const c = $('#spclock'); if (c) c.textContent = mmss(spx.left);
    if (spx.left <= 0) { clearInterval(spTimer); spEnd(); }
  }, 1000);
}
async function spEnd() {
  const s = spx, t = T(), st = cur(); if (!s || !t || s.phase !== 'rec') return;
  clearInterval(spTimer); s.phase = 'wait'; spRender();
  const heard = SR.cur, [tx] = await Promise.all([heard ? SR.stop() : '', REC.stop()]);
  if (spx !== s) return;
  if (tx) { spSave({tx, mode: 'web', dur: respSecs(IDX[st.id], st) - Math.max(0, s.left)}); return; }
  if (heard) s.note = SR.denied ? SR.why() + ', or rate yourself.' : 'No speech was picked up, so please rate yourself.';
  s.phase = 'rate'; spRender();
}
function spSave(a) { const t = T(), st = cur(); t.ans[stepKey(st)] = a; if (drill()) t.done[stepKey(st)] = 1; spx = null; keep(true); spRender(); }

/* ---------- moving on ---------- */
function move(i) { const t = T(); if (!t) return; if (drill()) REC.drop(); quiet(); t.i = clamp(i, 0, drill() ? t.steps.length : t.steps.length - 1); keep(true); rerender(); scrollTo(0, 0); }
let ticks = 0;
setInterval(() => {
  if (R.mode !== 'test' || document.visibilityState !== 'visible') return;
  const t = T(), st = cur(); if (!t || !st || !st.g) return;
  const c = $('#clock'), box = c && c.parentElement;
  if (st.g[0] === 'L' && TTS.playing) { if (box) box.classList.add('paused'); return; }
  if (box) box.classList.remove('paused');
  t.time[st.g] -= 1;
  const c2 = $('#clock2'); if (c2) c2.textContent = mmss(t.time[st.g]);
  if (c) { c.textContent = mmss(t.time[st.g]); box.classList.toggle('low', t.time[st.g] <= 60); }
  if (t.time[st.g] <= 0) {
    let last = -1; t.steps.forEach((s, i) => { if (s.g === st.g) last = i; });
    t.time[st.g] = 0; toast('Time is up for this part. Your answers are saved.'); $$('.modal').forEach(m => m.remove()); move(last + 1);
  } else if (++ticks % 5 === 0) keep();
}, 1000);

function playItem(id, slow) {
  const e = IDX[id], t = T(), pl = $('#player');
  if (pl) { pl.innerHTML = `${wave}<b>Playing…</b>`; }
  TTS.speak(e.type === 'car' ? [[e.it[2], e.it[3]]] : e.it[3], ok => {
    if (T() !== t) return;
    if (!t.played[id] || ok === false) t.played[id] = ok === false ? 'tx' : 'done';
    if (ok === false) toast('No sound came out, so here is the text.');
    keep(true); const st = cur(); if (st && st.id === id && (pl || ok === false)) rerender();
  }, slow ? 0.72 : 0);
}
function finishPart(t, st) {
  const left = partSteps(t, st.g).filter(([s]) => !answered(t, s)).length;
  return ask('Finish this part?', (left ? plural(left, 'question has', 'questions have') + ' no answer yet. ' : '') + 'You cannot come back to it.', 'Finish part', 'Keep working');
}
function markDone() { const d = R.d; d.done[stepKey(cur())] = 1; rerender(); const f = $('.fbk, .fscore'); if (f) f.scrollIntoView({block: 'nearest', behavior: 'smooth'}); }
export function endDrill() { const d = R.d; if (!d) return null; quiet(); REC.drop(); const r = finishDrill(P(), d); R.d = null; save(true); return r; }
function drillEnd() {
  const d = R.d, r = endDrill();
  if (!r) return `<div class="pane"><h1>Nothing answered</h1><p>No results were saved.</p><a class="btn pri" href="#practice">Back to practice</a></div>`;
  const miss = Object.keys(P().miss).filter(k => r.ids.includes(k.split('#')[0]) && P().miss[k].lv === 0 && P().miss[k].at === r.at).length;
  return `<div class="pane"><h1>${d.kind === 'review' ? 'Review done' : 'Practice done'}</h1><div class="fscore"><b>${Math.round(r.got / r.of * 100)}%</b><span>of the points in this practice</span></div>
    <ul class="skl">${Object.entries(r.sk).map(([k, [x, n]]) => `<li style="--c:var(--${k[0]})"><span>${SK[k]}</span><span class="pbar"><i style="width:${Math.round(x / n * 100)}%"></i></span><b>${pct(x / n)}</b></li>`).join('')}</ul>
    <p>${miss ? `${plural(miss, 'question')} went to your mistakes and will come back tomorrow.` : 'Nothing new for your mistakes list.'}</p>
    <div class="row">${d.kind !== 'review' ? `<button class="btn pri" data-act="drill" data-k="${d.kind}"${d.sk ? ` data-sk="${d.sk}"` : ''}>Practice more like this</button>` : ''}<a class="btn" href="#home">Go to Home</a></div></div>`;
}

/* ---------- actions ---------- */
export const runActs = {
  adv: () => move(T().i + 1),
  async next() {
    const t = T(), st = cur();
    if ((st.k === 'em' || st.k === 'ad') && t.time[st.g] > 30 && !(await ask('Submit now?', `You still have ${mmss(t.time[st.g])}, and ${plural(countWords(t.ans[st.id]), 'word')} so far.`, 'Submit', 'Keep writing'))) return;
    if (isLast(t) && freeMove(st) && !(await finishPart(t, st))) return;
    if (T() === t && cur() === st) move(t.i + 1);
  },
  back: () => { if (canBack(T())) move(T().i - 1); },
  jump: b => move(+b.dataset.i),
  flag: () => { const t = T(), k = stepKey(cur()); if (t.flag[k]) delete t.flag[k]; else t.flag[k] = 1; keep(); rerender(); },
  hideclock: () => { const p = P(); p.set.hideClock = !p.set.hideClock; p.metaAt = Date.now(); save(); rerender(); },
  exit: () => { quiet(); keep(true); R.go('home'); },
  opt: b => {
    const t = T(), key = b.dataset.key; if (!t) return;
    t.ans[key] = +b.dataset.v; keep();
    if (drill()) { markDone(); return; }
    $$('.opt', b.parentElement).forEach(o => { o.classList.toggle('sel', o === b); o.setAttribute('aria-checked', o === b); });
    const nq = $('.navq .cur'); if (nq) nq.classList.add('fill');
  },
  play: b => playItem(b.dataset.id), playslow: b => playItem(b.dataset.id, true),
  tx: b => { TTS.stop(); T().played[b.dataset.id] = 'tx'; keep(true); rerender(); },
  testaudio: () => TTS.retry().speak([['W', 'This is a sound check.'], ['M', 'If you can hear us clearly, you are ready.']], ok => toast(ok ? 'If you heard two voices, you are ready.' : 'This browser did not play the voice. You will see transcripts instead. Chrome, Edge and Safari usually work.')),
  async miccheck(b) {
    const out = $('#micres'); b.disabled = true; out.textContent = 'Say a short sentence now…';
    if (SR.usable()) { SR.start(() => { const r = SR.cur; if (r && out.isConnected) out.textContent = (r.fin + ' ' + r.part).trim() || (r.err ? '' : 'Listening…'); }); await wait(5000); const err = SR.cur && SR.cur.err, tx = await SR.stop(); if (!out.isConnected) return; out.textContent = tx ? `Works. The browser heard: “${tx}”` : SR.denied ? SR.why() + '. Without it you rate yourself.' : err ? 'Speech to text is not available right now. You can rate yourself instead.' : 'Nothing was picked up. Check which microphone is selected.'; }
    else { const on = await REC.start(); if (on) { await wait(3000); await REC.stop(); } if (!out.isConnected) return; out.innerHTML = on && REC.url ? `Listen back: <audio controls src="${REC.url}"></audio>` : 'The microphone is not available. Allow it for this site in the address bar.'; }
    b.disabled = false;
  },
  bsin: b => { const t = T(), st = cur(), a = t.ans[st.id] || (t.ans[st.id] = []); a.push(+b.dataset.c); keep(); redrawBs(t, st); },
  bsout: b => { const t = T(), st = cur(); (t.ans[st.id] || []).splice(+b.dataset.k, 1); keep(); redrawBs(t, st); },
  bsclear: () => { const t = T(), st = cur(); t.ans[st.id] = []; keep(); redrawBs(t, st); },
  spplay: () => {
    const st = cur(), e = IDX[st.id], s = spx; if (!s) return; s.phase = 'playing'; spRender(); audio();
    TTS.speak([[e.it[2], e.it[4][st.si]]], ok => { if (spx !== s) return; s.noAudio = ok === false; if (SR.usable() || REC.usable() || !s.noAudio) spRecord(); else { s.phase = 'answer'; spRender(); } });
  },
  spsay: () => { const st = cur(), e = IDX[st.id]; TTS.speak([[e.it[2], e.it[4][st.si]]]); },
  spredo: () => { const t = T(), k = stepKey(cur()); TTS.stop(); REC.drop(); delete t.ans[k]; delete t.done[k]; spx = null; rerender(); },
  sprec: () => spRecord(), spstop: () => spEnd(), spskip: () => { if (spx && spx.skip) spx.skip(); },
  sprate: b => spSave({self: +b.dataset.v, mode: 'self'}),
  score: () => { const p = P(), rec = finishTest(p, p.active); p.activeAt = Date.now(); quiet(); save(true); R.go('report-' + rec.n); },
  check: () => {
    const t = T(), st = cur(), a = t.ans[stepKey(st)];
    if (st.k === 'bs' && !answered(t, st)) { toast('Use every word group first.'); return; }
    if ((st.k === 'em' || st.k === 'ad') && countWords(a) < 15) { toast('Write a few sentences first.'); return; }
    markDone();
  },
  dnext: () => move(R.d.i + 1), skip: () => move(R.d.i + 1),
  enddrill: () => { R.d.i = R.d.steps.length; quiet(); rerender(); scrollTo(0, 0); }
};
function redrawBs(t, st) { $('#bsbox').innerHTML = bsView(t, st); const nq = $('.navq .cur'); if (nq) nq.classList.toggle('fill', answered(t, st)); }
export function runInput(el) {
  const t = T(), st = cur(); if (!t || !st) return false;
  if (el.dataset.ct !== undefined) {
    const k = +el.dataset.ct, a = t.ans[st.id] || (t.ans[st.id] = []), v = el.value.replace(/[^A-Za-z]/g, '');
    for (let i = 0; i < k; i++) if (a[i] === undefined) a[i] = '';
    a[k] = v; if (el.value !== v) el.value = v;
    if (v.length >= +el.maxLength) { const nx = $(`[data-ct="${k + 1}"]`); if (nx) nx.focus(); }
  } else if (el.id === 'essay') { t.ans[el.dataset.id] = el.value; $('#wc').textContent = plural(countWords(el.value), 'word'); }
  else if (el.id === 'notes') { t.notes = el.value; t.notesOpen = true; }
  else return false;
  keep(); return true;
}
export function runKey(e) {
  const el = e.target, t = T(), st = cur(); if (!t || !st || e.metaKey || e.ctrlKey || e.altKey || $('.modal')) return;
  if (el.dataset && el.dataset.ct !== undefined) {
    if (e.key === 'Backspace' && !el.value) { const pv = $(`[data-ct="${+el.dataset.ct - 1}"]`); if (pv) { e.preventDefault(); pv.focus(); } }
    if (e.key === 'Enter') { e.preventDefault(); const nx = $(`[data-ct="${+el.dataset.ct + 1}"]`); if (nx) nx.focus(); else press(drill() ? 'check' : 'next'); }
    return;
  }
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === 'AUDIO')) return;
  const k = e.key.toLowerCase(), opts = $$('.opts:not(.rate) .opt:not([disabled])'), n = 'abcd'.indexOf(k) >= 0 ? 'abcd'.indexOf(k) : '1234'.indexOf(k);
  if (n >= 0 && k.length === 1 && opts[n]) { e.preventDefault(); opts[n].focus(); opts[n].click(); }
  else if (k === 'f' && $('[data-act="flag"]')) press('flag');
  else if (k === 'p' && $('#stage [data-act="play"],#stage [data-act="spplay"]')) $('#stage [data-act="play"],#stage [data-act="spplay"]').click();
  else if (k === 'arrowright' && freeMove(st) && !isLast(t)) press('next');
  else if (k === 'arrowleft' && freeMove(st)) press('back');
  else if (k === 'enter' && (el.tagName !== 'BUTTON' && el.tagName !== 'A' && el.tagName !== 'SUMMARY' || el.classList.contains('opt'))) { e.preventDefault(); press(drill() ? ($('[data-act="dnext"]') ? 'dnext' : 'check') : $('.runnav [data-act="next"]') ? 'next' : 'adv'); }
}
const press = a => { const b = $(`.runnav [data-act="${a}"]`) || $(`#stage [data-act="${a}"]`); if (b && !b.disabled) b.click(); };
