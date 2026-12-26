/* Accounts and sync (Firebase Authentication + Cloud Firestore). The SDK is loaded only when it is needed.

   users/{uid}             {v, rev, at, j}   everything except finished tests, as one JSON text
   users/{uid}/tests/{id}  {v, at, j}        one finished test

   JSON text is used because Firestore cannot store lists inside lists. `rev` goes up with every write: if another
   device wrote in the meantime, its copy is merged in first, so no device overwrites another. */
import { firebase, googleSignIn, SDK } from './config.js';
import { S, P, write, blank, upgrade, merge, dropProfile } from './store.js';

const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
/* Local testing only: tools/fake-cloud.mjs stands in for the real service. */
const EMU = LOCAL && localStorage.getItem('bandsix.emulator') === '1';
const CONF = firebase || (EMU ? {apiKey: 'demo', projectId: 'demo-band-six', authDomain: 'localhost', appId: 'demo'} : null);

export const cloud = {newName: '', on: !!CONF, google: !!CONF && (googleSignIn || EMU), user: null, state: 'off', at: 0, err: null};
let A = null, F = null, auth = null, db = null, booting = null, timer = 0, running = null, again = false;
let notify = () => {}, onUser = () => {}, onGone = () => {}, fails = 0;
export const onCloud = (n, u, g) => { notify = n; onUser = u; onGone = g; };
const set = (state, err) => { cloud.state = state; cloud.err = err || null; notify(); };

export function boot() {
  if (!cloud.on) return Promise.reject(new Error('off'));
  return booting || (booting = (async () => {
    const at = 'https://www.gstatic.com/firebasejs/' + SDK + '/firebase-';
    const [app, a, f] = await Promise.all([import(at + 'app.js'), import(at + 'auth.js'), import(at + 'firestore-lite.js')]);
    A = a; F = f;
    const ap = app.initializeApp(CONF);
    /* The pop-up code loads more files from Google, so it is left out unless Google sign-in is switched on. */
    auth = A.initializeAuth(ap, {persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence], popupRedirectResolver: cloud.google ? A.browserPopupRedirectResolver : undefined}); db = F.getFirestore(ap);
    if (EMU) { A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true}); F.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
    await auth.authStateReady();
    cloud.user = auth.currentUser;
    A.onAuthStateChanged(auth, u => { const was = cloud.user; cloud.user = u; if (!u) set('out'); else if (!was || was.uid !== u.uid) onUser(u); });
    return auth;
  })().catch(e => { booting = null; set('offline', e); throw e; }));
}

/* ---------- signing in ---------- */
/* The links in the emails open a Firebase page. This adds a button there that leads back to the site. If the web address is
   not on the project's list of allowed domains, the email is sent without the button. */
const mail = send => send({url: location.origin + location.pathname + '#signin'}).catch(e => { if (/continue-ur[il]/.test(String(e && e.code))) return send(); throw e; });
/* The browser checks the length too; this is for forms filled in by scripts and extensions. */
const strong = pass => { if (String(pass).length < 8) throw Object.assign(new Error('weak'), {code: 'auth/weak-password'}); };
export async function signUp(name, email, pass) {
  strong(pass); await boot();
  const c = await A.createUserWithEmailAndPassword(auth, email, pass);
  await A.updateProfile(c.user, {displayName: name}).catch(() => {});
  mail(o => A.sendEmailVerification(c.user, o)).catch(() => {});
  return c.user;
}
/* Firebase answers a wrong password with different codes, depending on the project's settings. One place, one message. */
const WRONG = ['auth/wrong-password', 'auth/user-not-found', 'auth/invalid-credential', 'auth/invalid-login-credentials'];
const as = (job, code) => job.catch(e => { throw WRONG.includes(e.code) ? Object.assign(new Error(code), {code}) : e; });
export async function signIn(email, pass) { await boot(); return (await as(A.signInWithEmailAndPassword(auth, email, pass), 'auth/invalid-credential')).user; }
export async function google() { await boot(); return (await A.signInWithPopup(auth, new A.GoogleAuthProvider())).user; }
export async function resetPassword(email) { await boot(); await mail(o => A.sendPasswordResetEmail(auth, email, o)).catch(e => { if (e.code !== 'auth/user-not-found') throw e; }); }
export async function resendVerify() { await boot(); await mail(o => A.sendEmailVerification(auth.currentUser, o)); }
export async function refreshUser() { if (!auth || !auth.currentUser) return; await auth.currentUser.reload().catch(() => {}); cloud.user = auth.currentUser; notify(); }
export const hasPassword = () => !!(cloud.user && cloud.user.providerData.some(x => x.providerId === 'password'));
export async function confirmIdentity(pass) {
  await boot(); const u = auth.currentUser;
  if (hasPassword()) await as(A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, pass)), 'auth/wrong-password');
  else await A.reauthenticateWithPopup(u, new A.GoogleAuthProvider());
}
export async function changePassword(old, next) { strong(next); await confirmIdentity(old); await A.updatePassword(auth.currentUser, next); }
export async function rename(name) { if (auth && auth.currentUser) await A.updateProfile(auth.currentUser, {displayName: name}).catch(() => {}); }
export async function signOut() { clearTimeout(timer); const uid = cloud.user && cloud.user.uid; await boot(); await A.signOut(auth); if (uid) dropProfile(uid); }
/* Removes the stored progress first, then the sign-in itself. confirmIdentity() must have run just before. */
export async function deleteAccount() {
  clearTimeout(timer); await Promise.resolve(running).catch(() => {}); const u = auth.currentUser, base = F.doc(db, 'users', u.uid);
  const all = await F.getDocs(F.collection(base, 'tests'));
  await Promise.all(all.docs.map(d => F.deleteDoc(d.ref)));
  await F.deleteDoc(base);
  await A.deleteUser(u);
  dropProfile(u.uid);
}
const SAY = {
  'auth/invalid-credential': 'That email and password do not match. Check them, or reset your password.',
  'auth/wrong-password': 'That password is not right.', 'auth/user-not-found': 'There is no account with that email.',
  'auth/invalid-email': 'That does not look like an email address.', 'auth/email-already-in-use': 'There is already an account with that email. Sign in instead.',
  'auth/weak-password': 'Use at least 8 characters for your password.', 'auth/missing-password': 'Enter your password.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes, or reset your password.', 'auth/user-disabled': 'This account has been disabled.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.', 'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/popup-closed-by-user': 'The Google window was closed before you finished.', 'auth/cancelled-popup-request': 'The Google window was closed before you finished.',
  'auth/account-exists-with-different-credential': 'That email already has an account with a password. Sign in with the password.',
  'auth/user-mismatch': 'That is a different Google account.', 'auth/requires-recent-login': 'Please sign in again first.',
  'auth/operation-not-allowed': 'This way of signing in is not switched on.', 'auth/unauthorized-domain': 'Sign-in is not switched on for this web address.'};
export const say = e => SAY[e && e.code] || (navigator.onLine === false || /import|fetch|network/i.test(String(e && e.message)) ? 'No connection. Check your internet and try again.' : 'Something went wrong. Please try again.');

/* ---------- sync ---------- */
const LOCALONLY = ['tests', 'seen', 'mast', 'abil', 'dirty', 'rev', 'up', 'uid', 'kind', 'email', 'touched'];
/* test ids end in their start time, so an id can be compared with the moment of a "Start over" */
const before = (id, t) => parseInt(id.split('-')[1], 36) < (t || 0);
const pack = p => {
  const o = {}; Object.keys(p).sort().forEach(k => { if (!LOCALONLY.includes(k)) o[k] = p[k]; });
  o.tids = [...new Set(p.tests.map(r => r.id).concat(Object.keys(p.up || {}).filter(id => !before(id, p.resetAt))))].sort();
  return JSON.stringify(o);
};

export function accountProfile(u) {
  let p = S.profiles[u.uid];
  if (!p) { p = blank(u.uid, cloud.newName || u.displayName || (u.email || 'Student').split('@')[0], 'acct'); p.rev = 0; p.up = {}; S.profiles[u.uid] = p; }
  p.kind = 'acct'; p.email = u.email || ''; S.cur = u.uid; write();
  return p;
}
/* Send within ms. A send that is already planned sooner stays as it is, so constant small saves cannot postpone it forever. */
let due = 0;
export function schedule(ms) {
  if (!cloud.on || !cloud.user) return;
  const t = Date.now() + ms;
  if (!timer || due > t) { clearTimeout(timer); due = t; timer = setTimeout(() => { timer = 0; sync().catch(() => {}); }, ms); }
  if (cloud.state === 'ok') set('wait');
}
export function sync() {
  const p = P(); if (!cloud.user || !p || p.uid !== cloud.user.uid) return Promise.resolve(false);
  if (running) { again = true; return running; }
  clearTimeout(timer); timer = 0; set('syncing');
  running = once(cloud.user.uid).then(changed => { fails = 0; cloud.at = Date.now(); set('ok'); return changed; }, e => {
      if (cloud.user) { /* try again, each time after a longer wait */
        set(navigator.onLine === false || !(e && e.code) || /unavailable|unknown|failed-precondition|aborted|deadline|network/.test(e.code) ? 'offline' : 'error', e);
        schedule(Math.min(600000, 15000 * 2 ** fails++));
      }
      throw e;
    })
    .finally(() => { running = null; if (again) { again = false; schedule(1500); } });
  return running;
}
async function once(uid) {
  await boot();
  const ref = F.doc(db, 'users', uid), get = () => S.profiles[uid];
  let changed = false;
  for (let turn = 0; turn < 4; turn++) {
    const snap = await F.getDoc(ref), far = snap.exists() ? snap.data() : null;
    /* 0. the account had data and now has none: it was deleted on another device. reload() fails if so. */
    if (!far && get().rev) {
      try { await auth.currentUser.reload(); } catch (e) { if (/network/.test(e.code)) throw e; if (auth.currentUser) await A.signOut(auth); dropProfile(uid); onGone(); throw e; }
      Object.assign(get(), {rev: 0, up: {}, dirty: 1});
    }
    /* 1. another device wrote something new: merge it in */
    if (far && far.rev !== get().rev) {
      const o = JSON.parse(far.j), have = new Set(get().tests.map(r => r.id)), reset = Math.max(o.resetAt || 0, get().resetAt || 0);
      const need = (o.tids || []).filter(id => !have.has(id));
      const docs = await Promise.all(need.map(id => F.getDoc(F.doc(db, 'users', uid, 'tests', id))));
      const tests = docs.filter(d => d.exists()).map(d => JSON.parse(d.data().j)).filter(r => r.date >= reset);
      const mine = get(), was = pack(mine), keep = {uid, kind: 'acct', email: mine.email, up: Object.assign({}, mine.up), dirty: mine.dirty};
      const other = upgrade(Object.assign({uid, name: mine.name}, o, {tests}));
      if (other) {
        const m = Object.assign(merge(mine, other), keep, {rev: far.rev});
        (o.tids || []).forEach(id => { m.up[id] = 1; });
        S.profiles[uid] = m; write();
        if (pack(m) !== was) changed = true;
        if (pack(m) !== far.j) m.dirty = (m.dirty || 0) + 1;
      }
    }
    const p = get(); if (far && !p.dirty) return changed;
    /* 2. send finished tests that are not there yet, then the rest */
    const stamp = p.dirty || 0; p.up = p.up || {};
    await Promise.all(p.tests.filter(r => !p.up[r.id]).map(r => F.setDoc(F.doc(db, 'users', uid, 'tests', r.id), {v: 2, at: r.date, j: JSON.stringify(r)}).then(() => { p.up[r.id] = 1; })));
    const rev = (far ? far.rev : 0) + 1, j = pack(p);
    const sent = await F.runTransaction(db, async tx => {
      const now = await tx.get(ref), was = now.exists() ? now.data().rev : 0;
      if (was !== rev - 1) return false;
      tx.set(ref, {v: 2, rev, at: Date.now(), j});
      return true;
    });
    if (!sent) continue;
    const q = get(); q.rev = rev; q.up = Object.assign({}, q.up, p.up); if ((q.dirty || 0) === stamp) q.dirty = 0; write();
    /* 3. after "Start over", remove the old tests from the account too */
    const live = new Set(q.tests.map(r => r.id)), gone = Object.keys(q.up).filter(id => !live.has(id) && before(id, q.resetAt));
    if (gone.length) { await Promise.all(gone.map(id => F.deleteDoc(F.doc(db, 'users', uid, 'tests', id)))); gone.forEach(id => delete q.up[id]); write(); }
    if (q.dirty) again = true;
    return changed;
  }
  throw Object.assign(new Error('busy'), {code: 'aborted'});
}
/* Send everything that is waiting. True when nothing is left. */
export async function flush() {
  for (let i = 0; i < 4; i++) { try { await sync(); } catch (e) { return false; } if (!unsent(P())) return true; }
  return false;
}
export const unsent = p => !!(p && p.kind === 'acct' && p.dirty);
