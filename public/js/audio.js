/* Voices for the recordings, speech to text for the answers, and a recorder for listening back. */
import { wait } from './util.js';

/* ---------- text to speech ---------- */
/* macOS ships joke voices and a few robotic ones; leave them out. */
const BAD = /albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|kathy|grandma|grandpa|rocko|eddy|\bflo\b|reed|sandy|shelley|novelty/i;
const FEM = /female|samantha|victoria|karen|moira|tessa|fiona|serena|allison|\bava\b|susan|zira|jenny|aria|libby|sonia|kate|joanna|salli|kimberly|emma|michelle|natasha|clara|google us english/i;
const MAL = /(^|\W)male|daniel|alex\b|tom\b|oliver|arthur|guy|ryan|david|mark|james|george|aaron|matthew|justin|eric|rishi|thomas|andrew|brian|william|liam|christopher/i;
/* Voices differ: the same rate setting gives 160 words a minute with one and 210 with another. The real speed of each voice
   is learned while it reads, so "Normal" means the same on every device: about 165 words a minute. It counts letters and
   spaces, because words differ in length. For each voice: [letters read, milliseconds they take at rate 1]. */
const PACE = 920, SPEEDS = 'bandsix.voices';
let speeds = {}; try { speeds = JSON.parse(localStorage.getItem(SPEEDS)) || {}; } catch (e) {}
function rateFor(v, times) {
  const a = (v && speeds[v.name]) || [0, 1], own = a[0] > 150 ? a[0] / a[1] * 60000 : 1060;
  return Math.min(1.4, Math.max(0.55, PACE * times / own));
}
function learnSpeed(v, text, ms, rate) {
  const n = text.length, now = n / (ms * rate) * 60000; if (!v || n < 30 || !(now > 500 && now < 2400)) return;
  const a = speeds[v.name] || [0, 0], k = a[0] > 3000 ? 0.5 : 1;
  speeds[v.name] = [Math.round(a[0] * k + n), Math.round(a[1] * k + ms * rate)];
  try { localStorage.setItem(SPEEDS, JSON.stringify(speeds)); } catch (e) {}
}
const APPLE = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
export const TTS = {
  ok: 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function',
  vs: [], q: [], playing: false, cancel: null, set: {}, failed: 0, cut: -1000, onvoices() {},
  /* no sound at the last try, less than three minutes ago */
  dead() { return !this.ok || Date.now() - this.failed < 180000; },
  retry() { this.failed = 0; return this; },
  load() {
    if (!this.ok) return;
    const f = () => { try { const n = this.vs.length; this.vs = speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang)); if (this.vs.length !== n) this.onvoices(); } catch (e) {} };
    f();
    try { speechSynthesis.addEventListener('voiceschanged', f); } catch (e) { speechSynthesis.onvoiceschanged = f; }
  },
  voices() { const g = this.vs.filter(v => !BAD.test(v.name)); return g.length ? g : this.vs; },
  voice(g) {
    const vs = this.voices(); if (!vs.length) return null;
    const want = this.set[g === 'M' ? 'voiceM' : 'voiceW'], own = want && vs.find(v => v.name === want); if (own) return own;
    /* Natural voices first, then American, then British. Apple's own voices are better and work offline; on Windows the old desktop ones come last. */
    const rank = v => (/natural|neural|online|premium|enhanced/i.test(v.name) ? -1 : 0) + (/en[-_]US/i.test(v.lang) ? 0 : /en[-_]GB/i.test(v.lang) ? 0.5 : 1.5)
      + (v.localService === false ? (navigator.onLine === false ? 9 : APPLE ? 0.2 : 0) : /microsoft (zira|david|mark)/i.test(v.name) ? 0.1 : 0);
    const cand = vs.filter(v => g === 'M' ? (MAL.test(v.name) && !/female/i.test(v.name)) : (FEM.test(v.name) && !/(^|\W)male/i.test(v.name)));
    return (cand.length ? cand : vs).slice().sort((a, b) => rank(a) - rank(b))[0];
  },
  /* lines: [[speaker, text], …]. onEnd(true) when sound was produced, onEnd(false) when it was not.
     times: 1 is the normal speed. */
  speak(lines, onEnd, times) {
    this.stop();
    if (this.dead()) { onEnd && setTimeout(onEnd, 0, false); return; }
    const parts = [];
    lines.forEach(([g, text]) => (String(text).match(/[^.!?]+[.!?]+["”')]*|[^.!?]+$/g) || [text]).forEach(s => { s = s.trim(); if (s) parts.push([g, s]); }));
    const vF = this.voice('W'), vM = this.voice('M'), same = !vF || !vM || vF.name === vM.name, x = times || this.set.rate || 1, rF = rateFor(vF, x), rM = rateFor(vM, x);
    let i = 0, done = false, started = false;
    this.playing = true;
    this.cancel = () => { done = true; this.playing = false; };
    /* nothing was heard at all: show the text now instead of waiting for every sentence */
    const giveUp = () => { if (done) return; done = true; this.playing = false; this.failed = Date.now(); try { speechSynthesis.cancel(); } catch (e) {} onEnd && onEnd(false); };
    const next = () => {
      if (done) return;
      if (i >= parts.length) { done = true; this.playing = false; onEnd && onEnd(started); return; }
      const [g, s] = parts[i], turn = i > 0 && parts[i - 1][0] !== g; i++;
      const u = new SpeechSynthesisUtterance(s), v = g === 'M' ? vM : vF;
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
      u.rate = g === 'M' ? rM : rF; u.pitch = same ? (g === 'M' ? 0.78 : 1.15) : 1;
      let fired = false, t0 = 0, wd = 0; const words = s.split(/\s+/).length;
      const go = () => { if (fired) return; fired = true; clearTimeout(wd); setTimeout(next, 120); };
      /* Two limits. The first voice has a few seconds to start, or there is no sound. Once it speaks, the limit is long:
         it only helps with browsers that never report the end of a sentence, and must not cut a slow voice short. */
      const limit = () => { clearTimeout(wd); wd = setTimeout(() => { if (started) go(); else { fired = true; giveUp(); } }, started ? 3000 + words * 700 / u.rate : 2000 + words * 250 / u.rate); };
      limit();
      u.onstart = () => { started = true; t0 = performance.now(); limit(); };
      u.onend = () => { started = true; if (t0) learnSpeed(v, s, performance.now() - t0, u.rate); go(); };
      u.onerror = () => { if (started) go(); else { fired = true; clearTimeout(wd); giveUp(); } };
      this.q.push(u);
      const say = () => { if (done) return; try { speechSynthesis.speak(u); } catch (e) { fired = true; clearTimeout(wd); giveUp(); } };
      if (turn) setTimeout(say, 180); else say();
    };
    /* Phones allow the first speech only directly inside a tap, so it starts at once. After a voice was cut off, browsers need
       a moment before the next sentence; without it Chrome stays silent. */
    const gap = this.cut + 80 - performance.now(); if (gap > 0) setTimeout(next, gap); else next();
  },
  stop() {
    if (this.cancel) this.cancel(); this.cancel = null; this.playing = false;
    if (this.ok && (this.q.length || speechSynthesis.speaking || speechSynthesis.pending)) { this.cut = performance.now(); try { speechSynthesis.cancel(); } catch (e) {} }
    this.q = [];
  }
};

/* ---------- speech to text ---------- */
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
export const SR = {
  cur: null, denied: false, off: false,
  usable() { return !!Rec && !this.denied; },
  /* Why it cannot be used: the microphone was refused, or the device itself does not offer it. Apple needs Dictation for it. */
  why() { return !this.off ? 'The microphone is blocked for this site. Allow it in the address bar to be scored' : navigator.standalone === true ? 'Speech recognition is off in this app. Try Safari, with Dictation turned on in the keyboard settings, to be scored' : APPLE ? 'Speech recognition is off on this device. Turn on Dictation in the keyboard settings to be scored' : 'Speech recognition is off in this browser'; },
  start(upd) {
    const s = this.cur = {fin: '', part: '', base: '', err: null, restarts: 0, upd: upd || (() => {})};
    try {
      const r = new Rec(); r.lang = 'en-US'; r.continuous = true; r.interimResults = true;
      r.onresult = e => { let f = '', p = ''; for (let i = 0; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) f += x[0].transcript + ' '; else p += x[0].transcript; } s.fin = (s.base + ' ' + f).trim(); s.part = p; s.upd(); };
      r.onerror = e => { if (e.error === 'no-speech') return; s.err = e.error || 'error'; if (/not-allowed/.test(s.err)) this.denied = true; if (s.err === 'service-not-allowed') this.off = true; s.upd(); };
      r.onend = () => {
        /* Chrome stops after a pause; keep listening until the answer time is over */
        if (!s.stopping && !s.err && s.restarts < 8) { s.restarts++; s.base = (s.fin + ' ' + s.part).trim(); s.part = ''; try { r.start(); return; } catch (e) {} }
        if (s.ended) s.ended();
      };
      s.rec = r; r.start();
    } catch (e) { s.err = 'failed'; }
    return s;
  },
  async stop() {
    const s = this.cur; if (!s) return '';
    s.stopping = true;
    if (s.rec) await new Promise(res => { s.ended = res; try { s.rec.stop(); } catch (e) { res(); } setTimeout(res, 2500); });
    this.cur = null;
    return (s.fin + ' ' + s.part).replace(/\s+/g, ' ').trim();
  },
  abort() { const s = this.cur; this.cur = null; if (s && s.rec) { s.stopping = true; try { s.rec.abort(); } catch (e) {} } }
};

/* ---------- recorder: kept in memory only, never saved or sent ---------- */
const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent), chromium = !!window.chrome || /Chrome\//.test(navigator.userAgent);
export const REC = {
  m: null, url: null, denied: false,
  /* Phones and Safari give the microphone to one user at a time, so there the transcript wins. */
  usable() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) && !this.denied && (!SR.usable() || (chromium && !mobile)); },
  async start() {
    this.drop(); const ask = this.ask = {};
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true}), chunks = [];
      if (this.ask !== ask) { stream.getTracks().forEach(t => t.stop()); return false; }
      const m = new MediaRecorder(stream); this.m = m;
      m.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      m.onstop = () => { stream.getTracks().forEach(t => t.stop()); if (chunks.length) this.url = URL.createObjectURL(new Blob(chunks, {type: m.mimeType})); if (m.done) m.done(); };
      m.start(); return true;
    } catch (e) { if (e && e.name === 'NotAllowedError') this.denied = true; this.m = null; return false; }
  },
  async stop() {
    const m = this.m; if (!m) return null; this.m = null;
    if (m.state !== 'inactive') { const p = new Promise(r => { m.done = r; }); m.stop(); await Promise.race([p, wait(2000)]); }
    return this.url;
  },
  drop() { this.ask = null; if (this.m) { const m = this.m; this.m = null; try { m.stop(); } catch (e) {} } if (this.url) { URL.revokeObjectURL(this.url); this.url = null; } }
};
