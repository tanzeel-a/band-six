/* Progress storage in this browser, backup codes, and merging two copies of the same learner. */
import { b64e, b64d } from './util.js';
import { replay, tally, markMistake } from './engine.js';

export const KEY = 'bandsix.v2';
const OLD = 'bandsix.toefl.v1';
export const S = {profiles: {}, cur: null, ok: true};
export const P = () => (S.cur && S.profiles[S.cur]) || null;
let timer = 0, onChange = () => {}, seen = null, known = [];
export const onSave = f => { onChange = f; };

export function load() {
  try {
    seen = localStorage.getItem(KEY); const d = JSON.parse(seen || 'null');
    if (d && d.profiles) { S.profiles = d.profiles; S.cur = d.cur && d.profiles[d.cur] ? d.cur : null; }
    else {
      const o = JSON.parse(localStorage.getItem(OLD) || 'null');
      if (o && o.profiles) { Object.values(o.profiles).forEach(p => { const u = upgrade(p); if (u) S.profiles[u.uid] = u; }); S.cur = S.profiles[o.last] ? o.last : null; }
    }
    known = Object.keys(S.profiles);
    known.forEach(k => { const u = upgrade(S.profiles[k]); if (u) S.profiles[k] = u; else delete S.profiles[k]; });
    localStorage.setItem(KEY + '.probe', '1'); localStorage.removeItem(KEY + '.probe');
  } catch (e) { S.ok = false; }
}
export function write() {
  clearTimeout(timer);
  try {
    catchUp(); const t = JSON.stringify({profiles: S.profiles, cur: S.cur});
    localStorage.setItem(KEY, t); seen = t; known = Object.keys(S.profiles); S.ok = true;
  } catch (e) { S.ok = false; }
}
/* The site can be open in two tabs. If the other one has saved something, take it over, so neither overwrites the other.
   True when something changed here. */
export function catchUp() {
  const now = localStorage.getItem(KEY); if (now === seen || now === null) return false;
  let d = null; try { d = JSON.parse(now); } catch (e) {}
  seen = now; if (!d || !d.profiles) return false;
  known.forEach(k => { if (!d.profiles[k]) delete S.profiles[k]; });
  Object.keys(d.profiles).forEach(k => {
    const a = S.profiles[k], b = upgrade(d.profiles[k]); if (!b) return;
    if (!a) { if (!known.includes(k)) S.profiles[k] = b; }
    else S.profiles[k] = Object.assign(merge(a, b), {rev: Math.max(a.rev || 0, b.rev || 0), up: Object.assign({}, a.up, b.up), dirty: (a.dirty || 0) + (b.dirty || 0), touched: Math.max(a.touched, b.touched)});
  });
  known = Object.keys(d.profiles);
  if (S.cur && !S.profiles[S.cur]) S.cur = S.profiles[d.cur] ? d.cur : null;
  return true;
}
/* save(true) writes at once. Every save also marks the profile as changed, so an account copy gets sent. */
export function save(now) {
  const p = P(); if (p) { p.touched = Date.now(); p.dirty = (p.dirty || 0) + 1; }
  if (now) write(); else { clearTimeout(timer); timer = setTimeout(write, 300); }
  onChange(p);
}
export function setMeta(p, o) { Object.assign(p, o); p.metaAt = Date.now(); save(true); }

export function newUid() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', c = crypto.getRandomValues(new Uint32Array(6));
  let s = ''; for (let i = 0; i < 6; i++) s += A[c[i] % A.length];
  return s.slice(0, 3) + '-' + s.slice(3);
}
export function blank(uid, name, kind) {
  const now = Date.now();
  return {v: 2, uid, kind, name, goal: 5, exam: null, created: now, touched: now, metaAt: 0, resetAt: 0, tests: [], drills: [], miss: {}, words: {}, my: [], act: {}, active: null, activeAt: 0, set: {}, seen: {}, mast: {}, abil: {R: 0, L: 0, W: 0, S: 0}};
}
export function addProfile(p) { S.profiles[p.uid] = p; S.cur = p.uid; write(); return p; }
export function dropProfile(uid) { delete S.profiles[uid]; if (S.cur === uid) S.cur = null; write(); }

/* Accepts a profile from any earlier version and fills in whatever is missing. */
export function upgrade(p) {
  if (!p || typeof p !== 'object' || !p.uid || !p.name || !Array.isArray(p.tests)) return null;
  const old = p.v !== 2, q = Object.assign(blank(String(p.uid), String(p.name).slice(0, 60), 'guest'), p, {v: 2, name: String(p.name).slice(0, 60)});
  q.tests = q.tests.filter(r => r && r.bands && r.sk && Array.isArray(r.steps) && r.ans && r.date);
  q.tests.forEach(r => { r.id = r.id || r.n + '-' + (r.started || r.date).toString(36); });
  if (q.active && !(Array.isArray(q.active.steps) && q.active.ans && q.active.plan)) q.active = null;
  if (q.active) { const t = q.active; t.id = t.id || t.n + '-' + t.started.toString(36); t.flag = t.flag || {}; t.at = t.at || Date.now(); q.activeAt = q.activeAt || t.at; }
  if (old) { q.metaAt = q.touched || Date.now(); q.tests.forEach(r => { const k = new Date(r.date), d = k.getFullYear() + '-' + String(k.getMonth() + 1).padStart(2, '0') + '-' + String(k.getDate()).padStart(2, '0'); q.act[d] = (q.act[d] || 0) + r.steps.filter(s => s.id && s.k !== 'audio').length; }); }
  /* the first version had no mistakes list: build it from the answers */
  if (old && !Object.keys(q.miss).length) q.tests.forEach(r => tally(r.steps, r.ans).marks.forEach(([k, ok]) => markMistake(q, k, ok, r.date)));
  return replay(q);
}

/* ---------- backup ---------- */
const strip = p => { const q = Object.assign({}, p); ['seen', 'mast', 'abil', 'dirty', 'rev', 'up', 'kind', 'email'].forEach(k => delete q[k]); return q; };
export const backupJson = p => JSON.stringify(strip(p));
export const backupCode = p => 'B6:' + b64e(backupJson(p));
export function readBackup(code) {
  try {
    const c = String(code || '').trim();
    const p = upgrade(JSON.parse(c.startsWith('B6:') ? b64d(c.slice(3).replace(/\s+/g, '')) : c));
    if (p) p.kind = 'guest';
    return p;
  } catch (e) { return null; }
}

/* ---------- merging ----------
   Tests and drills: keep both sides, matched by id. Mistakes and words: the newer entry per question or word.
   Name, goal, exam date and settings: the side changed last. A running test: the side changed last. */
export function merge(a, b) {
  const reset = Math.max(a.resetAt || 0, b.resetAt || 0), m = Object.assign({}, a, {resetAt: reset});
  const union = (x, y, at) => { const by = new Map(); x.concat(y).forEach(r => { if (r[at] >= reset && !by.has(r.id)) by.set(r.id, r); }); return [...by.values()]; };
  const newest = (x, y) => { const o = {}; [x, y].forEach(s => Object.keys(s || {}).forEach(k => { const v = s[k]; if (v.at >= reset && (!o[k] || v.at > o[k].at)) o[k] = v; })); return o; };
  m.tests = union(a.tests, b.tests, 'date'); m.drills = union(a.drills, b.drills, 'at').sort((x, y) => x.at - y.at).slice(-500);
  m.miss = newest(a.miss, b.miss); m.words = newest(a.words, b.words);
  const own = new Map(); a.my.concat(b.my).forEach(w => { const o = own.get(w.w); if (!o || w.at > o.at) own.set(w.w, w); }); m.my = [...own.values()];
  const day = new Date(reset), rk = reset ? day.getFullYear() + '-' + String(day.getMonth() + 1).padStart(2, '0') + '-' + String(day.getDate()).padStart(2, '0') : '';
  m.act = {}; [a.act, b.act].forEach(s => Object.keys(s).forEach(k => { if (k >= rk) m.act[k] = Math.max(m.act[k] || 0, s[k]); }));
  const src = (b.metaAt || 0) > (a.metaAt || 0) ? b : a;
  ['name', 'goal', 'exam', 'set', 'metaAt'].forEach(k => { m[k] = src[k]; });
  m.created = Math.min(a.created, b.created);
  const act = (b.activeAt || 0) > (a.activeAt || 0) ? b : a;
  m.active = act.active; m.activeAt = act.activeAt || 0;
  if (m.active && (m.tests.some(r => r.id === m.active.id) || m.active.started < reset)) m.active = null;
  if (m.active) m.active.n = m.tests.length + 1;
  return replay(m);
}
/* Two different histories (for example a guest profile joining an account): add up activity instead of taking the larger. */
export function absorb(account, guest) {
  const m = merge(account, Object.assign({}, guest, {metaAt: account.metaAt ? 0 : guest.metaAt, name: account.name, resetAt: 0}));
  Object.keys(guest.act).forEach(k => { m.act[k] = (account.act[k] || 0) + guest.act[k]; });
  return Object.assign(m, {uid: account.uid, kind: account.kind, email: account.email});
}
export const hasProgress = p => !!(p && (p.tests.length || p.drills.length || p.active || Object.keys(p.words).length));
