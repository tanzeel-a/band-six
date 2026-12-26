/* Page pieces shared by all screens: icons, messages, dialogs, the band meter and the charts. */
import { esc, fb, dstr, dayKey, addDays, half } from './util.js';
import { SEC, SECS } from './bank.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

/* ---------- icons (24 x 24, drawn for this site) ---------- */
const D = {
  home: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/>',
  tests: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><circle cx="9" cy="8.5" r="1.4"/><circle cx="9" cy="12.5" r="1.4" fill="currentColor"/><circle cx="9" cy="16.5" r="1.4"/><path d="M12.5 8.5H16M12.5 12.5H16M12.5 16.5H16"/>',
  practice: '<path d="m14.5 5 4.5 4.5L9 19.5 4 20l.5-5z"/><path d="m12.5 7 4.5 4.5"/>',
  words: '<path d="M4 18 8.5 6 13 18M5.6 14h5.8"/><circle cx="17.2" cy="15" r="3"/><path d="M20.2 11.8V18"/>',
  mistakes: '<path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4"/><path d="M4.5 4.5v4h4"/><path d="m9.8 9.8 4.4 4.4M14.2 9.8l-4.4 4.4"/>',
  settings: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
  user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.6-3.8 3.4-6 7-6s6.4 2.2 7 6"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke-linejoin="round"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5v3"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor"/>',
  sound: '<path d="M4.5 9.5v5h3L12 18V6L7.5 9.5z" fill="currentColor" stroke-linejoin="round"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  flag: '<path d="M6 21V4.5M6 5h11l-2.5 4L17 13H6"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeoff: '<path d="M4 4l16 16M9.5 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.7M6.2 7.6A15.6 15.6 0 0 0 2.5 12S6 18.5 12 18.5c1.5 0 2.9-.4 4.1-1"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  right: '<path d="M5 12h14M13 6l6 6-6 6"/>', left: '<path d="M19 12H5M11 6l-6 6 6 6"/>', down: '<path d="m6 9.5 6 6 6-6"/>',
  cloud: '<path d="M7 18.5a4.3 4.3 0 0 1-.5-8.6 5.8 5.8 0 0 1 11.2 1.3A3.7 3.7 0 0 1 17 18.5z"/>', cloudok: '<path d="M7 18.5a4.3 4.3 0 0 1-.5-8.6 5.8 5.8 0 0 1 11.2 1.3A3.7 3.7 0 0 1 17 18.5z"/><path d="m9.3 13.8 2 2 3.6-3.7"/>',
  cloudoff: '<path d="M4 4l16 16M9.5 6.7a5.8 5.8 0 0 1 8.2 4.5 3.7 3.7 0 0 1 2 5.8M7 9.8a4.3 4.3 0 0 0 0 8.7h9.5"/>',
  print: '<path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2"/><path d="M7 14h10v6H7z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 13h8.4L17 7"/>', note: '<path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5M8.5 8.5h7M8.5 12h4"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>'};
export const ic = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${D[n] || ''}</svg>`;
export const googleG = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
/* The mark: an answer bubble, filled in. */
export const mark = (s = 30) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#ffe45c"/><circle cx="16" cy="16" r="10.5" fill="#14161a"/><g fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M19 10.6c-4.2-.3-7.1 2.8-7.1 7"/><circle cx="16" cy="17.7" r="4.1"/></g></svg>`;

/* ---------- messages ---------- */
export function toast(msg, kind) {
  const box = $('#toasts'), d = document.createElement('div'); d.className = 'toast' + (kind ? ' ' + kind : ''); d.textContent = msg; box.appendChild(d);
  setTimeout(() => d.remove(), Math.max(3200, msg.length * 65));
}
let lastFocus = null;
export function modal(title, html, onClick) {
  lastFocus = document.activeElement;
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mt"><h2 id="mt">${esc(title)}</h2>${html}</div>`;
  document.body.appendChild(m);
  const close = () => { m.remove(); document.removeEventListener('keydown', key, true); if (lastFocus && lastFocus.isConnected) lastFocus.focus({preventScroll: true}); };
  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClick('x', close, m); }
    else if (e.key === 'Tab') {
      const f = $$('button,input,select,textarea,a[href]', m).filter(x => !x.disabled && x.offsetParent), a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    } else e.stopPropagation();
  };
  document.addEventListener('keydown', key, true);
  m.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) onClick(b.dataset.m, close, m); else if (e.target === m) onClick('x', close, m); });
  m.addEventListener('submit', e => { e.preventDefault(); onClick('submit', close, m); });
  const f = $('input,textarea,select', m) || $('[data-m]', m); if (f) f.focus();
  return {close, el: m};
}
export const ask = (title, text, ok = 'Yes', no = 'Cancel', danger) => new Promise(res => modal(title, `<p>${esc(text)}</p><div class="row end"><button class="btn" data-m="x">${esc(no)}</button><button class="btn ${danger ? 'danger' : 'pri'}" data-m="ok">${esc(ok)}</button></div>`, (v, close) => { close(); res(v === 'ok'); }));
export async function copy(text) { try { await navigator.clipboard.writeText(text); toast('Copied.'); } catch (e) { toast('Copying was blocked. Select the text and copy it yourself.'); } }
export function download(name, text) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'application/json'})); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- small parts ---------- */
export const secName = s => `<span class="hl" style="--cw:var(--${s}w)">${SEC[s]}</span>`;
export const bubble = (txt, cls = '') => `<span class="bub ${cls}" aria-hidden="true">${txt}</span>`;
/* Band meter: six cells, half cells possible, and a marker for the goal. */
export function meter(v, s, goal) {
  const cells = [1, 2, 3, 4, 5, 6].map(i => `<i style="--f:${Math.max(0, Math.min(1, half(v) - i + 1)) * 100}%"></i>`).join('');
  return `<span class="meter" style="--c:${s ? `var(--${s})` : 'var(--ink)'}" role="img" aria-label="${v ? 'Band ' + fb(v) + ' of 6' : 'No band yet'}${goal ? ', goal ' + fb(goal) : ''}">${cells}${goal ? `<b class="goal" style="left:${goal / 6 * 100}%"></b>` : ''}</span>`;
}
export const bar = (v, s) => `<span class="pbar" style="--c:var(--${s})"><i style="width:${v == null ? 0 : Math.round(v * 100)}%"></i></span>`;
export const wave = '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';

/* ---------- activity: the last weeks as pencil-shaded bubbles ---------- */
export function heatmap(act, weeks = 15) {
  const today = dayKey(), dow = (new Date().getDay() + 6) % 7, start = addDays(today, -dow - 7 * (weeks - 1));
  const lvl = n => !n ? 0 : n < 10 ? 1 : n < 30 ? 2 : n < 80 ? 3 : 4, W = 19, L = 34;
  let g = '', days = 0, mon = '';
  for (let i = 0; i < weeks * 7; i++) {
    const k = addDays(start, i); if (k > today) break;
    const n = act[k] || 0, x = L + Math.floor(i / 7) * W + 8, y = 24 + (i % 7) * W + 8; if (n) days++;
    const m = new Date(k + 'T12:00').toLocaleDateString(undefined, {month: 'short'});
    if (i % 7 === 0 && m !== mon) { if (weeks * W + L - x > 24) g += `<text x="${x - 7}" y="13">${esc(m)}</text>`; mon = m; }
    g += `<circle class="h${lvl(n)}" cx="${x}" cy="${y}" r="6.5"><title>${esc(dstr(k + 'T12:00'))}: ${n ? n + ' answers' : 'no practice'}</title></circle>`;
  }
  ['Mon', '', 'Wed', '', 'Fri', '', ''].forEach((d, i) => { if (d) g += `<text x="0" y="${24 + i * W + 12}">${d}</text>`; });
  return `<svg class="heat" viewBox="0 0 ${L + weeks * W} ${24 + 7 * W}" role="img" aria-label="Practice on ${days} days in the last ${weeks} weeks">${g}</svg>`;
}

/* ---------- band history ---------- */
export function drawChart(el, tests, goal) {
  if (!el) return;
  const svg = $('svg', el), tip = $('.tip', el), N = Math.max(10, tests.length);
  const ser = [['overall', 'Overall', 'var(--ink)', 3.5], ...SECS.map(s => [s, SEC[s], `var(--${s})`, 2])];
  let geo = null;
  const draw = () => {
    const W = svg.clientWidth || 640, H = 280, m = {l: 26, r: 92, t: 12, b: 28};
    const xs = i => m.l + (W - m.l - m.r) * i / (N - 1), ys = v => m.t + (H - m.t - m.b) * (6 - v) / 5;
    geo = {xs, W}; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    let g = '';
    for (let v = 1; v <= 6; v++) g += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${ys(v)}" y2="${ys(v)}"/><text class="ax" x="${m.l - 9}" y="${ys(v) + 5}" text-anchor="end">${v}</text>`;
    for (let i = 0; i < N; i++) if (N <= 12 || i % 2 === 0) g += `<text class="ax" x="${xs(i)}" y="${H - 6}" text-anchor="middle">${i + 1}</text>`;
    if (goal) g += `<line class="goal" x1="${m.l}" x2="${W - m.r}" y1="${ys(goal)}" y2="${ys(goal)}"/><text class="ax" x="${W - m.r + 8}" y="${ys(goal) + 4.5}">Goal</text>`;
    const ends = [];
    ser.slice().reverse().forEach(([k, l, c, w]) => {
      const pts = tests.map((r, i) => [xs(i), ys(r.bands[k])]);
      if (pts.length > 1) g += `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" style="stroke:${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
      pts.forEach(([x, y]) => { g += `<circle cx="${x}" cy="${y}" r="${k === 'overall' ? 5 : 4}" style="fill:${c};stroke:var(--card)" stroke-width="2"/>`; });
      const lp = pts[pts.length - 1]; ends.push({y: lp[1], x: lp[0], l, c});
    });
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;
    const over = ends[ends.length - 1].y - (H - m.b); if (over > 0) ends.forEach(e => { e.y -= over; });
    ends.forEach(e => { g += `<line x1="${e.x + 9}" x2="${e.x + 18}" y1="${e.y}" y2="${e.y}" style="stroke:${e.c}" stroke-width="3" stroke-linecap="round"/><text class="lb" x="${e.x + 23}" y="${e.y + 4.5}">${e.l}</text>`; });
    svg.innerHTML = g + `<line class="xh" y1="${m.t}" y2="${H - m.b}" x1="0" x2="0" opacity="0"/>`;
  };
  new ResizeObserver(draw).observe(svg);
  const hide = () => { tip.hidden = true; const h = $('.xh', svg); if (h) h.setAttribute('opacity', 0); };
  svg.addEventListener('pointermove', e => {
    if (!geo) return;
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) * (geo.W / r.width);
    let bi = 0, bd = 1e9; tests.forEach((t, i) => { const d = Math.abs(geo.xs(i) - x); if (d < bd) { bd = d; bi = i; } });
    if (bd > 60) return hide();
    const t = tests[bi], h = $('.xh', svg);
    h.setAttribute('x1', geo.xs(bi)); h.setAttribute('x2', geo.xs(bi)); h.setAttribute('opacity', 1);
    tip.innerHTML = `<b>Test ${t.n}</b>, ${esc(dstr(t.date))}<br>` + ser.map(([k, l]) => `${l}: <b>${fb(t.bands[k])}</b>`).join('<br>'); tip.hidden = false;
    tip.style.left = Math.min(Math.max(0, geo.xs(bi) * r.width / geo.W + 14), r.width - 160) + 'px';
  });
  svg.addEventListener('pointerleave', hide);
}
