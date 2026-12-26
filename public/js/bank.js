/* The question bank, its index, and everything that names or scales a score. */
import { clamp, half } from './util.js';

export const BANK = globalThis.BANK || {};
export const PRACT = globalThis.PRACT || {};
export const WORDS = globalThis.WORDS || [];

/* id -> {type, it, x}. x is true for items that belong to the practice pool and never appear in a test. */
export const IDX = {};
Object.keys(BANK).forEach(type => BANK[type].forEach(it => { IDX[it[0]] = {type, it}; }));
Object.keys(PRACT).forEach(type => PRACT[type].forEach(it => { IDX[it[0]] = {type, it, x: true}; }));
export const WIDX = {}; WORDS.forEach(w => { WIDX[w[0]] = w; });

/* where the list of questions sits inside an item */
export const QI = {dl: 5, ap: 4, cv: 4, an: 4, tk: 4};
export const qsOf = id => { const e = IDX[id]; return e.it[QI[e.type]]; };
export const secOfType = type => ({ct: 'R', dl: 'R', ap: 'R', car: 'L', cv: 'L', an: 'L', tk: 'L', bs: 'W', em: 'W', ad: 'W', lr: 'S', iv: 'S'}[type]);

export const SECS = ['R', 'L', 'W', 'S'];
export const SEC = {R: 'Reading', L: 'Listening', W: 'Writing', S: 'Speaking'};
export const SK = {
  'R.w': 'Completing words', 'R.m': 'Main idea', 'R.d': 'Details', 'R.i': 'Inference', 'R.v': 'Vocabulary', 'R.p': 'Purpose and function',
  'L.r': 'Choosing responses', 'L.m': 'Main idea', 'L.d': 'Details', 'L.i': 'Inference', 'L.f': 'Speaker purpose and attitude',
  'W.b': 'Building sentences', 'W.e': 'Writing an email', 'W.a': 'Academic discussion',
  'S.rp': 'Listen and repeat', 'S.iv': 'Interview answers'};
export const SKORDER = Object.keys(SK);
export const TASK = {
  ct: 'Complete the Words', dl: 'Read in Daily Life', ap: 'Read an Academic Passage', car: 'Choose a Response', cv: 'Conversations', an: 'Announcements', tk: 'Academic Talks',
  bs: 'Build a Sentence', em: 'Write an Email', ad: 'Academic Discussion', lr: 'Listen and Repeat', iv: 'Take an Interview'};

const OFF = {m: -0.1, d: -0.2, i: 0.3, v: 0, p: 0.2, f: 0.25};
export const bOf = (d, sk) => (d - 3) * 0.6 + (OFF[sk] || 0);
const LV = ['', 'foundation', 'developing', 'intermediate', 'upper-intermediate', 'advanced'];
export const lvName = d => LV[clamp(Math.round(d), 1, 5)];

/* Band to old-scale tables, from the score comparison page on ets.org. */
const TOTAL = [[6, '114–120'], [5.5, '107–113'], [5, '95–106'], [4.5, '86–94'], [4, '72–85'], [3.5, '58–71'], [3, '44–57'], [2.5, '34–43'], [2, '24–33'], [1.5, '12–23'], [1, '0–11']];
export const SECT = {
  R: {6: '29–30', 5.5: '27–28', 5: '24–26', 4.5: '22–23', 4: '18–21', 3.5: '12–17', 3: '6–11', 2.5: '4–5', 2: '3', 1.5: '2', 1: '0–1'},
  L: {6: '28–30', 5.5: '26–27', 5: '22–25', 4.5: '20–21', 4: '17–19', 3.5: '13–16', 3: '9–12', 2.5: '6–8', 2: '4–5', 1.5: '2–3', 1: '0–1'},
  W: {6: '29–30', 5.5: '27–28', 5: '24–26', 4.5: '21–23', 4: '17–20', 3.5: '15–16', 3: '13–14', 2.5: '11–12', 2: '7–10', 1.5: '3–6', 1: '0–2'},
  S: {6: '28–30', 5.5: '27', 5: '25–26', 4.5: '23–24', 4: '20–22', 3.5: '18–19', 3: '16–17', 2.5: '13–15', 2: '10–12', 1.5: '5–9', 1: '0–4'}};
export const cefr = b => b >= 6 ? 'C2' : b >= 5 ? 'C1' : b >= 4 ? 'B2' : b >= 3 ? 'B1' : b >= 2 ? 'A2' : 'A1';
export const t120 = b => (TOTAL.find(r => r[0] <= half(b) + 1e-9) || TOTAL[TOTAL.length - 1])[1];

/* Seconds per timed part. In Listening the clock stops while a recording plays. */
export const TIMED = {R1: 900, R2: 900, L1: 480, L2: 480, W1: 360, W2: 420, W3: 600};
export const GNAME = {R1: 'Reading, part 1', R2: 'Reading, part 2', L1: 'Listening, part 1', L2: 'Listening, part 2', W1: 'Build a Sentence', W2: 'Write an Email', W3: 'Academic Discussion'};

export const TIPS = {
  'R.w': 'Read the whole sentence before typing. Check that each word fits the grammar: plural -s, past -ed, -ing forms and word families (decide, decision, decisive).',
  'R.m': 'Before answering, say the passage’s point in one sentence. Wrong choices are often true details that are too narrow.',
  'R.d': 'Find the exact sentence that answers the question. The right option usually says the same thing in other words.',
  'R.i': 'An inference must follow from the text, not from general knowledge. Reject choices that go further than the passage.',
  'R.v': 'Replace the word with each option and reread the sentence. Choose the meaning that fits here, not the most common meaning.',
  'R.p': 'For “why does the author mention…”, ask what job the example does: support a claim, give a contrast, or explain a term.',
  'L.r': 'Listen for the function: question, request, offer or complaint. The best reply is often indirect (“I have a meeting” means no). Be careful with options that only repeat a word you heard.',
  'L.m': 'The main idea is usually set up in the first few lines. Note the topic and the purpose before the details start.',
  'L.d': 'Take short notes on numbers, names, reasons and examples. Questions usually follow the order of the talk.',
  'L.i': 'Ask what the speaker clearly suggests. Avoid choices that need extra assumptions.',
  'L.f': 'Pay attention to tone and to phrases like “actually”, “I’d rather not” and “that’s not the issue”. They show attitude and purpose.',
  'W.b': 'Start from the given words. Find the verb first, then the subject, then attach objects and phrases. Check the word order in questions.',
  'W.e': 'Cover all three points in separate short paragraphs, open with a greeting, close politely and sign your name. 80 to 150 words is plenty.',
  'W.a': 'State your view in the first sentence, give a reason with a specific example, and respond to a classmate by name. Aim for 100 to 150 words.',
  'S.rp': 'Remember the sentence in groups of meaning, not single words. Say endings (-s, -ed) and small words (the, of, to) clearly.',
  'S.iv': 'Answer in the first sentence, then add a reason and a short example. Keep talking for most of the 45 seconds.'};
