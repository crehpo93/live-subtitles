// Film-style subtitles: a short piece at a time, long enough to read, then gone.
// Live speech makes that harder than in a film, because the words are still
// changing. So a sentence being spoken shows its latest piece as it grows, and
// when people talk faster than anyone reads, pieces stay up for less time but
// none is left out.

const COMMON = 60;      // ms per letter: about 17 letters a second, as film subtitles are made for
const HURRIED = 40;     // when more is waiting
const SHORTEST = 1200;
const SHORTEST_HURRIED = 700;
const LINGER = 2000;    // the last piece stays a little longer when nobody follows
const HIDDEN_WAIT = 5000; // a line of someone who is not being followed

// Cuts a line into pieces of at most `most` letters, after punctuation where
// there is some, or before a joining word, so that each piece reads by itself.
const JOINING = /^(?:y|e|o|u|pero|porque|que|cuando|si|aunque|and|but|or|because|that|when|if|so|which)$/i;
export function pieces(text, most = 84) {
  const out = [];
  let words = text.trim().split(/\s+/).filter(Boolean);
  while (words.join(' ').length > most) {
    let fits = 1;
    let size = words[0].length;
    while (fits < words.length && size + 1 + words[fits].length <= most) size += 1 + words[fits++].length;
    let cut = fits;
    let best = 0;
    for (let i = Math.max(1, Math.ceil(fits * 0.4)); i <= fits && i < words.length; i++) {
      const score = /[.?!…]["”»]?$/.test(words[i - 1]) ? 3 : /[,;:]$/.test(words[i - 1]) ? 2 : JOINING.test(words[i]) ? 1 : 0;
      if (score && score >= best) [cut, best] = [i, score];
    }
    if (!best && words.length - cut === 1 && cut > 2) cut--; // never one word alone at the end
    out.push(words.slice(0, cut).join(' '));
    words = words.slice(cut);
  }
  if (words.length) out.push(words.join(' '));
  return out;
}

export class Film {
  #queue = [];         // { id, text, pieces, at, final, added, from }
  #gone = new Set();   // lines already shown to the end
  #since = 0;          // when the piece on screen appeared
  #on = null;          // `id:piece` on screen
  #most;
  #hidden;
  #show;

  // show({ id, text } or null); hidden(id): is this line left out right now?
  constructor({ show, hidden = () => false, most = () => 84 }) {
    this.#show = show;
    this.#hidden = hidden;
    this.#most = most;
  }

  // New words for a line, or better ones.
  update(id, text, final, now) {
    if (this.#gone.has(id) || !text.trim()) return;
    let item = this.#queue.find((i) => i.id === id);
    if (!item) this.#queue.push(item = { id, at: 0, final: false, added: now, from: 0 });
    item.text = text;
    item.pieces = pieces(text, this.#most());
    item.final ||= final;
    if (item.from) { // the beginning was on screen already
      let end = 0;
      item.at = item.pieces.findIndex((p) => (end += p.length + 1) > item.from + 1);
      if (item.at < 0) item.at = item.pieces.length - 1;
      item.from = 0;
    }
    item.at = Math.min(item.at, item.pieces.length - 1);
    this.tick(now);
  }

  remove(id, now) {
    this.#queue = this.#queue.filter((i) => i.id !== id);
    this.tick(now);
  }

  // The second half of a sentence went back to the line of the first half.
  join(first, second, shown, now) {
    const waiting = this.#queue.find((i) => i.id === second);
    if (this.#queue.some((i) => i.id === first)) return this.remove(second, now);
    if (!waiting) return;
    this.#gone.delete(first);
    Object.assign(waiting, { id: first, from: shown });
    if (this.#on === `${second}:${waiting.at}`) this.#on = `${first}:${waiting.at}`;
  }

  // One line turned out to be two people's.
  split(id, others) {
    if (this.#gone.has(id)) for (const other of others) this.#gone.add(other);
  }

  clear() {
    this.#queue = [];
    this.#on = null;
    this.#show(null);
  }

  // Call often: moves on when the piece on screen has been there long enough.
  tick(now) {
    this.#queue = this.#queue.filter((i) => !(this.#hidden(i.id) && i.final && now - i.added > HIDDEN_WAIT));
    for (;;) {
      const item = this.#queue.find((i) => !this.#hidden(i.id));
      if (!item) return this.#put(null, now);
      const text = item.pieces[item.at];
      this.#put(item, now);
      const waiting = this.#queue.reduce((sum, i) => sum + (this.#hidden(i.id) ? 0 : i === item ? i.pieces.slice(i.at + 1).join(' ').length : i.text.length), 0);
      const hurry = waiting > this.#most();
      const enough = Math.max(hurry ? SHORTEST_HURRIED : SHORTEST, text.length * (hurry ? HURRIED : COMMON));
      const last = item.at === item.pieces.length - 1;
      if (last && !item.final) return;
      if (now - this.#since < enough + (last && !waiting ? LINGER : 0)) return;
      if (!last) item.at++;
      else {
        this.#queue.splice(this.#queue.indexOf(item), 1);
        this.#gone.add(item.id);
      }
    }
  }

  #put(item, now) {
    const on = item && `${item.id}:${item.at}`;
    if (on !== this.#on) {
      this.#on = on;
      this.#since = now;
    }
    this.#show(item && { id: item.id, text: item.pieces[item.at] });
  }
}
