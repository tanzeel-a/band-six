/* Optional grammar check with the free public LanguageTool service. Text is sent only when the learner presses the button. */
import { esc, plural } from './util.js';
import { ic } from './ui.js';

const texts = new Map(); let n = 0;
export function grammarBox(text) {
  const id = 'g' + ++n; texts.set(id, text);
  return `<div class="gram" id="${id}"><button class="btn sm" data-act="grammar" data-g="${id}">${ic('check', 16)}Check grammar and spelling</button><span class="mut small">Sends this text to <a href="https://languagetool.org" target="_blank" rel="noopener">languagetool.org</a>, a free public checker. Leave out private details.</span></div>`;
}
export const gramActs = {
  async grammar(b) {
    const box = document.getElementById(b.dataset.g), text = texts.get(b.dataset.g); if (!box || !text) return;
    b.disabled = true; b.textContent = 'Checking…';
    try {
      const r = await fetch('https://api.languagetool.org/v2/check', {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json'}, body: new URLSearchParams({language: 'en-US', text: text.slice(0, 15000)})});
      if (r.status === 429) throw new Error('busy'); if (!r.ok) throw new Error('bad');
      box.innerHTML = show(text, (await r.json()).matches || []);
    } catch (e) { b.disabled = false; b.textContent = 'Try again'; box.querySelector('.mut').textContent = e.message === 'busy' ? 'The free checker is busy. Wait a minute and try again.' : 'The checker could not be reached. Check your connection.'; }
  }
};
function show(text, m) {
  m = m.filter(x => !/WHITESPACE|EN_QUOTES|DASH_RULE|TYPOGRAPHY/.test(x.rule.id + ' ' + (x.rule.category || {}).id)).sort((a, b) => a.offset - b.offset);
  if (!m.length) return '<p class="ok"><b>No grammar or spelling problems found.</b></p><p class="mut small">Checked with languagetool.org. It does not judge ideas or style.</p>';
  let h = '', at = 0;
  m.forEach((x, i) => { if (x.offset < at) return; h += esc(text.slice(at, x.offset)) + `<u class="miss">${esc(text.slice(x.offset, x.offset + x.length))}</u><sup>${i + 1}</sup>`; at = x.offset + x.length; });
  h += esc(text.slice(at));
  return `<b>${plural(m.length, 'thing')} to look at</b><pre>${h}</pre><ol class="gl">${m.map(x => `<li>${esc(x.message)}${x.replacements.length ? ` Try <b>${x.replacements.slice(0, 3).map(r => esc(r.value)).join('</b> or <b>')}</b>.` : ''}</li>`).join('')}</ol><p class="mut small">Checked with <a href="https://languagetool.org" target="_blank" rel="noopener">languagetool.org</a>. Automatic checks can be wrong.</p>`;
}
