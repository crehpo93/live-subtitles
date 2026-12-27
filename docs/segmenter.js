// Cuts a growing speech transcript into subtitle-sized pieces.
//
// Safari's recogniser is inconsistent: it may mark phrases final, or keep one
// ever-growing guess, or silently start over after a pause. So this never relies
// on "final" alone: a pause or a long run of words also settles a piece.

const BREAK_BEFORE = new Set(['and', 'but', 'so', 'because', 'then', 'which', 'or', 'if', 'when', 'while']);
const BREAK_BEFORE_FRENCH = new Set(['et', 'mais', 'ou', 'donc', 'parce', 'puis', 'alors', 'si', 'quand', 'pendant']);
const plain = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');

export class Segmenter {
  constructor({ onLive, onFinal, from = 'en', pauseMs = 1100, maxWords = 18, keepWords = 4 }) {
    Object.assign(this, { onLive, onFinal, pauseMs, maxWords, keepWords });
    this.breaks = from === 'fr' ? BREAK_BEFORE_FRENCH : BREAK_BEFORE;
    this.words = [];
    this.done = []; // words of this session that were already settled
    this.timer = null;
  }

  // transcript: everything heard since the recogniser last started.
  update(transcript, isFinal = false) {
    const words = transcript.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return;
    const changed = words.join(' ') !== this.words.join(' ');
    if (changed && this.done.length && this.#startedOver(words)) {
      // The recogniser dropped its old text: keep what was still pending.
      this.#settle(this.#pending().length);
      this.done = [];
    }
    this.words = words;
    // A correction made already-settled text shorter: don't swallow what comes next.
    if (this.done.length > words.length) this.done = words.slice();

    if (isFinal) return this.flush();

    while (this.#pending().length > this.maxWords) this.#settle(this.#cutPoint(this.#pending()));
    if (!changed) return;
    clearTimeout(this.timer);
    if (this.#pending().length) {
      this.onLive(this.#pending().join(' '));
      this.timer = setTimeout(() => this.flush(), this.pauseMs);
    }
  }

  flush() {
    clearTimeout(this.timer);
    this.#settle(this.#pending().length);
  }

  // Call when the recogniser stops; its next transcript starts from nothing.
  endSession() {
    this.flush();
    this.words = [];
    this.done = [];
  }

  #pending() {
    return this.words.slice(this.done.length);
  }

  #settle(count) {
    const piece = this.#pending().slice(0, count);
    if (!piece.length) return;
    this.done = this.words.slice(0, this.done.length + count);
    this.onFinal(piece.join(' '));
  }

  #startedOver(words) {
    const n = Math.min(words.length, this.done.length);
    let same = 0;
    for (let i = 0; i < n; i++) if (plain(words[i]) === plain(this.done[i])) same++;
    if (same / n < 0.3) return true;
    return words.length < this.done.length * 0.6;
  }

  // Prefer to cut after punctuation or before a joining word, not mid-phrase.
  #cutPoint(pending) {
    const last = pending.length - this.keepWords;
    for (let i = last; i >= 6; i--) {
      if (/[.?!,;:]$/.test(pending[i - 1]) || this.breaks.has(plain(pending[i]))) return i;
    }
    return last;
  }
}

// The translator was trained on written text, so give it a capital letter and
// closing punctuation. Only unmistakable question openings get a question mark.
const AUX = "(?:is|are|am|was|were|do|does|did|can|could|will|would|should|have|has|don't|didn't|isn't|aren't|can't|won't)";
const QUESTION = new RegExp(
  `^(?:(?:and|so|but|well|okay|yeah),? )?(?:${AUX} (?:i|you|he|she|it|we|they|this|that|there|the|your|my|his|her|our|their)\\b` +
  `|(?:who|what|where|when|why|which)(?:'s|'re|'d| ${AUX})\\b` +
  `|how (?:much|many|long|old|far|often|about|come|is|are|was|were|do|does|did|can|could|will|would|should)\\b)`, 'i');

// People pause to think in the middle of a sentence, which cuts it in two.
// Translated apart, both halves lose their meaning; together they read well.
// A "yeah" or "okay" at the seam is a new sentence more often than not.
const ASIDES = new Set(['yeah', 'yes', 'yep', 'yup', 'no', 'nope', 'well', 'okay', 'ok', 'oh', 'hm', 'hmm', 'mm', 'uh', 'um', 'right', 'alright', 'anyway']);
const ASIDES_FRENCH = new Set(['oui', 'ouais', 'non', 'si', 'bon', 'ben', 'bah', 'ok', 'okay', "d'accord", 'voilà', 'ah', 'oh', 'euh', 'hein', 'enfin', 'bref']);

export function joinable(before, after, from = 'en') {
  const asides = from === 'fr' ? ASIDES_FRENCH : ASIDES;
  const end = (w) => plain(w.replace(/’/g, "'"));
  const a = before.trim();
  const b = after.trim();
  if (!a || !b || /[.?!…]$/.test(a)) return false;
  return !asides.has(end(a.split(/\s+/).pop())) && !asides.has(end(b.split(/\s+/)[0]));
}

export function joined(before, after) {
  const rest = after.trim().replace(/^\S+/, (w) => (/^I(?:'|$)/.test(w) ? w : w.toLowerCase()));
  return before.trim() + ' ' + rest;
}

export function tidy(text) {
  let t = text.trim().replace(/\s+/g, ' ').replace(/’/g, "'");
  if (!t) return '';
  t = t[0].toUpperCase() + t.slice(1);
  t = t.replace(/\bi\b(?=$|[ '])/g, 'I');
  if (!/[.?!…]$/.test(t)) t = t.replace(/[,;:]$/, '') + (QUESTION.test(t) ? '?' : '.');
  return t;
}
