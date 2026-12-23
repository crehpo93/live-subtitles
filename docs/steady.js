// Keeps a subtitle still while someone is speaking. Every guess translates the
// sentence so far from the start, so words already on screen kept being swapped
// ("I was talking… Yesterday I was talking…"), which is hard to read. Here:
// - the last word of a guess waits, as it is the one that changes most;
// - words on screen stay, unless the new guess agrees with the one before it,
//   or has disagreed with the screen three times.
// Measured on 14 sentences (dev/steady.mjs): 0.14 words rewritten for each word
// said into Spanish, was 0.86; 0.33 into English, was 1.19. About one word later.
// The settled translation does not come through here: it is always shown whole.

const split = (text) => text.split(/\s+/).filter(Boolean);
const plain = (word) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
function alike(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && plain(a[i]) === plain(b[i])) i++;
  return i;
}
const PATIENCE = 3;

export class Steady {
  #shown = [];
  #before = [];
  #against = 0;

  // A new guess -> what to show.
  next(guess) {
    const words = split(guess);
    const agreed = alike(words, this.#before);
    this.#before = words;
    const ready = words.slice(0, Math.max(1, words.length - 1));
    if (alike(ready, this.#shown) === this.#shown.length) this.#show(ready);
    else if (ready.length > this.#shown.length && (agreed >= this.#shown.length || ++this.#against >= PATIENCE)) this.#show(ready);
    return this.#shown.join(' ').replace(/[.,;:…]+$/, ''); // the sentence is not over yet
  }

  #show(words) {
    this.#shown = words;
    this.#against = 0;
  }
}
