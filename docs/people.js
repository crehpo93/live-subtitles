// Decides which person each phrase belongs to. A phrase arrives as a "voice": a
// list of numbers that comes out similar whenever the same person speaks.
//
// One phrase says little: many are short, or hold two people at once. Judged one
// by one they made 46 people out of 4. So after every phrase the whole
// conversation is grouped again, and phrases that were given to the wrong person
// are corrected. Measured on 34 meetings: see dev/speaker-count.md.

const ALIKE = 0.35;      // two groups at least this alike, on average, are one person
const TELLING = 1.2;     // seconds: shorter phrases never decide who there is, they only join
const MOST_WEIGHT = 4;   // seconds: a long phrase is not worth more than this
const SURE = { few: 4, share: 0.05, most: 12 }; // seconds of a voice before it is a person: more as the talk gets longer
const JOINS = 0.1;       // how alike a phrase must be to the group it was put in
const JOINS_LOOSE = 0.2; // and to a person it was not grouped with: below this, "not sure who"
const KEPT = 300;        // phrases looked at one by one; older ones are packed together
const NAMED_WEIGHT = 12; // seconds a known voice counts for, however long it was heard

export class People {
  #nodes = [];           // { keys, sum, weight, seconds, id, person, short }: phrases, packed phrases and known voices
  #alike = new Map();    // node -> Map(node -> likeness), so that nothing is compared twice
  #groups = [];          // { id, voice, seconds, nodes }: the people there are now
  #of = new Map();       // phrase -> person's number, or null
  #total = 0;            // seconds of voice heard
  #count = 0;

  // A new phrase. Returns what changed: Map(phrase -> person's number, or null
  // when it is impossible to tell), with this phrase always in it.
  // `keep` holds the numbers that have names: nobody else is ever given those.
  hear(phrase, voice, seconds, keep = new Set()) {
    this.#total += seconds;
    const weight = Math.min(seconds, MOST_WEIGHT);
    this.#add({ keys: [phrase], sum: scaled(voice, weight), weight, seconds, id: null, person: null, short: seconds < TELLING });
    if (this.#nodes.length > KEPT) this.#pack();
    const changed = this.#regroup(keep);
    changed.set(phrase, this.#of.get(phrase) ?? null);
    return changed;
  }

  // The same, for one phrase at a time: only the number it has now.
  whose(voice, seconds, keep) {
    const phrase = `one ${++this.#count}`;
    return this.hear(phrase, voice, seconds, keep).get(phrase);
  }

  personOf(phrase) { return this.#of.get(phrase) ?? null; }

  // The person who sounds most like this voice, and how alike they are:
  // [number, likeness], or [null, likeness] when nobody is even close.
  closest(voice) {
    let best = [null, 0.15];
    for (const { id, voice: known } of this.#known()) {
      const alike = similarity(known, voice);
      if (alike > best[1]) best = [id, alike];
    }
    return best;
  }

  // Is one of the chosen people talking, judging by a second or so of sound?
  // true or false when it is clear, null when it is not. Measured on 12 meetings:
  // 1 in 75 of other people's sentences passes for a chosen person's this early.
  isChosen(voice, chosen) {
    let ours = -1;
    let others = -1;
    for (const { id, voice: known } of this.#known()) {
      const alike = similarity(known, voice);
      if (chosen.has(id)) ours = Math.max(ours, alike);
      else others = Math.max(others, alike);
    }
    if (ours >= 0.3 && ours >= others + 0.1) return true;
    return others > ours ? false : null;
  }

  // This number was given a name: from now on the voice is known, and the number stays with it.
  name(id) {
    if (this.#nodes.some((n) => n.id === id)) return;
    const group = this.#groups.find((g) => g.id === id);
    if (group) this.#addKnown(id, group.voice, group.seconds, new Set(group.nodes));
  }

  // Voices saved on this phone from earlier days: [{ id, voice, heard }].
  restore(saved) {
    for (const { id, voice, heard } of saved) {
      if (!Number.isInteger(id) || this.#nodes.some((n) => n.id === id)) continue;
      this.#addKnown(id, voice, heard || 1);
    }
  }

  // The voices of these numbers, to save.
  saved(ids) {
    return [...ids].map((id) => {
      let voice = null;
      let heard = 0;
      const add = (sum, by, seconds) => {
        voice ??= new Float32Array(sum.length);
        sum.forEach((v, i) => { voice[i] += v * by; });
        heard += seconds;
      };
      const known = this.#nodes.filter((n) => n.id === id);
      for (const n of known) add(n.sum, n.seconds / n.weight, n.seconds);
      // What was heard since then, but not what the known voice was made of.
      for (const n of this.#groups.find((g) => g.id === id)?.nodes || []) {
        if (n.id === null && !n.short && !known.some((k) => k.from?.has(n))) add(n.sum, 1, n.seconds);
      }
      return voice && { id, voice, heard };
    }).filter(Boolean);
  }

  // A voice recorded on purpose, quiet and close: a new person, or more of
  // someone already known. It counts for more than any one sentence does.
  teach(voice, seconds, id = null, keep = new Set()) {
    const known = this.#nodes.find((n) => n.id === id && id !== null);
    if (known) {
      const sum = scaled(known.sum, known.seconds);
      scaled(voice, seconds).forEach((v, i) => { sum[i] += v; });
      const { from } = known;
      this.#remove(known);
      this.#addKnown(id, sum, known.seconds + seconds, from);
      return id;
    }
    const number = id ?? this.#free(keep);
    this.#addKnown(number, voice, seconds);
    return number;
  }

  forget(id) {
    for (const node of this.#nodes.filter((n) => n.id === id)) this.#remove(node);
    if (!this.#groups.some((g) => g.id === id && g.nodes.some((n) => n.id === null))) this.#groups = this.#groups.filter((g) => g.id !== id);
  }

  // Two numbers turned out to be one person. Their voices came out different, so
  // both are remembered as ways this person can sound. Returns what changed.
  join(keep, gone, named = new Set([keep])) {
    this.name(keep);
    this.name(gone);
    for (const node of this.#nodes) if (node.id === gone) node.id = keep;
    return this.#regroup(named);
  }

  // Everyone who can be recognised, whether or not they have spoken today.
  #known() {
    const silent = this.#nodes.filter((n) => n.id !== null && !this.#groups.some((g) => g.id === n.id));
    return [...this.#groups, ...silent.map((n) => ({ id: n.id, voice: n.sum }))];
  }

  #free(keep) {
    const taken = new Set([...keep, ...this.#groups.map((g) => g.id), ...this.#nodes.map((n) => n.id)]);
    let id = 1;
    while (taken.has(id)) id++;
    return id;
  }

  #addKnown(id, voice, seconds, from = null) {
    const weight = Math.min(seconds, NAMED_WEIGHT);
    this.#add({ keys: [], sum: scaled(voice, weight), weight, seconds, id, person: id, short: false, from });
  }

  #add(node) {
    const row = new Map();
    if (!node.short) {
      for (const [other, theirs] of this.#alike) {
        const alike = dot(node.sum, other.sum) / (node.weight * other.weight);
        row.set(other, alike);
        theirs.set(node, alike);
      }
      this.#alike.set(node, row);
    }
    this.#nodes.push(node);
  }

  #remove(node) {
    this.#nodes.splice(this.#nodes.indexOf(node), 1);
    this.#alike.delete(node);
    for (const row of this.#alike.values()) row.delete(node);
  }

  // A long conversation: the oldest phrases of each person become one, so that
  // the work stays the same. Those of nobody in particular are settled for good.
  #pack() {
    const old = this.#nodes.filter((n) => n.id === null).slice(0, KEPT / 3);
    const packs = new Map();
    for (const node of old) {
      this.#remove(node);
      if (node.person === null || node.short) continue;
      const pack = packs.get(node.person);
      if (!pack) packs.set(node.person, { ...node, keys: [...node.keys], sum: node.sum.slice() });
      else {
        pack.keys.push(...node.keys);
        node.sum.forEach((v, i) => { pack.sum[i] += v; });
        pack.weight += node.weight;
        pack.seconds += node.seconds;
      }
    }
    const later = this.#nodes.splice(0);
    for (const pack of packs.values()) {
      for (const node of later) if (node.from && old.some((n) => node.from.has(n) && n.person === pack.person)) node.from.add(pack);
      this.#add(pack);
    }
    this.#nodes.push(...later); // oldest first
  }

  // Joins the two most alike groups again and again, until none are alike enough.
  #gather() {
    const nodes = [...this.#alike.keys()];
    const n = nodes.length;
    const groups = nodes.map((node) => ({ nodes: [node], weight: node.weight, id: node.id }));
    const alike = nodes.map((node, i) => Float32Array.from(nodes, (other, j) => (i === j || apart(groups[i], groups[j]) ? -9 : this.#alike.get(node).get(other))));
    const nearest = alike.map(top);
    const left = nodes.map(() => true);
    for (;;) {
      let a = -1;
      for (let i = 0; i < n; i++) if (left[i] && (a < 0 || alike[i][nearest[i]] > alike[a][nearest[a]])) a = i;
      if (a < 0 || !(alike[a][nearest[a]] >= ALIKE)) break;
      const b = nearest[a];
      const [one, two] = [groups[a], groups[b]];
      const id = one.id ?? two.id;
      for (let k = 0; k < n; k++) {
        if (!left[k] || k === a || k === b) continue;
        // Two people with names never become one.
        alike[a][k] = alike[k][a] = apart({ id }, groups[k]) ? -9 : (alike[a][k] * one.weight + alike[b][k] * two.weight) / (one.weight + two.weight);
      }
      groups[a] = { nodes: [...one.nodes, ...two.nodes], weight: one.weight + two.weight, id };
      left[b] = false;
      alike[b].fill(-9);
      for (let k = 0; k < n; k++) {
        alike[k][b] = -9;
        if (!left[k]) continue;
        if (k === a || nearest[k] === a || nearest[k] === b) nearest[k] = top(alike[k]);
        else if (alike[k][a] > alike[k][nearest[k]]) nearest[k] = a;
      }
    }
    return groups.filter((_, i) => left[i]);
  }

  #regroup(keep) {
    const enough = Math.min(SURE.most, SURE.few + SURE.share * this.#total);
    const people = [];
    for (const { nodes, id } of this.#gather()) {
      const seconds = nodes.reduce((sum, n) => sum + (n.id === null ? n.seconds : 0), 0);
      if (id === null && seconds < enough) continue;
      const same = id !== null && people.find((p) => p.id === id); // someone with two ways of sounding
      if (same) {
        same.nodes.push(...nodes);
        same.ways.push(total(nodes));
      } else people.push({ id, nodes, ways: [total(nodes)] });
    }

    // Everyone keeps the number they had: the one most of their words were under.
    const shared = [];
    for (const person of people) {
      if (person.id !== null) continue;
      const before = new Map();
      for (const n of person.nodes) if (n.person !== null) before.set(n.person, (before.get(n.person) || 0) + n.seconds);
      for (const [id, seconds] of before) shared.push({ person, id, seconds });
    }
    const taken = new Set([...keep, ...this.#nodes.map((n) => n.id), ...people.map((p) => p.id)]);
    for (const { person, id } of shared.sort((a, b) => b.seconds - a.seconds)) {
      if (person.id !== null || taken.has(id)) continue;
      person.id = id;
      taken.add(id);
    }
    for (const person of people) {
      if (person.id !== null) continue;
      person.id = 1;
      while (taken.has(person.id)) person.id++;
      taken.add(person.id);
    }

    // Then every phrase goes to the person it is most like.
    const mine = new Map(people.flatMap((p) => p.nodes.map((n) => [n, p])));
    const changed = new Map();
    for (const node of this.#nodes) {
      if (node.id !== null) continue;
      let best = null;
      let most = -1;
      for (const person of people) {
        for (const way of person.ways) {
          const alike = similarity(way, node.sum);
          if (alike > most) [best, most] = [person, alike];
        }
      }
      const person = best && most >= (mine.has(node) ? JOINS : JOINS_LOOSE) ? best.id : null;
      node.person = person;
      for (const key of node.keys) {
        if (this.#of.get(key) === person) continue;
        if (this.#of.has(key)) changed.set(key, person);
        this.#of.set(key, person);
      }
    }
    this.#groups = people.map(({ id, nodes, ways }) => ({
      id, voice: total(ways.map((sum) => ({ sum }))), seconds: nodes.reduce((sum, n) => sum + (n.id === null ? n.seconds : 0), 0),
      nodes: this.#nodes.filter((n) => n.person === id && n.id === null),
    }));
    return changed;
  }
}

const apart = (a, b) => a.id !== null && b.id !== null && a.id !== b.id;

function top(row) {
  let best = 0;
  for (let i = 1; i < row.length; i++) if (row[i] > row[best]) best = i;
  return best;
}

function total(nodes) {
  const sum = new Float32Array(nodes[0].sum.length);
  for (const node of nodes) for (let i = 0; i < sum.length; i++) sum[i] += node.sum[i];
  return sum;
}

function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function scaled(voice, size) {
  const by = size / (Math.sqrt(dot(voice, voice)) || 1);
  return Float32Array.from(voice, (v) => v * by);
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
  return dot(a, b) / (Math.sqrt(dot(a, a) * dot(b, b)) || 1);
}
