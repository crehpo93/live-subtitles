// Tests the listener on real conversations (AMI meetings, CC BY 4.0), loaded in
// the page from a public server and never saved. Served as /__real.mjs.
const RATE = 16000;
const SERVER = 'https://datasets-server.huggingface.co';
// Browsers slow the timers of pages nobody is looking at, but not those of workers.
const clock = new Worker(URL.createObjectURL(new Blob(['onmessage = ({ data: [id, ms] }) => setTimeout(() => postMessage(id), ms)'])));
const waiting = new Map(); let waits = 0;
clock.onmessage = ({ data }) => { waiting.get(data)(); waiting.delete(data); };
const wait = (ms) => new Promise((r) => { waiting.set(++waits, r); clock.postMessage([waits, ms]); });

async function ask(path) {
  for (let i = 0; ; i++) {
    try {
      const j = await (await fetch(SERVER + path)).json();
      if (!j.error) return j;
      if (i > 5) throw Error(j.error);
    } catch (e) { if (i > 5) throw e; }
    await wait(1500 * (i + 1));
  }
}

// A stretch of one meeting as one microphone heard it, with who said what.
export async function stretch({ meeting, split = 'test', mic = 'sdm', from = 300, secs = 120 }) {
  const where = encodeURIComponent(`"meeting_id"='${meeting}' AND "begin_time">=${from} AND "end_time"<=${from + secs}`);
  const rows = [];
  for (let offset = 0; ; offset += 100) {
    const j = await ask(`/filter?dataset=edinburghcstr%2Fami&config=${mic}&split=${split}&where=${where}&offset=${offset}&length=100`);
    rows.push(...j.rows.map((r) => r.row));
    if (rows.length >= j.num_rows_total || !j.rows.length) break;
  }
  rows.sort((a, b) => a.begin_time - b.begin_time);
  const sound = new Float32Array(secs * RATE);
  const decoder = new OfflineAudioContext(1, RATE, RATE);
  await Promise.all([0, 1, 2, 3].map(async (lane) => {
    for (let i = lane; i < rows.length; i += 4) {
      const bytes = await (await fetch(rows[i].audio[0].src)).arrayBuffer();
      const clip = (await decoder.decodeAudioData(bytes)).getChannelData(0);
      const at = Math.round((rows[i].begin_time - from) * RATE);
      // One shared microphone: overlapping clips are the same sound, so lay them
      // over each other. Close microphones are separate, so add them up.
      for (let k = 0; k < clip.length && at + k < sound.length; k++) sound[at + k] = mic === 'sdm' ? clip[k] : sound[at + k] + clip[k];
    }
  }));
  return { name: `${meeting}@${from} ${mic}`, sound, said: rows.map((r) => ({ who: r.speaker_id, text: r.text, begin: r.begin_time - from, end: r.end_time - from })) };
}

// ---------- Noise ----------

const power = (x) => { let s = 0; let n = 0; for (const v of x) if (v) { s += v * v; n++; } return s / (n || 1); };

// Adds noise so that speech is `db` louder than it.
export function mix(sound, noise, db) {
  const scale = Math.sqrt(power(sound) / (power(noise) * 10 ** (db / 10)));
  return sound.map((v, i) => v + noise[i % noise.length] * scale);
}

// Traffic: low rumble with cars that approach and pass. Made up, not recorded.
export function traffic(secs) {
  const out = new Float32Array(secs * RATE);
  let low = 0; let hiss = 0;
  for (let i = 0; i < out.length; i++) {
    const r = Math.random() * 2 - 1;
    low += 0.02 * (r - low);
    hiss += 0.25 * (r - hiss);
    const t = i / RATE;
    const pass = Math.exp(-(((t % 7) - 3.5) ** 2) / 1.6);
    out[i] = low * 3 * (0.6 + pass) + hiss * 0.35 * (0.2 + pass);
  }
  return out;
}

// Many people talking at once: real meeting voices laid over each other.
export function crowd(stretches, people, secs) {
  const out = new Float32Array(secs * RATE);
  for (let p = 0; p < people; p++) {
    const { sound } = stretches[p % stretches.length];
    const level = 0.5 + Math.random();
    const shift = Math.floor(Math.random() * sound.length);
    const size = Math.sqrt(power(sound));
    for (let i = 0; i < out.length; i++) out[i] += (sound[(i + shift) % sound.length] / size) * level;
  }
  return out;
}

// ---------- Listening ----------

export class Listener {
  constructor(file = '/ears.js', { voices = true, unhurried = true } = {}) {
    this.worker = new Worker(file, { type: 'module' });
    this.ready = new Promise((ok, no) => {
      this.worker.onmessage = ({ data }) => {
        if (data.type === 'worker-ready') this.worker.postMessage({ type: 'load', voices, unhurried });
        else if (data.type === 'ready') ok();
        else if (data.type === 'load-error') no(Error(data.message));
      };
    });
  }

  // As a microphone would send it, at `pace` times real speed. Returns how late
  // each settled phrase came, in seconds of sound after it ended.
  async live(sound, pace = 1) {
    const late = []; let finals = 0; let splits = 0;
    const began = performance.now();
    const now = () => ((performance.now() - began) / 1000) * pace;
    let done = false;
    this.worker.onmessage = ({ data }) => {
      if (data.type === 'heard' && data.final && data.text) { finals++; late.push(now() - data.end); }
      if (data.type === 'split') splits++;
      if (data.type === 'finished') done = true;
    };
    const step = RATE / 10;
    for (let at = 0; at < sound.length; at += step) {
      while (now() * RATE < at + step) await wait(20);
      const pcm = Int16Array.from(sound.subarray(at, at + step), (v) => Math.max(-1, Math.min(1, v)) * 32767);
      this.worker.postMessage({ type: 'audio', piece: pcm.buffer }, [pcm.buffer]);
    }
    this.worker.postMessage({ type: 'finish' });
    while (!done && performance.now() - began < 900000) await wait(100);
    late.sort((a, b) => a - b);
    return { finals, splits, middle: +late[late.length >> 1]?.toFixed(2), slow: +late[Math.floor(late.length * 0.9)]?.toFixed(2), worst: +late[late.length - 1]?.toFixed(2) };
  }

  // All the sound at once, so it runs as fast as the computer can.
  async hear(sound) {
    const heard = []; const voices = []; const trouble = [];
    const began = performance.now();
    let last = 0;
    this.worker.onmessage = ({ data }) => {
      if (data.type === 'heard' && data.final) heard.push(data);
      if (data.type === 'voice') voices.push(data);
      if (data.type === 'split') heard.splice(heard.findIndex((h) => h.phrase === data.phrase), 1, ...data.parts);
      if (data.type === 'trouble') trouble.push(data.message);
      if (data.type === 'finished' || data.type === 'trouble') last = performance.now();
    };
    const pcm = Int16Array.from(sound, (v) => Math.max(-1, Math.min(1, v)) * 32767);
    this.worker.postMessage({ type: 'audio', piece: pcm.buffer }, [pcm.buffer]);
    this.worker.postMessage({ type: 'finish' });
    while (!last && performance.now() - began < 600000) await wait(200);
    if (!last) throw Error('never finished');
    return { heard, voices, trouble, speed: +((last - began) / 1000 / (sound.length / RATE)).toFixed(2) };
  }
}

// ---------- Scoring ----------

const SMALL = { gonna: 'going to', wanna: 'want to', gotta: 'got to', okay: 'ok', alright: 'all right', "'cause": 'because', yep: 'yeah', yes: 'yeah', kinda: 'kind of' };
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
export const words = (text) => text.toLowerCase().replace(/’/g, "'").replace(/\b\d\d?\b/g, (n) => ONES[n] || n).replace(/mm-hmm|uh-huh/g, ' ')
  .replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter((w) => w && !/^(?:uh+|um+|mm+|hmm+|hm|ah|oh|er|erm)$/.test(w)).map((w) => SMALL[w] || w).join(' ').split(' ').filter(Boolean);

export function errors(truth, got) {
  let row = got.map((_, j) => [j + 1, 0, j + 1, 0]); row.unshift([0, 0, 0, 0]); // cost, missed, added, changed
  for (let i = 1; i <= truth.length; i++) {
    const next = [[i, i, 0, 0]];
    for (let j = 1; j <= got.length; j++) {
      const same = truth[i - 1] === got[j - 1];
      const [d, u, l] = [row[j - 1], row[j], next[j - 1]];
      if (same) { next.push(d); continue; }
      const best = Math.min(d[0], u[0], l[0]);
      next.push(d[0] === best ? [best + 1, d[1], d[2], d[3] + 1] : u[0] === best ? [best + 1, u[1] + 1, u[2], u[3]] : [best + 1, l[1], l[2] + 1, l[3]]);
    }
    row = next;
  }
  const [cost, missed, added, changed] = row[got.length];
  return { words: truth.length, cost, missed, added, changed };
}

export function score(piece, result, People) {
  const e = errors(piece.said.flatMap((s) => words(s.text)), result.heard.flatMap((h) => words(h.text)));
  const pc = (n) => Math.round((100 * n) / (e.words || 1));
  const out = { name: piece.name, words: e.words, wrong: pc(e.cost), missed: pc(e.missed), added: pc(e.added), changed: pc(e.changed), speed: result.speed };
  if (People && result.heard[0]?.begin !== undefined) Object.assign(out, whoScore(piece, result, People));
  return out;
}

// Was each phrase given to the person who was really talking most of that time?
function whoScore(piece, { heard, voices }, People) {
  const people = new People();
  const given = new Map(voices.map((v) => [v.phrase, people.whose(v.voice, v.seconds)]));
  const tally = new Map(); const list = [];
  for (const h of heard) {
    if (!h.text) continue;
    const time = new Map();
    for (const s of piece.said) { const o = Math.min(h.end, s.end) - Math.max(h.begin, s.begin); if (o > 0) time.set(s.who, (time.get(s.who) || 0) + o); }
    const [top] = [...time].sort((a, b) => b[1] - a[1]);
    if (!top) continue;
    const id = given.get(h.phrase) ?? null; const secs = h.end - h.begin;
    list.push([top[0], id, secs, time.size > 1 && [...time.values()].sort((a, b) => b - a)[1] > 0.5]);
    if (id) { const t = tally.get(id) || new Map(); t.set(top[0], (t.get(top[0]) || 0) + secs); tally.set(id, t); }
  }
  const owner = new Map([...tally].map(([id, t]) => [id, [...t].sort((a, b) => b[1] - a[1])[0][0]]));
  const total = list.reduce((s, l) => s + l[2], 0) || 1;
  const share = (f) => Math.round((100 * list.filter(f).reduce((s, l) => s + l[2], 0)) / total);
  return { personRight: share((l) => l[1] && owner.get(l[1]) === l[0]), personWrong: share((l) => l[1] && owner.get(l[1]) !== l[0]), personUnknown: share((l) => !l[1]), twoVoices: share((l) => l[3]), real: new Set(piece.said.map((s) => s.who)).size, found: owner.size };
}
