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

  // The known person who sounds most like this voice, and how alike they are:
  // [number, likeness], or [null, likeness] when nobody is even close.
  closest(voice) {
    let best = [null, 0.15];
    for (const person of this.#known) {
      const alike = similarity(person.sum, voice);
      if (alike > best[1]) best = [person.id, alike];
    }
    return best;
  }

  // Is one of the chosen people talking, judging by a second or so of sound?
  // true or false when it is clear, null when it is not. Measured on 12 meetings:
  // 1 in 75 of other people's sentences passes for a chosen person's this early.
  isChosen(voice, chosen) {
    let ours = -1;
    let others = -1;
    for (const person of this.#known) {
      const alike = similarity(person.sum, voice);
      if (chosen.has(person.id)) ours = Math.max(ours, alike);
      else others = Math.max(others, alike);
    }
    if (ours >= 0.3 && ours >= others + 0.1) return true;
    return others > ours ? false : null;
  }

  // In a crowd, forget the unnamed voice heard least to make room for a new one.
  #room(keep) {
    if (this.#known.length < MOST) return true;
    const spare = this.#known.filter((p) => !keep.has(p.id)).sort((a, b) => a.heard - b.heard)[0];
    if (!spare) return false;
    this.#known.splice(this.#known.indexOf(spare), 1);
    return true;
  }

  // Voices saved on this phone from earlier days: [{ id, voice, heard }].
  restore(saved) {
    for (const { id, voice, heard } of saved) {
      if (!Number.isInteger(id) || this.#known.some((p) => p.id === id)) continue;
      this.#known.push({ id, sum: Float32Array.from(voice), heard: heard || 1 });
      this.#next = Math.max(this.#next, id + 1);
    }
  }

  // The voices of these numbers, to save.
  saved(ids) {
    return this.#known.filter((p) => ids.has(p.id)).map((p) => ({ id: p.id, voice: p.sum, heard: p.heard }));
  }

  // A voice recorded on purpose, quiet and close: a new person, or more of
  // someone already known. It counts for more than any one sentence does.
  teach(voice, seconds, id = null) {
    let person = this.#known.find((p) => p.id === id);
    if (!person) {
      person = { id: this.#next++, sum: new Float32Array(voice.length), heard: 0 };
      this.#known.push(person);
    }
    voice.forEach((v, i) => { person.sum[i] += v * seconds; });
    person.heard += seconds;
    return person.id;
  }

  forget(id) {
    const at = this.#known.findIndex((p) => p.id === id);
    if (at >= 0) this.#known.splice(at, 1);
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

// Following some people: only their words are shown. A line waits out of sight
// until its voice is known, and when that stays unclear, the closest voice decides.
export function isOther(line, chosen) {
  if (!chosen.size || !line.heard) return false;
  return !(line.told ? chosen.has(line.person ?? line.closest) : line.talking);
}

// A sentence still being spoken, and whether a chosen person is talking now:
// true, false, or null when that is unclear. People often take over without a
// pause, and then one sentence holds the words of both until it is divided.
export function heardTalking(line, ours) {
  if (ours && !line.others) line.talking = (line.talking || 0) + 1; // after someone else: wait
  if (ours !== false) return;
  line.others = true;
  if (line.talking > 1) line.held = true; // theirs so far: keep that, add nothing
  else line.talking = 0;                  // taken for them by mistake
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
