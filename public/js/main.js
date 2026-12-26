/* Start-up, routing, the frame around the screens, and everything the account buttons do. */
import { esc } from './util.js';
import { newTest, makeDrill, makeReview, missDue, replay } from './engine.js';
import { S, P, KEY, load, save, write, catchUp, onSave, setMeta, newUid, blank, addProfile, dropProfile, readBackup, backupCode, backupJson, merge, absorb, hasProgress } from './store.js';
import { cloud, boot, onCloud, signUp, signIn, google, resetPassword, resendVerify, refreshUser, hasPassword, confirmIdentity, changePassword, rename, signOut, deleteAccount, say, accountProfile, schedule, sync, flush, unsent } from './cloud.js';
import { TTS } from './audio.js';
import { $, $$, ic, mark, toast, modal, ask, copy, download } from './ui.js';
import { R, vTest, vDrill, runActs, runInput, runKey, quiet, endDrill } from './runner.js';
import { vWords, wordActs, wordInput, wordKey, wordOpen, closeWords, addWord } from './words.js';
import { gramActs } from './grammar.js';
import { vLanding, vStart, vAuth, vWelcome, vHome, vTests, vPractice, vMistakes, vReport, vSettings, vPrivacy, syncText, live, landActs } from './views.js';

const app = $('#app');
const NAV = [['home', 'Home', 'home'], ['tests', 'Tests', 'tests'], ['practice', 'Practice', 'practice'], ['words', 'Words', 'words'], ['mistakes', 'Mistakes', 'mistakes']];
const TITLE = {start: 'Start', signin: 'Sign in', signup: 'Create an account', reset: 'Reset your password', welcome: 'Welcome', home: 'Home', tests: 'Tests', practice: 'Practice', words: 'Words', mistakes: 'Mistakes', settings: 'Settings', privacy: 'Privacy', test: 'Test', drill: 'Practice'};
let VIEW = '', N = 0, busy = false;

/* ---------- routing ---------- */
export function go(h) { if (location.hash.slice(1) === h) route(); else location.hash = h; }
R.go = go;
function route() {
  const h = location.hash.slice(1), p = P(), was = VIEW, rep = /^report-(\d+)$/.exec(h);
  if (was === 'test' || was === 'drill') quiet();
  if (was === 'drill' && h !== 'drill' && R.d) endDrill();
  if (was === 'words' && h !== 'words') closeWords();
  if (h === 'privacy') VIEW = h;
  else if (!p) VIEW = h === 'start' || (cloud.on && ['signin', 'signup', 'reset'].includes(h)) ? h : 'landing';
  else if (cloud.on && ['signin', 'signup', 'reset'].includes(h) && !(p.kind === 'acct' && cloud.user)) VIEW = h;
  else if (rep && p.tests[+rep[1] - 1]) { VIEW = 'report'; N = +rep[1]; }
  else if (h === 'test') VIEW = p.active ? 'test' : 'home';
  else if (h === 'drill') VIEW = R.d ? 'drill' : 'practice';
  else VIEW = ['welcome', 'tests', 'practice', 'words', 'mistakes', 'settings'].includes(h) ? h : 'home';
  R.mode = VIEW === 'test' || VIEW === 'drill' ? VIEW : null;
  if (['signin', 'signup', 'reset'].includes(VIEW)) boot().then(() => { if (cloud.user && !busy && VIEW !== 'reset') arrive(cloud.user); }).catch(() => {});
  render(); scrollTo(0, 0);
  if (was && was !== VIEW) { const t = $('h1', app); if (t) { t.tabIndex = -1; t.focus({preventScroll: true}); } }
}
function render() {
  const V = {landing: vLanding, start: vStart, welcome: vWelcome, home: vHome, tests: vTests, practice: vPractice, words: vWords, mistakes: vMistakes, settings: vSettings, privacy: vPrivacy, test: vTest, drill: vDrill};
  if (['signin', 'signup', 'reset'].includes(VIEW)) vAuth(app, VIEW); else if (VIEW === 'report') vReport(app, N); else V[VIEW](app);
  document.title = (VIEW === 'landing' ? 'Band Six: free practice tests for the new TOEFL iBT' : (VIEW === 'report' ? 'Test ' + N + ' report' : TITLE[VIEW]) + ' | Band Six');
  shell();
}
function shell() {
  const p = P(), d = document.body.dataset, inApp = !!p && !['landing', 'start', 'signin', 'signup', 'reset', 'welcome'].includes(VIEW);
  d.frame = VIEW === 'test' || VIEW === 'drill' || (VIEW === 'words' && wordOpen()) ? 'focus' : inApp ? 'app' : 'open';
  const due = p ? missDue(p).length : 0, link = ([h, l, i]) => `<a href="#${h}"${VIEW === h || (h === 'tests' && VIEW === 'report') ? ' aria-current="page"' : ''}>${ic(i, 22)}<span>${l}</span>${h === 'mistakes' && due ? `<b class="cnt" aria-label="${due} due">${due > 99 ? '99+' : due}</b>` : ''}</a>`;
  const nav = inApp ? NAV.map(link).join('') : '';
  $('#rail').innerHTML = inApp ? nav : ''; $('#tabs').innerHTML = nav;
  $('#top').innerHTML = inApp ? `<a class="me" href="#settings"${VIEW === 'settings' ? ' aria-current="page"' : ''}><span class="av">${esc([...p.name][0].toUpperCase())}</span><span class="nm">${esc(p.name)}</span><span id="sync">${syncIcon(p)}</span></a>`
    : `${p && VIEW === 'welcome' ? '' : p ? '<a class="btn sm" href="#home">Back to practice</a>' : `${cloud.on && VIEW !== 'signin' ? '<a class="btn sm" href="#signin">Sign in</a>' : ''}`}`;
}
function syncIcon(p) {
  if (!p || p.kind !== 'acct') return ic('settings', 18);
  const s = cloud.state, t = syncText();
  return `<span class="sy ${s}" title="${esc(t)}">${ic(s === 'ok' ? 'cloudok' : s === 'offline' || s === 'out' || s === 'error' ? 'cloudoff' : 'cloud', 18)}<span class="vh">${esc(t)}</span></span>`;
}
function look() {
  const s = (P() || {set: {}}).set, r = document.documentElement.dataset;
  s.theme ? r.theme = s.theme : delete r.theme; s.size ? r.size = s.size : delete r.size;
  TTS.set = s; try { localStorage.setItem('bandsix.look', JSON.stringify({theme: s.theme, size: s.size})); } catch (e) {}
}

/* ---------- account ---------- */
onSave(p => { if (p && p.kind === 'acct') schedule(VIEW === 'test' ? 30000 : 4000); });
onCloud(() => { const a = $('#sync'); if (a) a.innerHTML = syncIcon(P()); live(); },
  u => { if (!busy) arrive(u); },
  () => { look(); toast('This account was deleted on another device.', 'bad'); go(''); });

/* Connect the account that is open on this device and sync it: at the start, after a break, and when the connection is back. */
let nap = 0;
async function wake() {
  clearTimeout(nap); if (!cloud.on || !P() || P().kind !== 'acct' || busy) return;
  try { await boot(); } catch (e) { nap = setTimeout(wake, 30000); return; }
  if (!cloud.user || !P()) return;
  if (cloud.user.uid !== P().uid) return arrive(cloud.user);
  syncAndRender();
}

async function arrive(u) {
  busy = true;
  const guest = P() && P().kind !== 'acct' ? P() : null;
  Object.values(S.profiles).forEach(p => { if (p.kind === 'acct' && p.uid !== u.uid && !p.dirty) dropProfile(p.uid); });
  accountProfile(u); cloud.newName = '';
  app.innerHTML = `<div class="page slimp"><p class="load" role="status"><span class="spin"></span>Getting your progress…</p></div>`;
  await sync().catch(() => {});
  if (guest && S.profiles[guest.uid]) {
    if (!hasProgress(guest)) { if (guest.metaAt && !P().metaAt) S.profiles[u.uid] = absorb(P(), guest); delete S.profiles[guest.uid]; }
    else if (!hasProgress(P()) || await ask('Add the progress from this browser?', `${guest.name} has practiced here as a guest. Do you want to add those results to your account?`, 'Add them', 'Keep them separate')) {
      S.profiles[u.uid] = absorb(P(), guest); delete S.profiles[guest.uid]; toast('Your progress from this browser is now in your account.');
    }
    save(true); sync().catch(() => {});
  }
  busy = false; look();
  go(P().metaAt || hasProgress(P()) ? 'home' : 'welcome');
}
const formErr = m => { const e = $('#ferr'); if (e) e.textContent = m; else toast(m, 'bad'); };
async function working(form, f) {
  const b = $('button[type=submit]', form), t = b.textContent; b.disabled = true; b.textContent = 'One moment…'; formErr('');
  try { await f(); } catch (e) { formErr(say(e)); } finally { if (b.isConnected) { b.disabled = false; b.textContent = t; } }
}
/* Redraw the page after a change from outside, but never while someone is answering, typing or deciding. */
const redraw = () => { if (!['test', 'drill'].includes(VIEW) && !(VIEW === 'words' && wordOpen()) && !$('.modal') && !busy && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { look(); render(); } };
const syncAndRender = async () => { if (await sync().catch(() => false)) redraw(); };

/* ---------- buttons ---------- */
const own = {
  skip() { app.tabIndex = -1; app.focus(); },
  start() { const p = P(); if (!p.active) { p.active = newTest(p); p.activeAt = Date.now(); save(true); } go('test'); },
  async discard() { const p = P(); if (await ask(`Start test ${p.active.n} over?`, 'Your answers in this attempt will be lost.', 'Start over', 'Cancel', true)) { const q = P(); q.active = newTest(q); q.activeAt = Date.now(); save(true); go('test'); } },
  drill(b) { const d = makeDrill(P(), b.dataset.k, {sk: b.dataset.sk}); if (!d.steps.length) { toast('There are no questions for this yet.'); return; } R.d = d; go('drill'); },
  review() { const k = missDue(P()).slice(0, 20); if (!k.length) return; R.d = makeReview(P(), k); go('drill'); },
  open(b) { S.cur = b.dataset.uid; write(); look(); go('home'); },
  switch() { S.cur = null; write(); look(); go(''); },
  async delprof() { const p = P(); if (await ask('Delete this profile?', `This deletes ${p.name} (${p.uid}) and all results from this browser. Without a backup file it cannot be undone.`, 'Delete', 'Cancel', true)) { dropProfile(p.uid); look(); toast('Profile deleted.'); go(''); } },
  async forget() { const p = P(); if (await ask('Remove this account from this browser?', unsent(p) ? 'Your latest results have not reached your account and will be lost. Everything saved online stays there.' : 'Everything saved online stays there. You can sign in again at any time.', 'Remove', 'Cancel', true)) { dropProfile(p.uid); look(); go(''); } },
  async reset() {
    if (!(await ask('Start over from test 1?', 'This deletes all your test results, practice results, words and mistakes. Your name, goal and settings stay. It cannot be undone unless you have a backup file.', 'Delete my results', 'Cancel', true))) return;
    const p = P(); Object.assign(p, {resetAt: Date.now(), tests: [], drills: [], miss: {}, words: {}, my: [], act: {}, active: null, activeAt: Date.now()}); replay(p); save(true); toast('Done. You can start with test 1.'); go('home');
  },
  dlbk() { const p = P(); download('band-six-' + p.name.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase() + '.json', backupJson(p)); },
  copybk: () => copy(backupCode(P())), restore, print: () => { $$('.rep details').forEach(d => { d.open = true; }); print(); },
  showpw(b) { const i = document.getElementById(b.dataset.for), on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.innerHTML = ic(on ? 'eyeoff' : 'eye'); b.setAttribute('aria-label', on ? 'Hide the password' : 'Show the password'); i.focus(); },
  async google(b) { b.disabled = true; formErr(''); try { await google(); } catch (e) { formErr(say(e)); } finally { b.disabled = false; } },
  async verify(b) { b.disabled = true; try { await resendVerify(); toast('Sent. Check your inbox and your spam folder.'); } catch (e) { toast(say(e), 'bad'); b.disabled = false; } },
  async syncnow() { await boot().catch(() => {}); await syncAndRender(); toast(syncText()); },
  async signout() {
    if (unsent(P()) && !(await flush()) && !(await ask('Sign out anyway?', 'Some of your latest results have not reached your account yet. They will be lost if you sign out now.', 'Sign out', 'Stay signed in', true))) return;
    try { await signOut(); look(); toast('You are signed out.'); go(''); } catch (e) { toast(say(e), 'bad'); }
  },
  changepw() {
    modal('Change your password', `<form><label for="p0">Current password</label><input id="p0" type="password" autocomplete="current-password" required><label for="p1">New password</label><input id="p1" type="password" autocomplete="new-password" minlength="8" required><p class="err" role="alert"></p><div class="row end"><button type="button" class="btn" data-m="x">Cancel</button><button class="btn pri" type="submit">Change password</button></div></form>`, async (v, close, m) => {
      if (v !== 'submit') return close();
      const b = $('[type=submit]', m); b.disabled = true;
      try { await changePassword($('#p0', m).value, $('#p1', m).value); close(); toast('Password changed.'); } catch (e) { $('.err', m).textContent = say(e); b.disabled = false; }
    });
  },
  delacct() {
    const pw = hasPassword();
    modal('Delete your account?', `<form><p>This deletes your sign-in and all your progress, online and on this device. It cannot be undone. You can save a backup file first.</p>${pw ? '<label for="p0">Enter your password to confirm</label><input id="p0" type="password" autocomplete="current-password" required>' : '<p>Google will ask you to confirm that it is you.</p>'}<p class="err" role="alert"></p><div class="row end"><button type="button" class="btn" data-m="x">Cancel</button><button class="btn danger" type="submit">Delete my account</button></div></form>`, async (v, close, m) => {
      if (v !== 'submit') return close();
      const b = $('[type=submit]', m); b.disabled = true; b.textContent = 'Deleting…';
      try { busy = true; await confirmIdentity(pw ? $('#p0', m).value : ''); await deleteAccount(); close(); look(); toast('Your account and its data are deleted.'); go(''); } catch (e) { $('.err', m).textContent = say(e); b.disabled = false; b.textContent = 'Delete my account'; } finally { busy = false; }
    });
  },
  update() { reloading = true; waiting && waiting.postMessage('activate'); }
};
function restore() {
  modal('Restore from a backup', `<form><label for="rfile">Backup file</label><input type="file" id="rfile" accept=".json,.txt,application/json"><label for="rcode">Or paste a backup code (it starts with B6:)</label><textarea id="rcode" rows="4"></textarea><p class="err" role="alert"></p><div class="row end"><button type="button" class="btn" data-m="x">Cancel</button><button class="btn pri" type="submit">Restore</button></div></form>`, async (v, close, m) => {
    if (v !== 'submit') return close();
    const f = $('#rfile', m).files[0], b = readBackup(f ? await f.text() : $('#rcode', m).value), p = P();
    if (!b) { $('.err', m).textContent = 'That is not a Band Six backup.'; return; }
    close();
    if (p && p.kind === 'acct') { S.profiles[p.uid] = absorb(p, b); save(true); }
    else { const have = S.profiles[b.uid]; addProfile(have ? merge(have, b) : b); save(true); }
    look(); toast('Restored the progress of ' + b.name + '.'); go('home');
  });
}
const ACT = {...runActs, ...wordActs, ...gramActs, ...landActs, ...own};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; const f = ACT[b.dataset.act]; if (b.tagName === 'A') e.preventDefault(); if (f) { f(b); shell(); } });

/* ---------- forms and typing ---------- */
function saveMe() {
  const p = P(), n = $('#myname').value.trim().replace(/\s+/g, ' ') || p.name, o = {name: n, goal: +$('#goal').value, exam: $('#exam').value || null}; $('#myname').value = n;
  if (n === p.name && o.goal === p.goal && o.exam === (p.exam || null)) return;
  if (p.kind === 'acct' && n !== p.name) rename(n);
  setMeta(p, o); toast('Saved.'); shell();
}
document.addEventListener('submit', e => {
  const f = e.target; if (f.closest('.modal')) return; e.preventDefault();
  const v = id => { const x = document.getElementById(id); return x ? x.value.trim().replace(/\s+/g, ' ') : ''; };
  if (f.id === 'f-start') { const n = v('gname'); if (!n) return; let id; do id = newUid(); while (S.profiles[id]); addProfile(blank(id, n, 'guest')); look(); go('welcome'); }
  else if (f.id === 'f-welcome') { setMeta(P(), {goal: +$('#goal').value, exam: $('#exam').value || null}); go('home'); }
  else if (f.id === 'f-me') saveMe();
  else if (f.id === 'addword') addWord();
  else if (f.id === 'f-signin') working(f, () => signIn(v('em'), $('#pw').value));
  else if (f.id === 'f-signup') working(f, async () => { cloud.newName = v('nm'); try { await signUp(v('nm'), v('em'), $('#pw').value); } catch (x) { cloud.newName = ''; throw x; } });
  else if (f.id === 'f-reset') working(f, async () => { const to = v('em'); await resetPassword(to); app.innerHTML = `<div class="page slimp"><h1>Check your email</h1><p>If ${esc(to)} has an account, a link to set a new password is on its way. It can take a few minutes. Look in your spam folder too.</p><p><a class="btn" href="#signin">Back to sign in</a></p></div>`; });
});
document.addEventListener('input', e => { if (e.target.type === 'date') e.target.classList.toggle('nodate', !e.target.value); if (R.mode) runInput(e.target); else if (e.target.id === 'wq') wordInput(e.target); });
document.addEventListener('change', e => {
  const el = e.target; if (el.id === 'wf') { wordInput(el); return; }
  if (el.closest('#f-me')) { saveMe(); return; }
  if (el.dataset.set) { const p = P(), k = el.dataset.set, set = Object.assign({}, p.set); if (el.value) set[k] = k === 'rate' ? +el.value : el.value; else delete set[k]; setMeta(p, {set}); look(); }
});
document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('notes') && R.mode === 'test') { const p = P(); if (p.active) p.active.notesOpen = e.target.open; } }, true);
document.addEventListener('keydown', e => { if (VIEW === 'words') { wordKey(e); return; } if (R.mode) runKey(e); });

/* ---------- life of the page ---------- */
addEventListener('hashchange', route);
/* While the on-screen keyboard is open, bars pinned to the bottom edge would cover what is being typed. */
const vv = window.visualViewport, root = document.documentElement;
if (vv) vv.addEventListener('resize', () => { root.toggleAttribute('data-kb', root.clientHeight - vv.height * vv.scale > 140); root.style.setProperty('--seen', Math.floor(vv.height) + 'px'); });
addEventListener('pagehide', write);
addEventListener('online', wake);
addEventListener('storage', e => { if (e.key === KEY && catchUp()) { if (P()) redraw(); else { look(); route(); } } });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { write(); if (cloud.user && unsent(P())) sync().catch(() => {}); }
  else if (Date.now() - cloud.at > 60000) { if (cloud.user) refreshUser(); wake(); }
});

/* offline copy: a new version is fetched in the background and used after "Reload" */
let waiting = null, reloading = false;
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) {
  const offer = w => { waiting = w; if (!$('#newver')) document.body.insertAdjacentHTML('beforeend', '<div id="newver" role="status"><span>A new version is ready.</span><button class="btn sm pri" data-act="update">Reload</button></div>'); };
  navigator.serviceWorker.register('sw.js').then(r => {
    if (r.waiting && navigator.serviceWorker.controller) offer(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) location.reload(); });
  Promise.all([navigator.serviceWorker.ready, document.fonts ? document.fonts.ready : 0]).then(([r]) => r.active.postMessage({keep: performance.getEntriesByType('resource').map(x => x.name).filter(n => !n.startsWith(location.origin))})).catch(() => {});
}

$('#brand').innerHTML = mark(32) + '<span>Band Six</span>';
TTS.onvoices = () => { if (VIEW === 'settings' && !(document.activeElement && document.activeElement.matches('input,select'))) render(); };
load(); TTS.load(); look(); route(); wake();
