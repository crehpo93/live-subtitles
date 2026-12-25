// Decides whether a phrase was in the other language, from what the listener
// itself worked out about it. No listening happens here, so it can be tested alone.
import words from './spanish-words.js';

// How much the sound sounds like the listener's own language: above `th`, it
// is; below, it is the other one. `signals` are the listener's inner signals
// averaged over the phrase, `sure` how sure it was of each piece it wrote.
export function languageScore({ w, b }, signals, sure, seconds) {
  let z = b;
  for (let i = 0; i < signals.length; i++) z += w[i] * signals[i];
  const mean = sure.length ? sure.reduce((a, v) => a + v, 0) / sure.length : -3;
  return z + w[signals.length] * mean + w[signals.length + 1] * (sure.length / seconds);
}

// The Spanish listener hears English as made-up words, but Spanish as real
// ones. So real words can save a phrase whose sound was a little odd, such as
// an unusual voice. Only words of four letters or more count: English often
// comes out as "y", "no", "que". The English listener makes whole English
// sentences out of Spanish, so its words prove nothing and are not looked at.
const known = new Set(words.split(' '));
const REAL_WORDS = 2;    // at least this many
const REAL_SHARE = 0.4;  // and this share of the long words written
const DOUBT = 1;         // how far below `th` words may still save it
export function realSpanish(text) {
  const long = (text.toLowerCase().match(/\p{L}+/gu) || []).filter((w) => w.length >= 4);
  const real = long.filter((w) => known.has(w)).length;
  return real >= REAL_WORDS && real >= REAL_SHARE * long.length;
}

export function otherLanguage({ score, th, wordsTell }, text, seconds) {
  if (score === undefined) return false;
  const brief = seconds < 2.2;
  const least = brief ? th[0] : seconds < 5 ? th[1] : th[2];
  if (score >= least) return false;
  return !(wordsTell && !brief && score > least - DOUBT && realSpanish(text));
}
