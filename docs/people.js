// Decides which person a voice belongs to. Each phrase arrives as a "voice": a
// list of numbers that comes out similar whenever the same person speaks.
const MOST = 8;

// How alike a phrase must be to someone's voice. Short phrases say less about a
// voice, so they are held to less, and never introduce somebody new. These
// numbers were chosen on recordings of 16 people: a wrong name is worse than none.
const enough = (seconds) => Math.min(0.42, 0.28 + 0.07 * seconds);
const UNSURE = 0.28;
const LONG_ENOUGH = 1.2;

export class People {
  #known = []; // { id, sum, heard }
  #next = 1;

  // Returns the person's number, or null when it is impossible to tell.
  // `keep` holds the numbers that have names: those are never given up.
  whose(voice, seconds, keep = new Set()) {
    let best = null;
    let likeness = -1;
    for (const person of this.#known) {
      const alike = similarity(person.sum, voice);
      if (alike > likeness) [best, likeness] = [person, alike];
    }
    const sure = likeness >= enough(seconds);
    if (!sure && seconds >= LONG_ENOUGH && this.#room(keep)) {
      best = { id: this.#next++, sum: new Float32Array(voice.length), heard: 0 };
      this.#known.push(best);
    } else if (!sure && likeness < UNSURE) {
      return null;
    }
    // Learn only from phrases that tell us something.
    if (best && (sure || best.heard === 0) && seconds >= 1) {
      voice.forEach((v, i) => { best.sum[i] += v * Math.min(seconds, 4); });
      best.heard += seconds;
    }
    return best?.id ?? null;
  }

  // How alike a voice is to everyone known: number -> likeness.
  likeness(voice) {
    return new Map(this.#known.map((person) => [person.id, similarity(person.sum, voice)]));
  }

  // In a crowd, forget the unnamed voice heard least to make room for a new one.
  #room(keep) {
    if (this.#known.length < MOST) return true;
    const spare = this.#known.filter((p) => !keep.has(p.id)).sort((a, b) => a.heard - b.heard)[0];
    if (!spare) return false;
    this.#known.splice(this.#known.indexOf(spare), 1);
    return true;
  }

  // Two numbers turned out to be one person.
  join(keep, gone) {
    const a = this.#known.find((p) => p.id === keep);
    const b = this.#known.find((p) => p.id === gone);
    if (!a || !b || a === b) return;
    b.sum.forEach((v, i) => { a.sum[i] += v; });
    a.heard += b.heard;
    this.#known.splice(this.#known.indexOf(b), 1);
  }
}

function similarity(a, b) {
  let dot = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  return dot / (Math.sqrt(aa * bb) || 1);
}
