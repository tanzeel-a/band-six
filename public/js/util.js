/* Small helpers. Nothing here touches the page or storage, so the tests in tools/ can import it too. */
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const half = x => Math.round(x * 2) / 2;
export const fb = x => { const h = half(x); return Number.isInteger(h) ? String(h) : h.toFixed(1); };
export const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const pct = x => Math.round(x * 100) + '%';
export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
export const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const dstr = ts => new Date(ts).toLocaleDateString(undefined, {month: 'short', day: 'numeric', year: 'numeric'});
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const curve = (x, pts) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) { const [x1, y1] = pts[i - 1], [x2, y2] = pts[i]; if (x <= x2) return y1 + (y2 - y1) * (x - x1) / (x2 - x1); }
  return pts[pts.length - 1][1];
};

/* ---------- days (local time) ---------- */
export const DAY = 864e5;
export const dayKey = (ts = Date.now()) => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n, 12).getTime()); };
export const daysBetween = (a, b) => { const t = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((t(b) - t(a)) / DAY); };

/* ---------- seeded randomness ---------- */
export function seedOf(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(str) { let a = seedOf(str); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function shuf(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/* Order in which the options of one question are shown. The right option is index 0 in the data. */
export const perm = (seed, key, n) => shuf(Array.from({length: n}, (_, i) => i), rng(seed + '|' + key));

/* ---------- text encoding for backup codes ---------- */
export const b64e = s => { const b = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < b.length; i += 8192) bin += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(bin); };
export const b64d = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));

/* ---------- Complete the Words: from sentence two on, every second word loses its second half ---------- */
export function ctest(text) {
  const m = text.match(/^.*?[.!?](\s+|$)/);
  const first = m ? m[0] : '';
  let el = 0; const parts = [], blanks = [];
  for (const tk of text.slice(first.length).split(/(\s+)/)) {
    const mm = tk.match(/^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/);
    if (blanks.length < 10 && mm && mm[2].length >= 2 && ++el % 2 === 0) {
      const w = mm[2], keep = Math.floor(w.length / 2);
      const b = {pre: mm[1], vis: w.slice(0, keep), miss: w.slice(keep), post: mm[3], word: w};
      parts.push(b); blanks.push(b);
    } else parts.push({s: tk});
  }
  return {first, parts, blanks};
}
export const okBlank = (typed, b) => { const t = String(typed || '').trim().toLowerCase(); return !!t && (t === b.miss.toLowerCase() || t === b.word.toLowerCase()); };

/* ---------- Build a Sentence: "^given/chunk/chunk." ---------- */
export function bsParse(s) {
  const ch = s.split('/'); let given = '', end = '';
  if (ch[0][0] === '^') given = ch.shift().slice(1);
  const last = ch[ch.length - 1], m = last.match(/[.?!]$/);
  if (m) { end = m[0]; ch[ch.length - 1] = last.slice(0, -1); }
  return {given, ch, end};
}
export const bsOk = (it, order) => { if (!order) return false; const p = bsParse(it[4]); return order.length === p.ch.length && order.map(i => p.ch[i]).join(' ') === p.ch.join(' '); };
export const bsText = it => { const p = bsParse(it[4]); return [p.given, ...p.ch].filter(Boolean).join(' ') + p.end; };

/* ---------- comparing speech with a target sentence ---------- */
const NUMW = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const n2w = n => n < 20 ? NUMW[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + NUMW[n % 10] : '') : n < 1000 ? NUMW[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + n2w(n % 100) : '') : String(n);
export const normW = s => String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/(\d+):00/g, "$1 o'clock").replace(/(\d+):(\d+)/g, '$1 $2').replace(/\d+/g, m => n2w(+m)).replace(/[^a-z' ]+/g, ' ').replace(/'/g, '').split(/\s+/).filter(Boolean);
export function align(a, b) {
  const D = Array.from({length: a.length + 1}, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) D[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  const ok = Array(a.length).fill(false); let i = a.length, j = b.length;
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1] && D[i][j] === D[i - 1][j - 1]) { ok[i - 1] = true; i--; j--; }
    else if (D[i][j] === D[i - 1][j - 1] + 1) { i--; j--; }
    else if (D[i][j] === D[i - 1][j] + 1) i--; else j--;
  }
  return {dist: D[a.length][b.length], ok};
}
