/* Every screen except the running test and the word round. */
import { esc, fb, half, pct, dstr, plural, dayKey, daysBetween, ctest, okBlank, bsParse, bsOk, bsText } from './util.js';
import { IDX, qsOf, secOfType, SEC, SECS, SK, SKORDER, TASK, TIPS, GNAME, SECT, cefr, t120, lvName } from './bank.js';
import { TESTS, plan, mast, weakest, pace, streak, missDue, missOpen, missDone, skillOfKey, wordsDue, wordsNew, drillFor, scoreLR, scoreIV } from './engine.js';
import { P, S, hasProgress } from './store.js';
import { cloud, hasPassword } from './cloud.js';
import { TTS } from './audio.js';
import { $, ic, mark, googleG, meter, bar, secName, heatmap, drawChart } from './ui.js';
import { passageHtml, scriptHtml, ctHtml, feedbackHtml, spFeedback } from './runner.js';

const GOALS = [3.5, 4, 4.5, 5, 5.5, 6];
const goalOpts = v => GOALS.map(g => `<option value="${g}"${g === v ? ' selected' : ''}>Band ${fb(g)} (${cefr(g)}, old score ${t120(g)})</option>`).join('');
const sk = k => `${SK[k]} (${SEC[k[0]]})`;

/* ---------- landing ---------- */
const PARTS = [['R', 30, 'About 50 questions: missing letters, everyday texts, academic passages'], ['L', 29, 'About 42 questions: quick replies, conversations, announcements, talks'], ['W', 23, 'Ten sentences to build, one email, one class discussion'], ['S', 8, 'Seven sentences to repeat, four interview questions']];
let sample = null;
const SAMPLE = [['very common', 'That does not fit “I’m afraid”.'], ['not possible', ''], ['worth discussing', 'It means the opposite: there is nothing to discuss.'], ['not important', 'The allergy makes it important.']];
export function vLanding(app) {
  const guests = Object.values(S.profiles).filter(p => p.kind !== 'acct').sort((a, b) => b.touched - a.touched);
  app.innerHTML = `<div class="page wide land">
    <section class="hero"><div>
      <h1>Ten full practice tests for the new TOEFL iBT</h1>
      <p class="lead">Each test is built from your last results: the level moves with you, and the texts lean toward the skills you miss. Free, and scored on the 1–6 band scale.</p>
      <div class="row">${cloud.on ? '<a class="btn pri big" href="#signup">Create a free account</a><a class="btn big" href="#start">Start without one</a>' : '<a class="btn pri big" href="#start">Start practicing</a>'}</div>
      ${guests.length ? `<div class="back"><h2>Continue on this device</h2>${guests.map(p => `<button class="who" data-act="open" data-uid="${esc(p.uid)}"><b>${esc(p.name)}</b><span>${p.tests.length ? plural(p.tests.length, 'test') + ' done' : 'No tests yet'}${p.active ? ', test ' + p.active.n + ' in progress' : ''}</span><code>${esc(p.uid)}</code>${ic('right', 18)}</button>`).join('')}</div>` : ''}
    </div>
    <div class="tryit" id="tryit">${sampleHtml()}</div></section>
    <section><h2>One test takes about 90 minutes</h2><p class="mut">The four sections of the current test, in the same order.</p>
      <ol class="parts">${PARTS.map(([s, m, d]) => `<li style="--m:${m};--c:var(--${s})"><h3>${SEC[s]}</h3><span class="tm"><i></i><b>${m} min</b></span><p>${d}</p></li>`).join('')}</ol></section>
    <section class="cols"><div><h2>What you get back</h2><p>A band for every section, the right answer to every question with the reason, and notes on your writing and speaking. Missed questions go into a list and return after 1, 3, 7, 16 and 35 days until they stick.</p>
      <ul class="ticks"><li>Reading and Listening get harder or easier halfway, as in the real test</li><li>Drills for all 12 task types and 16 skills, with feedback after each answer</li><li>More than 300 academic words, practiced a few minutes a day</li><li>Works on your phone, and offline after the first visit</li></ul></div>
      <figure class="box ex"><figcaption>Example report</figcaption><div class="ov"><b>4.5</b><span>overall band</span></div>${[['R', 5], ['L', 4.5], ['W', 4], ['S', 4.5]].map(([s, v]) => `<div class="mrow"><span>${SEC[s]}</span>${meter(v, s)}<b>${fb(v)}</b></div>`).join('')}</figure></section>
    <section class="faq"><h2>Questions</h2>
      <details><summary>Are these official questions?</summary><p>No. Every question was written for this site, in the style of the test format used since January 21, 2026. Band Six is not connected with ETS, the company that makes the TOEFL.</p></details>
      <details><summary>How exact are the scores?</summary><p>Reading, Listening and sentence building are marked right or wrong and turned into a band from the difficulty of the questions you got right. Writing and speaking are scored by rules that look at length, task points, linking words and common errors. Use them to see whether you are improving. They cannot promise your official score.</p></details>
      <details><summary>Where is my progress kept?</summary><p>${cloud.on ? 'With an account, it is stored online and follows you to every device. Without one, it stays in this browser only.' : 'In this browser. You can save a backup file and open it on another device.'} <a href="#privacy">What is stored</a></p></details>
      <details><summary>What do I need?</summary><p>A current browser with sound. To have speaking answers scored, use Chrome or Edge on a computer and allow the microphone. In other browsers you listen back and rate yourself.</p></details></section></div>`;
}
function sampleHtml() {
  const done = sample !== null, ok = sample === 1;
  return `<p class="dir">Try a question</p><p class="cpara">One of my housemates is allergic to cats, so pets are <mark>out of the question</mark>, I’m afraid.</p><p class="q">The phrase “out of the question” is closest in meaning to</p>
    <div class="opts">${SAMPLE.map(([t], i) => `<button class="opt${done ? (i === 1 ? ' right' : sample === i ? ' wrong' : ' dim') : ''}" data-act="sample" data-v="${i}"${done ? ' disabled' : ''}><span class="bub">${done && i === 1 ? ic('check', 18) : done && sample === i ? ic('x', 18) : 'ABCD'[i]}</span><span>${t}</span></button>`).join('')}</div>
    ${done ? `<div class="fbk ${ok ? 'good' : 'bad'}" role="status"><b>${ok ? 'Correct' : 'Not quite'}</b><span>${ok ? 'The allergy means pets cannot come.' : SAMPLE[sample][1] + ' In your own list, this question would come back tomorrow.'}</span></div>` : ''}`;
}
export function vStart(app) {
  /* On an iPhone, an app on the Home Screen has storage of its own: progress made in Safari does not show up in it. */
  const own = navigator.standalone === true, fresh = own && !Object.keys(S.profiles).length;
  app.innerHTML = `<div class="page slimp"><h1>Start without an account</h1><p>Your progress is saved in this ${own ? 'app' : 'browser'} under your name and a short ID.${cloud.on ? ' You can turn it into an account later and keep everything.' : ''}</p>
    ${fresh ? `<div class="note"><span><b>Practiced in Safari before?</b> This app keeps its own progress. ${cloud.on ? 'Create an account in Safari, then sign in here to have it in both.' : 'To bring yours along, open the site in Safari, choose “Copy as a code” in Settings, and paste the code here.'}</span>${cloud.on ? '<a class="btn sm" href="#signin">Sign in</a>' : '<button class="btn sm" data-act="restore">Paste the code</button>'}</div>` : ''}
    <form id="f-start" class="box form" autocomplete="off"><label for="gname">Your name</label><input id="gname" maxlength="40" required autocomplete="given-name"><button class="btn pri big" type="submit">Continue</button></form>
    ${fresh && !cloud.on ? '' : '<p class="mut">Have a backup file or code? <button class="link" data-act="restore">Restore your progress</button></p>'}</div>`;
}

/* ---------- account forms ---------- */
export function vAuth(app, kind) {
  const cur = P(), g = cur && cur.kind !== 'acct' && hasProgress(cur);
  const google = cloud.google ? `<button type="button" class="btn big gbtn" data-act="google">${googleG}Continue with Google</button><p class="or"><span>or use your email</span></p>` : '';
  const pw = (id, auto, label) => `<label for="${id}">${label}</label><div class="pw"><input id="${id}" type="password" autocomplete="${auto}" required${auto === 'new-password' ? ' minlength="8" aria-describedby="pwh"' : ''}><button type="button" class="icb" data-act="showpw" data-for="${id}" aria-label="Show the password">${ic('eye')}</button></div>${auto === 'new-password' ? '<p class="mut small" id="pwh">At least 8 characters.</p>' : ''}`;
  const F = {
    signin: ['Sign in', `${google}<form id="f-signin"><label for="em">Email</label><input id="em" type="email" autocomplete="email" required value="${cur && cur.kind === 'acct' ? esc(cur.email) : ''}">${pw('pw', 'current-password', 'Password')}<p class="err" id="ferr" role="alert"></p><button class="btn pri big" type="submit">Sign in</button></form><p class="fgt"><a href="#reset">Forgot your password?</a></p>`, 'New here? <a href="#signup">Create a free account</a>'],
    signup: ['Create your account', `${google}<form id="f-signup"><label for="nm">Your name</label><input id="nm" maxlength="40" autocomplete="name" required value="${cur && cur.kind !== 'acct' ? esc(cur.name) : ''}"><label for="em">Email</label><input id="em" type="email" autocomplete="email" required>${pw('pw', 'new-password', 'Password')}<p class="err" id="ferr" role="alert"></p><button class="btn pri big" type="submit">Create account</button></form><p class="mut small">We store your name, your email and your practice results. <a href="#privacy">Details</a></p>`, 'Already have an account? <a href="#signin">Sign in</a>'],
    reset: ['Reset your password', `<form id="f-reset"><label for="em">Email</label><input id="em" type="email" autocomplete="email" required><p class="err" id="ferr" role="alert"></p><button class="btn pri big" type="submit">Send the reset link</button></form>`, '<a href="#signin">Back to sign in</a>']}[kind];
  app.innerHTML = `<div class="page slimp"><h1>${F[0]}</h1>${g ? `<p class="note">${ic('cloud')}<span>The progress of ${esc(cur.name)} in this browser will be added to your account.</span></p>` : ''}<div class="box form">${F[1]}</div><p>${F[2]}</p></div>`;
}
export function vWelcome(app) {
  const p = P();
  app.innerHTML = `<div class="page slimp"><h1>Welcome, ${esc(p.name)}</h1><p>Two things help plan your practice. You can change both later in Settings.</p>
    <form id="f-welcome" class="box form"><label for="goal">Which band do you need?</label><select id="goal">${goalOpts(p.goal)}</select><label for="exam">When is your exam? (optional)</label><input id="exam" type="date"${p.exam ? '' : ' class="nodate"'} min="${dayKey()}" value="${p.exam || ''}"><button class="btn pri big" type="submit">Continue</button></form>
    ${p.kind === 'guest' ? `<p class="mut">Your ID on this device is <code>${esc(p.uid)}</code>.</p>` : ''}</div>`;
}

/* ---------- home ---------- */
export function track(p) {
  const t = p.active, n = Math.max(TESTS, p.tests.length + (t ? 1 : 0));
  return `<ol class="track" aria-label="Your ten tests">${Array.from({length: n}, (_, i) => { const r = p.tests[i], c = r ? 'fill' : i === p.tests.length ? 'cur' : ''; const inner = `<span class="bub ${c}">${i + 1}</span><small>${r ? fb(r.bands.overall) : t && i === p.tests.length ? 'now' : ''}</small>`; return `<li>${r ? `<a href="#report-${i + 1}" aria-label="Test ${i + 1}, band ${fb(r.bands.overall)}">${inner}</a>` : `<span aria-label="Test ${i + 1}${i === p.tests.length ? ', next' : ''}">${inner}</span>`}</li>`; }).join('')}</ol>`;
}
function nextStep(p) {
  const t = p.active, pl = plan(p);
  if (t) {
    const st = t.steps[t.i], where = st.g ? GNAME[st.g] : st.s ? SEC[st.s] : st.k === 'finish' ? 'the last screen' : 'Speaking';
    return [`Test ${t.n} is waiting for you`, `You stopped at ${where}. ${Object.keys(t.ans).length ? 'Your answers are saved.' : ''}`, `<a class="btn pri big" href="#test">Continue test ${t.n}</a><button class="link" data-act="discard">Start it over</button>`];
  }
  if (pl.n === 1) return ['Start with test 1', 'It begins in the middle and finds your level. Every later test is built from your results.', '<button class="btn pri big" data-act="start">Start test 1</button><span class="mut">About 90 minutes. You can stop and continue later.</span>'];
  const f = pl.focus.filter(k => 'RL'.includes(k[0]) && k !== 'R.w' && k !== 'L.r'), [a, b] = [lvName(pl.lv.R), lvName(pl.lv.L)], lv = a === b ? `Reading and Listening start at ${a} level.` : `Reading starts at ${a} level, Listening at ${b} level.`;
  const by = s => f.filter(k => k[0] === s).map(k => k === 'L.f' ? 'speaker purpose' : k === 'R.p' ? 'purpose' : SK[k].toLowerCase()).join(' and '), x = by('R'), y = by('L');
  const lean = x && y ? ` The texts lean toward ${x}, the recordings toward ${y}.` : x ? ` The texts lean toward ${x}.` : y ? ` The recordings lean toward ${y}.` : '';
  if (pl.n > TESTS) return ['All ten tests done', 'You can keep going. Extra tests use the questions you saw longest ago.', `<button class="btn big" data-act="start">Start test ${pl.n}</button>`];
  return [`Test ${pl.n} is ready`, lv + lean, `<button class="btn pri big" data-act="start">Start test ${pl.n}</button><span class="mut">About 90 minutes. You can stop and continue later.</span>`];
}
function todos(p) {
  const today = dayKey(), L = [], due = missDue(p).length, reviewed = Object.values(p.miss).some(m => dayKey(m.at) === today && m.lv > 0);
  if (due) L.push([0, `Review ${plural(due, 'mistake')}`, 'They are due today.', '<button class="btn sm" data-act="review">Review</button>']);
  else if (missOpen(p).length || reviewed) L.push([reviewed, 'Mistakes', reviewed ? 'Reviewed for today.' : 'None are due today.', '']);
  const wn = Object.values(p.words).filter(m => dayKey(m.at) === today).length, wd = wordsDue(p).length;
  L.push([wn >= 10, wd ? `Review ${plural(wd, 'word')}` : wordsNew(p).length ? 'Learn ten words' : 'Words', wn ? plural(wn, 'word') + ' practiced today.' : 'About four minutes.', `<a class="btn sm" href="#words">${wn >= 10 ? 'More' : 'Start'}</a>`]);
  const dn = p.drills.filter(d => dayKey(d.at) === today && d.kind !== 'review').length, w = weakest(p, 1)[0], d = w ? drillFor(w) : {kind: 'mix'};
  L.push([dn > 0, w ? `Practice: ${SK[w].toLowerCase()} in ${SEC[w[0]]}` : 'Quick mix', dn ? plural(dn, 'practice set') + ' done today.' : w ? `Your lowest skill right now, ${pct(mast(p, w))}.` : 'Eight or so questions from three task types.', `<button class="btn sm" data-act="drill" data-k="${d.kind}"${d.sk ? ` data-sk="${d.sk}"` : ''}>${dn ? 'More' : 'Start'}</button>`]);
  return `<ul class="todo">${L.map(([ok, t, s, b]) => `<li class="${ok ? 'done' : ''}"><span class="bub ${ok ? 'fill' : ''}">${ok ? ic('check', 18) : ''}</span><div><b>${esc(t)}</b><span>${esc(s)}</span></div>${b}</li>`).join('')}</ul>`;
}
function examLine(p) {
  const x = pace(p); if (!x || x.days < 0) return `<p class="exam">${ic('clock', 18)}<span>${x ? 'Your exam date has passed. ' : ''}<a href="#settings">${x ? 'Set a new date' : 'Add your exam date'}</a> to see how to spread the tests.</span></p>`;
  return `<p class="exam">${ic('clock', 18)}<span><b>${x.days === 0 ? 'Your exam is today. Good luck!' : plural(x.days, 'day') + ' until your exam.'}</b> ${x.days && x.left ? (x.every ? `${plural(x.left, 'test')} left: about one every ${x.every === 1 ? 'day' : x.every + ' days'}.` : '') : x.days ? 'All ten tests done. Keep up the daily practice.' : ''}</span></p>`;
}
export function levels(p, r) {
  return `<div class="ov"><b>${fb(r.bands.overall)}</b><span>overall band<br>level ${cefr(r.bands.overall)}, about ${t120(r.bands.overall)} on the old scale</span></div>${SECS.map(s => `<div class="mrow"><span>${SEC[s]}</span>${meter(r.bands[s], s, p.goal)}<b>${fb(r.bands[s])}</b></div>`).join('')}<p class="mut small"><i class="gm"></i>Your goal: band ${fb(p.goal)}</p>`;
}
export function vHome(app) {
  const p = P(), last = p.tests[p.tests.length - 1], [h, d, b] = nextStep(p), sr = streak(p), n = Object.keys(p.act).length;
  app.innerHTML = `<div class="page"><div id="notices"></div>
    <section class="next"><div><h1>${h}</h1><p>${esc(d)}</p><div class="row">${b}</div></div>${track(p)}</section>
    <div class="cols"><section><h2>Today</h2>${todos(p)}${examLine(p)}</section>
      <section><h2>${last ? 'After test ' + last.n : 'Your level'}</h2>${last ? levels(p, last) : `<div class="empty">${meter(0, null, p.goal)}<p>Test 1 shows your band in each section. Your goal is band ${fb(p.goal)}.</p></div>`}</section></div>
    ${p.tests.length > 1 ? `<section><h2>Bands so far</h2><div class="chart" id="chart"><svg role="img" aria-label="Line chart of your bands in each test"></svg><div class="tip" hidden></div></div><details class="tbl"><summary>Show as a table</summary>${bandTable(p)}</details></section>` : ''}
    ${n ? `<section><h2>Practice days</h2><p class="mut">${sr > 1 ? sr + ' days in a row. ' : ''}${plural(n, 'day')} in total.</p>${heatmap(p.act)}</section>` : ''}</div>`;
  if (p.tests.length > 1) drawChart($('#chart'), p.tests, p.goal);
  live();
}
/* The parts of a page that depend on the connection. They are redrawn in place when the sign-in changes. */
export function live() {
  const p = P(); if (!p) return;
  [['notices', notices], ['acct', acctHtml]].forEach(([id, f]) => { const e = document.getElementById(id), h = e ? f(p) : ''; if (e && e.last !== h) { e.last = h; e.innerHTML = h; } });
  const s = $('#syncline'); if (s) s.textContent = syncText();
}
function notices(p) {
  let h = '';
  if (!S.ok) h += `<p class="note bad">${ic('x')}<span>This browser is not saving data, perhaps because of private mode or full storage. Copy your backup code in Settings before you leave.</span></p>`;
  if (p.kind === 'acct' && cloud.user && !cloud.user.emailVerified && hasPassword()) h += `<p class="note">${ic('note')}<span>Please confirm your email: open the link we sent to ${esc(p.email)}. It lets you reset your password if you forget it.</span><button class="btn sm" data-act="verify">Send again</button></p>`;
  if (p.kind === 'acct' && cloud.state === 'out') h += `<p class="note">${ic('cloudoff')}<span>You are signed out. New results stay on this device until you sign in again.</span><a class="btn sm" href="#signin">Sign in</a></p>`;
  if (p.kind !== 'acct' && cloud.on && hasProgress(p)) h += `<p class="note">${ic('cloud')}<span>Your progress is saved in this browser only.</span><a class="btn sm" href="#signup">Create an account to keep it</a></p>`;
  return h;
}
const bandTable = p => `<table><thead><tr><th>Test</th><th>Date</th><th>Overall</th>${SECS.map(s => `<th>${SEC[s]}</th>`).join('')}</tr></thead><tbody>${p.tests.map(r => `<tr><td>${r.n}</td><td>${esc(dstr(r.date))}</td><td><b>${fb(r.bands.overall)}</b></td>${SECS.map(s => `<td>${fb(r.bands[s])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

/* ---------- tests ---------- */
export function vTests(app) {
  const p = P(), [h, d, b] = nextStep(p), n = p.tests.length;
  app.innerHTML = `<div class="page"><header class="ph"><div><h1>Tests</h1><p>Ten full tests. Each one is put together when you start it, from your results so far.</p></div></header>
    <section class="next slim"><div><h2>${h}</h2><p>${esc(d)}</p></div><div class="row">${b}</div></section>
    <section><ol class="tlist">${p.tests.slice().reverse().map(r => `<li><a href="#report-${r.n}"><span class="bub fill">${r.n}</span><div><b>Band ${fb(r.bands.overall)}</b><span>${esc(dstr(r.date))}</span></div><div class="mini">${SECS.map(s => `<span title="${SEC[s]}"><small>${SEC[s]}</small>${meter(r.bands[s], s)}</span>`).join('')}</div><span class="go">Report ${ic('right', 18)}</span></a></li>`).join('')}</ol>
    ${n < TESTS ? `<p class="mut">${n ? plural(TESTS - n, 'test') + ' to go.' : 'Your reports will be listed here.'}</p>` : ''}</section></div>`;
}

/* ---------- practice ---------- */
const DESC = {ct: 'One paragraph, ten words', dl: 'One notice, email or chat', ap: 'One academic text', car: 'Eight short exchanges', cv: 'One conversation', an: 'One announcement', tk: 'One short talk', bs: 'Eight sentences', em: 'One email, with feedback', ad: 'One post, with feedback', lr: 'Seven sentences to repeat', iv: 'Four questions to answer'};
export function vPractice(app) {
  const p = P(), w = weakest(p, 3);
  app.innerHTML = `<div class="page"><header class="ph"><div><h1>Practice</h1><p>Short sets with feedback after every answer. They use their own questions and ones from tests you finished, so your next tests stay new.</p></div><button class="btn" data-act="drill" data-k="mix">Quick mix, about 5 minutes</button></header>
    ${w.length ? `<section><h2>Your lowest skills</h2><ul class="skl act">${w.map(k => skillRow(p, k, true)).join('')}</ul></section>` : ''}
    <section><h2>By task</h2><div class="tasks">${SECS.map(s => `<div><h3>${secName(s)}</h3><ul>${Object.keys(TASK).filter(t => secOfType(t) === s).map(t => `<li><button data-act="drill" data-k="${t}"><b>${TASK[t]}</b><span>${DESC[t]}</span>${ic('right', 18)}</button></li>`).join('')}</ul></div>`).join('')}</div></section>
    <section><h2>By skill</h2><div class="cols">${SECS.map(s => `<div><h3>${secName(s)}</h3><ul class="skl act">${SKORDER.filter(k => k[0] === s).map(k => skillRow(p, k)).join('')}</ul></div>`).join('')}</div></section></div>`;
}
function skillRow(p, k, full) { const v = p.mast[k] ? p.mast[k].m : null, d = drillFor(k); return `<li style="--c:var(--${k[0]})"><span>${full ? `${SK[k]} <span class="mut">in ${SEC[k[0]]}</span>` : SK[k]}</span>${bar(v, k[0])}<b>${v == null ? 'new' : pct(v)}</b><button class="btn sm" data-act="drill" data-k="${d.kind}"${d.sk ? ` data-sk="${d.sk}"` : ''} aria-label="Practice ${esc(sk(k))}">Practice</button></li>`; }

/* ---------- mistakes ---------- */
function keyView(k) {
  const [id, qi] = k.split('#'), e = IDX[id], it = e.it;
  if (e.type === 'ct') return ['Complete the Words: ' + it[2].split(/[.!?]/)[0] + '.', ctHtml(it, ctest(it[2]).blanks.map(b => b.miss), true)];
  if (e.type === 'bs') return [it[3], `<p class="ok"><b>${esc(bsText(it))}</b></p>`];
  if (e.type === 'car') return ['“' + it[3] + '”', `<p class="ok"><b>${esc(it[4][0])}</b></p><p>${esc(it[5])}</p>`];
  const q = qsOf(id)[+qi]; return [q[1], `<p class="ok"><b>${esc(q[2][0])}</b></p><p>${esc(q[3])}</p><details><summary>${secOfType(e.type) === 'R' ? 'Show the text' : 'Show the transcript'}</summary>${secOfType(e.type) === 'R' ? passageHtml(e, q[4]) : scriptHtml(it)}</details>`];
}
let allOf = '';
export function vMistakes(app, more) {
  allOf = more || '';
  const p = P(), due = missDue(p), open = missOpen(p), done = missDone(p).length, today = dayKey();
  const when = k => { const d = daysBetween(today, p.miss[k].due); return d <= 0 ? 'due today' : d === 1 ? 'tomorrow' : 'in ' + d + ' days'; };
  app.innerHTML = `<div class="page"><header class="ph"><div><h1>Mistakes</h1><p>Every question you miss, in tests and in practice, comes back after 1 day. Get it right and it waits 3, 7, 16, then 35 days.</p></div></header>
    ${open.length || done ? `<section class="next slim"><div><h2>${due.length ? plural(due.length, 'question') + ' due today' : 'Nothing due today'}</h2><p>${open.length} open, ${done} learned.</p></div>${due.length ? `<button class="btn pri big" data-act="review">Review ${due.length > 20 ? 'the first 20' : 'now'}</button>` : ''}</section>` : '<section class="empty"><p>No mistakes yet. Questions you miss will be collected here.</p><a class="btn" href="#practice">Go to Practice</a></section>'}
    ${SECS.slice(0, 3).map(s => { const l = open.filter(k => skillOfKey(k)[0] === s).sort((a, b) => p.miss[a].due < p.miss[b].due ? -1 : 1); return l.length ? `<section><h2>${secName(s)} <span class="mut">${l.length}</span></h2><div class="mlist">${l.slice(0, allOf.includes(s) ? 999 : 12).map(k => { const [t, h] = keyView(k); return `<details><summary><span>${esc(t)}</span><small>${SK[skillOfKey(k)]}, ${when(k)}</small></summary><div>${h}</div></details>`; }).join('')}</div>${l.length > 12 && !allOf.includes(s) ? `<button class="btn sm more" data-act="allmiss" data-s="${s}">Show all ${l.length}</button>` : ''}</section>` : ''; }).join('')}</div>`;
}

/* ---------- report ---------- */
function headline(p, r) {
  const prev = p.tests[r.n - 2], by = SECS.slice().sort((a, b) => r.bands[b] - r.bands[a]), top = r.bands[by[0]], low = r.bands[by[3]];
  const a = top === low ? 'All four sections are at the same band.' : `${SEC[by[0]]} was your strongest section, ${SEC[by[3]]} your weakest.`;
  if (!prev) return a;
  const d = r.bands.overall - prev.bands.overall;
  return (d > 0 ? `Up ${fb(d)} from test ${prev.n}. ` : d < 0 ? `Down ${fb(-d)} from test ${prev.n}. ` : `The same overall band as test ${prev.n}. `) + a;
}
export function vReport(app, n) {
  const p = P(), r = p.tests[n - 1], b = r.bands, latest = n === p.tests.length, rt = s => r.route && r.route[s] ? (r.route[s].path === 'upper' ? ', harder part 2' : ', easier part 2') : '';
  const det = {R: `${r.raw.R[0]} of ${r.raw.R[1]} right${rt('R')}`, L: `${r.raw.L[0]} of ${r.raw.L[1]} right${rt('L')}`, W: `Sentences ${r.raw.B[0]} of ${r.raw.B[1]}, email ${fb(r.em.score)} of 5, discussion ${fb(r.ad.score)} of 5`, S: `Repeat ${r.raw.lr.toFixed(1)} of 5, interview ${r.raw.iv.toFixed(1)} of 5, ${r.speech === 'auto' ? 'scored from your speech' : 'rated by you'}`};
  const low = Object.entries(r.sk).filter(([k, x]) => SK[k] && x[1] && x[0] / x[1] < 0.85).sort((x, y) => x[1][0] / x[1][1] - y[1][0] / y[1][1]).slice(0, 3);
  app.innerHTML = `<div class="page rep"><header class="ph"><div><h1>Test ${n} report</h1><p>${esc(dstr(r.date))}. ${esc(headline(p, r))}</p></div><div class="row noprint">${n > 1 ? `<a class="btn sm" href="#report-${n - 1}">${ic('left', 16)}Test ${n - 1}</a>` : ''}${latest ? '' : `<a class="btn sm" href="#report-${n + 1}">Test ${n + 1}${ic('right', 16)}</a>`}<button class="btn sm" data-act="print">${ic('print', 16)}Print or save PDF</button></div></header>
    <section class="bands"><div class="ov"><b>${fb(b.overall)}</b><span>overall band<br>level ${cefr(b.overall)}, about ${t120(b.overall)} on the old 0–120 scale</span></div>
      <div class="secs">${SECS.map(s => `<div><h2>${secName(s)}</h2><b class="num">${fb(b[s])}</b>${meter(b[s], s, p.goal)}<p>${cefr(b[s])}, about ${SECT[s][half(b[s])]} of 30<br><span class="mut">${esc(det[s])}</span></p></div>`).join('')}</div></section>
    <div class="cols"><section><h2>Skills in this test</h2>${SECS.map(s => `<h3>${secName(s)}</h3><ul class="skl">${SKORDER.filter(k => k[0] === s && r.sk[k]).map(k => { const v = r.sk[k][0] / r.sk[k][1]; return `<li style="--c:var(--${s})"><span>${SK[k]}</span>${bar(v, s)}<b>${pct(v)}</b></li>`; }).join('')}</ul>`).join('')}</section>
      <section><h2>What to work on</h2>${low.length ? low.map(([k, [x, m]]) => { const d = drillFor(k); return `<div class="tipbox"><h3>${esc(sk(k))}, ${pct(x / m)}</h3><p>${esc(TIPS[k])}</p><button class="btn sm noprint" data-act="drill" data-k="${d.kind}"${d.sk ? ` data-sk="${d.sk}"` : ''}>Practice this</button></div>`; }).join('') : '<p>No weak skill in this test. Take the next one.</p>'}
      ${latest ? `<p class="noprint"><a class="btn pri" href="#home">${p.active ? 'Go to Home' : `Go on to test ${plan(p).n}`}</a></p>` : ''}</section></div>
    <section><h2>Writing</h2><p class="mut">An automatic estimate from 0 to 5. It checks length, task points, organization, linking words and common errors, not every grammar point. Compare your text with the model.</p><div class="cols">${['em', 'ad'].map(k => { const st = r.steps.find(s => s.k === k); if (!st) return ''; const it = IDX[st.id].it; return `<div class="box"><h3>${TASK[k]}</h3><p class="mut small">${esc(k === 'em' ? it[2] : it[3])}</p>${feedbackHtml(k, it, r.ans[st.id] || '', r[k])}</div>`; }).join('')}</div></section>
    <section><h2>Speaking</h2><div class="cols">${['lr', 'iv'].map(k => { const l = r.steps.filter(s => s.k === k); return l.length ? `<div class="box"><h3>${TASK[k]}</h3>${l.map(s => { const t = IDX[s.id].it[4][s.si], a = r.ans[s.id + '#' + s.si]; const x = (k === 'lr' ? scoreLR : scoreIV)(t, a); return `<details><summary>${esc(t)} <span class="mut">${fb(x.score)} of 5</span></summary>${a ? spFeedback(k === 'lr', t, a) : '<p>No answer.</p>'}</details>`; }).join('')}</div>` : ''; }).join('')}</div></section>
    <section><h2>Every answer</h2>${review(r)}</section></div>`;
}
function review(r) {
  const out = {R: [], L: [], W: []}, shown = new Set(), n = {R: 0, L: 0, W: 0}, m = ok => `<span class="bub sm ${ok ? 'ok' : 'no'}">${ic(ok ? 'check' : 'x', 14)}</span>`;
  r.steps.forEach(st => {
    const e = st.id && IDX[st.id]; if (!e) return; const it = e.it, s = secOfType(e.type);
    if (st.k === 'ct') { const a = r.ans[st.id] || [], bl = ctest(it[2]).blanks, ok = bl.filter((b, j) => okBlank(a[j], b)).length; n.R += 10; out.R.push(`<div class="rv"><div><b>Complete the Words, ${ok} of 10</b>${ctHtml(it, a, true)}</div></div>`); }
    else if (st.k === 'q' || st.k === 'car') {
      const key = st.k === 'q' ? st.id + '#' + st.qi : st.id, q = st.k === 'q' ? qsOf(st.id)[st.qi] : ['r', '“' + it[3] + '”', it[4], it[5]], a = r.ans[key], ok = a === 0; n[s]++;
      if (st.k === 'q' && !shown.has(st.id)) { shown.add(st.id); out[s].push(`<details class="srcd"><summary>${esc(s === 'L' ? 'Transcript: ' + it[2].replace(/^Listen to /, '') : e.type === 'dl' ? it[3] : it[2])}</summary>${s === 'L' ? scriptHtml(it) : passageHtml(e)}</details>`); }
      out[s].push(`<div class="rv">${m(ok)}<div><b>${esc(q[1])}</b><br>${ok ? '' : a == null ? '<span class="no">No answer.</span> ' : `<span class="no">You chose:</span> ${esc(q[2][a])}<br>`}<span class="ok">Answer:</span> ${esc(q[2][0])}<br><span class="mut small">${esc(q[3])}</span></div></div>`);
    } else if (st.k === 'bs') {
      const ps = bsParse(it[4]), a = r.ans[st.id], ok = bsOk(it, a); n.W++;
      out.W.push(`<div class="rv">${m(ok)}<div><b>“${esc(it[3])}”</b><br>${ok ? '' : `<span class="no">Yours:</span> ${esc(a && a.length ? [ps.given, ...a.map(i => ps.ch[i])].filter(Boolean).join(' ') + ps.end : 'no answer')}<br>`}<span class="ok">Answer:</span> ${esc(bsText(it))}</div></div>`);
    }
  });
  return [['R', 'Reading'], ['L', 'Listening'], ['W', 'Build a Sentence']].map(([k, l]) => out[k].length ? `<details class="big"><summary>${l} <span class="mut">${plural(n[k], 'item')}</span></summary>${out[k].join('')}</details>` : '').join('');
}

/* ---------- settings ---------- */
function acctHtml(p) {
  if (p.kind !== 'acct') return `<h2>Account</h2><p>You are practicing as a guest with ID <code>${esc(p.uid)}</code>. An account keeps your progress online and on all your devices.</p><div class="row"><a class="btn pri" href="#signup">Create an account</a><a class="btn" href="#signin">Sign in</a></div>`;
  if (cloud.state === 'out') return `<h2>Account</h2><p>You are signed out of <b>${esc(p.email)}</b>. New results stay on this device until you sign in again.</p><div class="row"><a class="btn pri" href="#signin">Sign in</a><button class="btn danger" data-act="forget">Remove from this browser</button></div>`;
  const pw = cloud.user && hasPassword();
  return `<h2>Account</h2><p>Signed in as <b>${esc(p.email)}</b>${pw ? (cloud.user.emailVerified ? ', confirmed' : ', not confirmed yet') : ''}. <span id="syncline"></span></p><div class="row"><button class="btn" data-act="syncnow">${ic('cloud', 18)}Sync now</button>${pw ? '<button class="btn" data-act="changepw">Change password</button>' : ''}<button class="btn" data-act="signout">Sign out</button>${cloud.user ? '<button class="btn danger" data-act="delacct">Delete account</button>' : ''}</div>`;
}
export function vSettings(app) {
  const p = P(), acct = p.kind === 'acct', vs = TTS.voices(), set = p.set;
  const voice = (id, k, l, g) => { const auto = TTS.voice(g); return `<div><label for="${id}">${l}</label><select id="${id}" data-set="${k}"><option value="">Automatic${!set[k] && auto ? ' (' + esc(auto.name) + ')' : ''}</option>${vs.map(v => `<option value="${esc(v.name)}"${set[k] === v.name ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select></div>`; };
  const sel = (id, k, l, o, d) => `<div><label for="${id}">${l}</label><select id="${id}" data-set="${k}">${o.map(([v, t]) => `<option value="${v}"${String(set[k] ?? d) === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select></div>`;
  app.innerHTML = `<div class="page setp"><header class="ph"><h1>Settings</h1></header>
    <section><h2>You</h2><p class="mut">Changes are saved right away.</p><form id="f-me" class="fgrid"><div><label for="myname">Name</label><input id="myname" maxlength="40" required value="${esc(p.name)}"></div><div><label for="goal">Goal</label><select id="goal">${goalOpts(p.goal)}</select></div><div><label for="exam">Exam date</label><input id="exam" type="date"${p.exam ? '' : ' class="nodate"'} value="${p.exam || ''}"></div></form></section>
    ${cloud.on ? '<section id="acct"></section>' : ''}
    <section><h2>Voices</h2><p class="mut">Recordings are read by your device. ${vs.length ? '' : 'This browser has no English voices, so you will see transcripts instead.'}</p><div class="fgrid">${voice('vw', 'voiceW', 'Woman', 'W')}${voice('vm', 'voiceM', 'Man', 'M')}${sel('vr', 'rate', 'Speed', [[0.85, 'Slow'], [1, 'Normal'], [1.1, 'Fast'], [1.2, 'Faster']], 1)}<button class="btn" type="button" data-act="testaudio">${ic('sound', 18)}Listen</button></div></section>
    <section><h2>Display</h2><div class="fgrid">${sel('th', 'theme', 'Colors', [['', 'Same as my device'], ['light', 'Light'], ['dark', 'Dark']], '')}${sel('sz', 'size', 'Text size', [['', 'Normal'], ['l', 'Large'], ['xl', 'Larger']], '')}</div></section>
    <section><h2>Your data</h2><p>A backup file holds all your tests, words and mistakes. Open it here on another device or browser.${acct ? '' : ' Browsers can remove saved data (Safari does so after a week without a visit), so save a file now and then.'}</p><div class="row"><button class="btn" data-act="dlbk">Save a backup file</button><button class="btn" data-act="copybk">Copy as a code</button><button class="btn" data-act="restore">Restore from a backup</button></div>
      <div class="row"><button class="btn danger" data-act="reset">Start over from test 1</button>${acct ? '' : `<button class="btn" data-act="switch">Switch person</button><button class="btn danger" data-act="delprof">Delete this profile</button>`}</div></section></div>`;
  live();
}
export function syncText() {
  const s = cloud.state;
  return s === 'ok' ? 'All progress is saved to your account.' : s === 'wait' || s === 'syncing' ? 'Saving to your account…' : s === 'offline' ? 'No connection. Your progress is saved on this device and will be sent later.' : s === 'out' ? 'You are signed out.' : s === 'error' ? 'Saving to your account failed. We will try again.' : 'Connecting…';
}
export function vPrivacy(app) {
  app.innerHTML = `<div class="page text"><h1>Privacy</h1>
    <p>Band Six has no ads and no analytics. This page lists everything that is stored or sent.</p>
    <h2>In your browser</h2><p>Your name, goal, test answers, results, words and settings are saved in this browser's storage. Without an account, they never leave your device.</p>
    ${cloud.on ? `<h2>With an account</h2><p>Your email, your name, and the data above are stored with Google Firebase, which runs the sign-in and the database. Passwords are handled by Firebase; this site never sees or stores them. Only you can read your data through the site. The person who runs the site can technically access the database, as with any online service.</p><p>You can delete your account in Settings. That removes your stored progress and your sign-in right away.</p>` : ''}
    <h2>Speaking</h2><p>Recordings stay in your browser's memory and are gone when you close the page. If your browser offers speech to text, it may send the sound to its maker, for example Google for Chrome or Apple for Safari, to turn it into text. Only the text is saved with your results.</p>
    <h2>Grammar check</h2><p>If you press “Check grammar and spelling”, that text is sent to <a href="https://languagetool.org/legal/privacy" target="_blank" rel="noopener">languagetool.org</a>. Nothing is sent unless you press the button.</p>
    <h2>Fonts and hosting</h2><p>Pages are served by GitHub Pages and fonts by Google Fonts. Both see your IP address, as every web server does.</p>
    <h2>Questions</h2><p>Open an issue in the <a href="https://github.com/tanzeel-a/band-six/issues" target="_blank" rel="noopener">project on GitHub</a>. Issues are public, so leave out private details.</p></div>`;
}
export const landActs = { allmiss: b => { const y = scrollY; vMistakes($('#app'), allOf + b.dataset.s); scrollTo(0, y); }, sample: b => { sample = +b.dataset.v; $('#tryit').innerHTML = sampleHtml(); } };
export { mark };
