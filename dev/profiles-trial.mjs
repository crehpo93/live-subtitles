// Do saved voices and recorded voice profiles name people better? Runs in the
// page, on real meetings (AMI, CC BY 4.0) loaded from a public server and never
// saved. Served as /__profiles-trial.mjs:
//   const t = await import('/__profiles-trial.mjs'); t.run().then((r) => (window.trial = r));
// Three ways, on the same two minutes of each meeting:
//   today       the app starts knowing nobody and learns as it goes
//   remembered  it kept the voices it learned in another part of the meeting (a "last time")
//   recorded    each person recorded about 12 seconds of their voice, from another part of the meeting
import { stretch, Listener } from '/__real.mjs';
const { People } = await import('/people.js?fresh=' + Date.now());

const RATE = 16000;
const MEETINGS = ['ES2004b', 'IS1009c', 'TS3003d', 'EN2002c'];

// About `seconds` of one person's own speech, where nobody else talks over them.
function ownSpeech(piece, who, seconds) {
  const parts = [];
  let total = 0;
  for (const s of piece.said) {
    if (s.who !== who || total >= seconds) continue;
    if (piece.said.some((o) => o.who !== who && o.begin < s.end && o.end > s.begin)) continue;
    const part = piece.sound.slice(Math.round(s.begin * RATE), Math.round(s.end * RATE));
    parts.push(part);
    total += part.length / RATE;
  }
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

function profileOf(listener, sound) {
  return new Promise((resolve) => {
    listener.worker.onmessage = ({ data }) => { if (data.type === 'profile') resolve(data); };
    const copy = sound.slice();
    listener.worker.postMessage({ type: 'profile', sound: copy.buffer }, [copy.buffer]);
  });
}

// Who really talked most during each heard phrase, and which number the app gave.
function phrasesOf(piece, { heard, voices }, people) {
  const given = new Map(voices.map((v) => [v.phrase, v.voice ? people.whose(v.voice, v.seconds, people.keep) : null]));
  const out = [];
  for (const h of heard) {
    if (!h.text) continue;
    const time = new Map();
    for (const s of piece.said) { const o = Math.min(h.end, s.end) - Math.max(h.begin, s.begin); if (o > 0) time.set(s.who, (time.get(s.who) || 0) + o); }
    const [top] = [...time].sort((a, b) => b[1] - a[1]);
    if (top) out.push({ who: top[0], id: given.get(h.phrase) ?? null, secs: h.end - h.begin });
  }
  return out;
}

// Numbers the app already knew (named) count only when they are the right person.
// New numbers would need naming: they count as right if most of their time was one
// person, which is what "today" relies on entirely.
function judge(list, named = new Map()) {
  const tally = new Map();
  for (const l of list) if (l.id && !named.has(l.id)) { const t = tally.get(l.id) || new Map(); t.set(l.who, (t.get(l.who) || 0) + l.secs); tally.set(l.id, t); }
  const owner = new Map([...named, ...[...tally].map(([id, t]) => [id, [...t].sort((a, b) => b[1] - a[1])[0][0]])]);
  const total = list.reduce((s, l) => s + l.secs, 0) || 1;
  const share = (f) => Math.round((100 * list.filter(f).reduce((s, l) => s + l.secs, 0)) / total);
  return {
    right: share((l) => l.id && owner.get(l.id) === l.who),
    wrong: share((l) => l.id && owner.get(l.id) !== l.who),
    unsure: share((l) => !l.id),
    namedAtOnce: share((l) => l.id && named.get(l.id) === l.who), // right with no naming needed
  };
}

export async function run({ meetings = MEETINGS, test = 300, earlier = 900, secs = 120, profileSecs = 12, log = console.log } = {}) {
  const listener = new Listener('/ears.js?fresh=' + Date.now(), { voices: true, unhurried: true });
  await listener.ready;
  const results = [];
  for (const meeting of meetings) {
    const now = await stretch({ meeting, from: test, secs });
    const before = await stretch({ meeting, from: earlier, secs });
    const heardNow = await listener.hear(now.sound);
    const heardBefore = await listener.hear(before.sound);
    const speakers = [...new Set(now.said.map((s) => s.who))];

    // today
    const today = new People(); today.keep = new Set();
    const a = judge(phrasesOf(now, heardNow, today));

    // remembered: what was learned before, with each number named after whoever it mostly was
    const learned = new People(); learned.keep = new Set();
    const listBefore = phrasesOf(before, heardBefore, learned);
    const owners = new Map();
    for (const l of listBefore) if (l.id) { const t = owners.get(l.id) || new Map(); t.set(l.who, (t.get(l.who) || 0) + l.secs); owners.set(l.id, t); }
    const naming = new Map(); // each number is named after whoever it mostly was; one number per person
    for (const [id, t] of owners) {
      const [who, time] = [...t].sort((x, y) => y[1] - x[1])[0];
      if (!naming.has(who) || naming.get(who).time < time) naming.set(who, { id, time });
    }
    const named = new Set([...naming.values()].map((n) => n.id));
    const kept = learned.saved(named);
    const remembered = new People(); remembered.restore(kept);
    const rememberedNames = new Map([...naming].map(([who, { id }]) => [id, who]));
    remembered.keep = new Set(rememberedNames.keys());
    const b = judge(phrasesOf(now, heardNow, remembered), rememberedNames);

    // recorded: about 12 seconds of each person, from a longer earlier part
    const longer = await stretch({ meeting, from: earlier, secs: 420 });
    const recorded = new People(); const recordedNames = new Map(); const tooShort = [];
    for (const who of speakers) {
      const sound = ownSpeech(longer, who, profileSecs);
      const p = sound.length >= 4 * RATE ? await profileOf(listener, sound) : { voice: null };
      if (p.voice) recordedNames.set(recorded.teach(p.voice, Math.min(p.seconds, 12)), who);
      else tooShort.push(who);
    }
    recorded.keep = new Set(recordedNames.keys());
    const c = judge(phrasesOf(now, heardNow, recorded), recordedNames);

    const row = { meeting, people: speakers.length, today: a, remembered: { ...b, kept: kept.length, numbersBefore: owners.size }, recorded: { ...c, profiles: recordedNames.size, tooShort: tooShort.length } };
    log(JSON.stringify(row));
    results.push(row);
  }
  listener.worker.terminate();
  return results;
}
