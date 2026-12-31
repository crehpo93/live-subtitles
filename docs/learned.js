// Words that belong to the people using this phone: the names, places and other
// words the listener does not know. They come from two places:
// - someone writes them in Settings, or
// - with "Learn from conversations" on, the app notices names it keeps hearing
//   and offers them there, to be confirmed or corrected.
// Then, when the listener was not sure of what it heard, these words are compared
// with the sound: if one of them fits nearly as well, it was probably that one.
//
// Learning entirely by itself was tried too, and put right hardly more than it
// spoiled: a name always misheard is never learned. See dev/learning/measured.md.
//
// Only single words are ever kept, with how often each was heard. Never sound,
// never sentences, never who said them. They stay on this phone.
//
// Nothing here loads or runs a model, so it can be tested alone.

const plain = (text) => text.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '');

// ---------- The words, kept on this phone ----------

const TIMES = 3;           // heard this often before it is offered
const MOST_NOTICED = 200;  // names remembered at most, per language
const MOST_ADDED = 60;
const STALE = 60;          // days without hearing a name before it is forgotten
const DAY = 86400e3;
const texts = (list) => (Array.isArray(list) ? list.filter((w) => typeof w === 'string' && w) : []);

export class Learned {
  // `saved` is what pack() gave earlier.
  constructor(saved = '', now = Date.now()) {
    this.added = [];           // [{ word, as }]: `as` is how it was written when misheard
    this.noticed = {};         // language -> Map(sound -> { forms: { word: times }, day })
    this.unwanted = new Set(); // refused by hand: never offered again
    let from = null;
    try { from = JSON.parse(saved || 'null'); } catch { /* start empty */ }
    if (!from || typeof from !== 'object') return;
    for (const { word, as } of Array.isArray(from.added) ? from.added : []) {
      if (this.add(word)) this.added[this.added.length - 1].as = texts(as);
    }
    this.unwanted = new Set(texts(from.unwanted));
    const today = Math.floor(now / DAY);
    for (const language of ['en', 'es', 'fr']) {
      const list = from.noticed?.[language];
      if (!Array.isArray(list)) continue;
      const fresh = list.filter((n) => n && typeof n.sound === 'string' && n.forms && typeof n.forms === 'object' && today - n.day < STALE);
      this.noticed[language] = new Map(fresh.map(({ sound, forms, day }) => [sound, { forms, day }]));
    }
  }

  pack() {
    const noticed = Object.fromEntries(Object.entries(this.noticed).map(([language, list]) =>
      [language, [...list].map(([sound, { forms, day }]) => ({ sound, forms, day }))]));
    return JSON.stringify({ added: this.added, unwanted: [...this.unwanted], noticed });
  }

  // Names heard in a phrase. The same name is written in several ways, so they
  // are counted together by how they sound.
  notice(language, names, now = Date.now()) {
    const list = this.noticed[language] ??= new Map();
    for (const name of names) {
      const sound = soundOf(plain(name), language);
      const known = list.get(sound) ?? { forms: {} };
      known.forms[name] = (known.forms[name] || 0) + 1;
      known.day = Math.floor(now / DAY);
      list.set(sound, known);
    }
    if (list.size <= MOST_NOTICED) return;
    const least = [...list].sort(([, a], [, b]) => times(a) - times(b) || a.day - b.day);
    for (const [sound] of least.slice(0, list.size - MOST_NOTICED)) list.delete(sound);
  }

  // Names to offer, the most heard first. `names` are those of the people: known already.
  offers(language, names = []) {
    const known = new Set([...names, ...this.added.flatMap(({ word, as }) => [word, ...as])].flatMap((w) => [w, ...w.split(/[ -]/)]).map((w) => soundOf(plain(w), language)));
    return [...this.noticed[language] ?? []]
      .filter(([sound, n]) => times(n) >= TIMES && !known.has(sound) && !this.unwanted.has(sound))
      .sort(([, a], [, b]) => times(b) - times(a))
      .map(([sound, n]) => ({ sound, word: Object.entries(n.forms).sort(([, a], [, b]) => b - a)[0][0], times: times(n) }));
  }

  // `offer` is the one it corrects: from then on, that spelling points to this word.
  add(word, offer = null) {
    const tidy = String(word ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
    if (!/^\p{L}[\p{L}'’ -]{1,29}$/u.test(tidy) || plain(tidy).length < 3) return false;
    const before = this.added.find((w) => plain(w.word) === plain(tidy));
    const as = new Set(before?.as);
    if (offer && plain(offer.word) !== plain(tidy)) as.add(offer.word);
    this.added = [...this.added.filter((w) => w !== before), { word: tidy, as: [...as] }].slice(-MOST_ADDED);
    return true;
  }

  remove(word) { this.added = this.added.filter((w) => w.word !== word); }

  refuse(language, { sound }) {
    this.noticed[language]?.delete(sound);
    this.unwanted.add(sound);
  }

  forgetNoticed() {
    this.noticed = {};
    this.unwanted.clear();
  }

  // What the listener looks for: the words added, and the names of the people.
  known(names = []) {
    const added = new Set(this.added.map(({ word }) => plain(word)));
    return [...this.added, ...names.filter((n) => plain(n).length >= 3 && !added.has(plain(n))).map((word) => ({ word, as: [] }))];
  }
}
const times = ({ forms }) => Object.values(forms).reduce((a, b) => a + b, 0);

// ---------- What the listener wrote, word by word ----------

// `trace.pieces` holds each piece written: { text, at (moment), sure }.
// After an apostrophe French starts a new word: l'anniversaire, d'Omar.
export function wordsOf(pieces, language) {
  const words = [];
  let word = null;
  let before = '';
  pieces.forEach(({ text, sure }, i) => {
    const inside = language === 'fr' && /['’]$/.test(before);
    if (!word || text.startsWith('▁') || inside) words.push(word = { text: '', first: i, end: i, sure: 0, inside });
    word.text += text.replace(/▁/g, '');
    word.end = i + 1;
    word.sure = Math.min(word.sure, sure);
    before = text;
  });
  return words.filter((w) => w.text);
}

// How usual a word is, from its place in the list (the n-th word is about n
// times rarer than the first).
export function usualness(list) {
  const place = new Map(list.split(' ').map((w, i) => [plain(w), i]));
  const RAREST = 0.05 / (place.size * 2);
  return { has: (key) => place.has(key), share: (key) => (place.has(key) ? 0.05 / (place.get(key) + 10) : RAREST) };
}

// Names in what was written: a capital that no sentence starts with, on a word
// that is not one everybody uses.
export function namesIn(words, usual) {
  return words.filter(({ text, inside }, i) => (inside || (i && !/[.?!…]$/.test(words[i - 1].text)))
    && /^\p{Lu}\p{L}*\p{Ll}\p{L}*[.,?!;:…]*$/u.test(text) && plain(text).length >= 4 && !usual.has(plain(text)))
    .map(({ text }) => text.replace(/[^\p{L}]+$/u, ''));
}

// ---------- Splitting a word the way the listener writes ----------

export function splitter(texts) {
  const number = new Map(texts.map((text, i) => [text, i]));
  // The listener's pieces were made by joining the most frequent pairs first,
  // which are the ones with the lowest numbers.
  const one = (word, inside) => {
    const parts = [...(inside ? word : `▁${word}`)];
    for (;;) {
      let best = null;
      for (let i = 0; i + 1 < parts.length; i++) {
        const joined = number.get(parts[i] + parts[i + 1]);
        if (joined !== undefined && (!best || joined < best.joined)) best = { joined, i };
      }
      if (!best) break;
      parts.splice(best.i, 2, parts[best.i] + parts[best.i + 1]);
    }
    return parts.every((p) => number.has(p)) ? parts.map((p) => number.get(p)) : null;
  };
  return (text, inside = false) => {
    const all = text.replace(/’/g, "'").split(/[ -]+/).filter(Boolean).map((word, i) => {
      const here = inside && !i;
      return one(word, here) ?? one(word.normalize('NFD').replace(/\p{M}/gu, ''), here);
    });
    return all.length && all.every(Boolean) ? all.flat() : null;
  };
}

// ---------- How well a word fits the sound ----------

const HOPELESS = -25; // no need to follow a way this unlikely

const logSum = (scores, from, to) => {
  let most = -Infinity;
  for (let i = from; i < to; i++) if (scores[i] > most) most = scores[i];
  let sum = 0;
  for (let i = from; i < to; i++) sum += Math.exp(scores[i] - most);
  return most + Math.log(sum);
};

// For listeners with a speller. `spell(moment, state)` gives { scores, next(piece) }.
// With `jumps`, the scores after the blank say how far ahead to listen next.
export async function fitSpelled({ spell, blank, jumps }, state, ids, from, to) {
  let here = new Float64Array(to + 1).fill(-Infinity);
  here[from] = 0;
  for (let u = 0; ; u++) {
    const after = new Float64Array(to + 1).fill(-Infinity);
    const better = (row, at, score) => { const t = Math.min(at, to); if (score > row[t]) row[t] = score; };
    let next = null;
    for (let t = from; t < to; t++) {
      if (here[t] < HOPELESS) continue;
      const step = await spell(t, state);
      next ??= step.next;
      const { scores } = step;
      const all = logSum(scores, 0, blank + 1);
      const quiet = here[t] + scores[blank] - all;
      const written = u < ids.length ? here[t] + scores[ids[u]] - all : -Infinity;
      if (!jumps) {
        better(here, t + 1, quiet);
        better(after, t, written);
        continue;
      }
      const far = logSum(scores, blank + 1, scores.length);
      for (let d = 0; d < scores.length - blank - 1; d++) {
        const jump = scores[blank + 1 + d] - far;
        if (d) better(here, t + d, quiet + jump);
        better(after, t + d, written + jump);
      }
    }
    if (u === ids.length) return here[to];
    if (!next) return -Infinity;
    state = next(ids[u]);
    here = after;
  }
}

// For listeners that write one step at a time, each on its own.
export function fitSteps({ scores, width, blank }, ids, from, to) {
  const at = (t, k) => scores[t * width + k];
  const places = 2 * ids.length + 1; // blank, piece, blank, piece, … blank
  let row = new Float64Array(places).fill(-Infinity);
  for (let t = from; t < to; t++) {
    const next = new Float64Array(places).fill(-Infinity);
    for (let p = 0; p < places; p++) {
      const id = p % 2 ? ids[(p - 1) / 2] : blank;
      let best = t === from ? (p < 2 ? 0 : -Infinity) : row[p];
      if (t > from && p) best = Math.max(best, row[p - 1]);
      if (t > from && p % 2 && p > 1 && ids[(p - 3) / 2] !== id) best = Math.max(best, row[p - 2]);
      next[p] = best + at(t, id);
    }
    row = next;
  }
  return Math.max(row[places - 1], row[places - 2] ?? -Infinity);
}

// ---------- Was it one of their words? ----------

// Roughly how a word sounds, so that « au marché » can be told to be near « Omar ».
const SOUNDS = {
  fr: [[/eau|au/g, 'o'], [/ph/g, 'f'], [/ch|sh/g, 'x'], [/qu|q|k|c(?![eiy])/g, 'k'], [/gu(?=[eiy])/g, 'g'], [/c(?=[eiy])|z/g, 's'], [/g(?=[eiy])/g, 'j'],
    [/ou|w/g, 'u'], [/oi/g, 'ua'], [/(?:[ae]n|[ae]m)(?![aeiouynm])/g, 'A'], [/o[nm](?![aeiouynm])/g, 'O'], [/(?:ai|ei|i|y|u)[nm](?![aeiouynm])/g, 'I'],
    [/ai|ei|e(?:r|z|t|s)$/g, 'e'], [/y/g, 'i'], [/h/g, ''], [/^(.{2,}?)(?:e|es|[tdsxp])$/, '$1']],
  en: [[/ph/g, 'f'], [/ck|qu|q|c(?![eiy])/g, 'k'], [/c(?=[eiy])|z/g, 's'], [/gh|wh/g, ''], [/ee|ea|ie|y/g, 'i'], [/oo|ou|ow/g, 'u'], [/ai|ay|ei/g, 'e'], [/au|aw/g, 'o'], [/^(.{2,})e$/, '$1']],
  es: [[/v/g, 'b'], [/h/g, ''], [/qu|k|c(?![eih])/g, 'k'], [/z|c(?=[ei])/g, 's'], [/ll/g, 'y'], [/gu(?=[ei])/g, 'g'], [/g(?=[ei])/g, 'j'], [/w/g, 'u']],
};
export function soundOf(word, language) {
  let sound = word.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
  for (const [find, put] of SOUNDS[language] || []) sound = sound.replace(find, put);
  return sound.replace(/(.)\1+/g, '$1');
}

export function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length] / Math.max(a.length, b.length);
}

// Points for and against, learned from the test conversations (dev/learning).
// A listener that is sure of itself by other amounts needs UNSURE set again.
const POINTS = { fit: 0.173, apart: -3.12, more: 0.39, sure: -1.05, usual: -0.25, all: -2.6 };
const ENOUGH = -0.25;
const UNSURE = -0.15;   // the least sure piece of the word, as a logarithm
const FURTHEST = 0.6;   // share of the sounds that may differ
const TRIES = 3;        // the most alike words, for each place
const MOST_WORDS = 3;   // heard, for one of theirs: « au marché » for « Omar »
const PATIENCE = 300;   // milliseconds: on a slow phone the line does not wait longer

// `known` comes from Learned. Gives the changes to make: [{ i, n, word }].
// `fit(first, end, ids)` says how well pieces fit where the words were heard.
export async function recheck(words, known, { language, usual, split, fit, signs = null, patience = PATIENCE }) {
  if (!known.length || !words.length) return [];
  const until = performance.now() + patience;
  const list = known.map(({ word, as }) => ({ word, key: plain(word), sounds: [word, ...as].map((w) => soundOf(plain(w), language)) }));
  const heard = words.map(({ text }) => plain(text));
  // Each word of theirs, and each part of it, is right as it is.
  const right = new Set(known.flatMap(({ word }) => [word, ...word.split(/[ -]/)]).map(plain).filter((w) => w.length > 2));
  const usually = words.map(({ text }) => Math.log(usual.share(plain(text.split(/['’]/)[0])))); // don't is as usual as don
  const distance = ({ key, sounds }, text) => Math.min(apart(key, text), ...sounds.map((s) => apart(s, soundOf(text, language))));
  const found = [];
  for (let i = 0; i < words.length; i++) {
    for (let n = 1; n <= MOST_WORDS && i + n <= words.length; n++) {
      const span = words.slice(i, i + n);
      if (n > 1 && (/[.?!,;:…]$/.test(words[i + n - 2].text) || span[n - 1].inside)) break; // not one word
      const text = heard.slice(i, i + n).join('');
      const sure = Math.min(...span.map((w) => w.sure));
      if (text.length < 2 || sure > UNSURE) continue;
      const alike = list.filter((k) => k.key !== text)
        // « Omar » is right already, unless it is the start of « Omar Sy ».
        .filter((k) => !heard.slice(i, i + n).some((h) => right.has(h) && !(k.key.includes(h) && k.key.length > text.length)))
        .map((k) => ({ ...k, apart: distance(k, text) }))
        // Several words for one of theirs: each of them must bring it nearer.
        .filter((k) => k.apart <= FURTHEST && (n === 1 || k.apart < Math.min(distance(k, heard.slice(i, i + n - 1).join('')), distance(k, heard.slice(i + 1, i + n).join(''))))).sort((a, b) => a.apart - b.apart).slice(0, TRIES);
      if (!alike.length) continue;
      const [first, end] = [span[0].first, span[n - 1].end];
      const before = await fit(first, end, null);
      for (const k of alike) {
        let best = -Infinity;
        for (const form of new Set([k.word, k.word.toLowerCase()])) {
          if (performance.now() > until) return choose(found);
          const ids = split(form, span[0].inside);
          if (ids) best = Math.max(best, await fit(first, end, ids));
        }
        const gain = best - before;
        if (!(gain > -20)) continue;
        const rarest = Math.min(...usually.slice(i, i + n));
        const points = POINTS.all + POINTS.fit * gain + POINTS.apart * k.apart + POINTS.more * (n - 1) + POINTS.sure * sure + POINTS.usual * rarest;
        signs?.push({ i, n, word: k.word, gain, apart: k.apart, sure, usually: rarest, points });
        if (points > ENOUGH) found.push({ i, n, points, word: k.word });
      }
    }
  }
  return choose(found);
}

// The best change for each place.
function choose(found) {
  const taken = new Set();
  return found.sort((a, b) => b.points - a.points).filter(({ i, n }) => {
    const places = Array.from({ length: n }, (_, k) => i + k);
    if (places.some((p) => taken.has(p))) return false;
    for (const p of places) taken.add(p);
    return true;
  }).sort((a, b) => a.i - b.i);
}

// The pieces with the changes made, as text for the listener to tidy. Marks
// after a word stay, and so does the capital of a sentence's first word.
export function rewrite(words, changes) {
  const out = [];
  for (let i = 0; i < words.length; i++) {
    const change = changes.find((c) => c.i === i);
    let { text } = words[i];
    if (change) {
      const last = words[i + change.n - 1].text;
      text = change.word + (last.match(/[.,?!;:…]+$/)?.[0] ?? '');
      if (/^\p{Lu}/u.test(words[i].text) && (!i || /[.?!]$/.test(words[i - 1].text))) text = text[0].toUpperCase() + text.slice(1);
    }
    out.push((i && !words[i].inside ? ' ' : '') + text);
    if (change) i += change.n - 1;
  }
  return out.join('').replace(/\s+([.,?!])/g, '$1');
}
