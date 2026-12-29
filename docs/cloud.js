// Optional cloud translation, switched on by the person in Settings, with their
// own key that stays on this phone. Only text is sent: the finished line and the
// few lines before it. Nothing is sent while this is off, which is the default.
// A second switch, also off by default, sends Gemini the sound of the finished
// line as well, so it can hear words the phone got wrong. If that fails, the
// line is sent again as text only.
// If the cloud is slow, fails or answers oddly, the on-phone translation stays.

export const CLOUDS = {
  gemini: { name: 'Gemini', company: 'Google', model: 'gemini-3.5-flash-lite', hears: true },
  claude: { name: 'Claude', company: 'Anthropic', model: 'claude-haiku-5-5' },
};
export const EARLIER = 8;   // lines before the new one, so it knows what is going on
const WAIT = 5000;          // after this the on-phone translation is kept
const SOUND_WAIT = 4000;    // after this the line is sent again without its sound
const RATE = 16000;         // of the sound, as the listener hears it

const LANGUAGE = { es: 'Spanish', en: 'English', fr: 'French' };

const STYLE = {
  es: "Spanish as spoken in Spain, in Aragón: Spain's everyday words (coche, móvil, ordenador) and the natural way a Spanish family talks at home. Use tú when someone speaks to one person, and vosotros only when they clearly speak to several.",
  en: 'natural British English, the way a family talks at home.',
  fr: 'natural French as spoken in France, the way a family talks at home. Use tu when someone speaks to one person they know, and vous for several people or when the Spanish says usted.',
};

// What each pair needs watching for.
const CARE = {
  english: [
    "Take care with British ways of saying ages and times: \"turning eight\" means having an eighth birthday (in Spanish \"cumple ocho\", never \"hace ocho años\"), \"half seven\" means 7:30.",
  ],
  french: [
    'Take care with spoken French: "on" nearly always means "we" (On y va: Vamos), "ne" is often dropped (je sais pas: no sé), "vous" to several people is vosotros and to one person politely is usted, and "plus" can mean "no longer".',
    'Leave out hesitations (euh, bah, eh). "Voilà" is "eso es" or "bueno", "quoi" at the end of a sentence adds nothing, and "vous" to a shop, a bank or a stranger is usted. Use slang only where the speaker does.',
    'Ages and times: "il va avoir huit ans" is "va a cumplir ocho años", "il y a huit ans" is "hace ocho años", "sept heures et demie" is "las siete y media", "quinze heures" is "las tres de la tarde".',
    'Take care with words that look alike: "constipado" is "enrhumé", "embarazada" is "enceinte", "largo" is "long", "salir" is "sortir", "entendre" is "oír", "attendre" is "esperar".',
  ],
  frenchEnglish: [
    'Take care with spoken French: "on" nearly always means "we", "ne" is often dropped (je sais pas: I don\'t know), and "plus" can mean "no longer" (y a plus de lait: there\'s no milk left).',
    'Leave out hesitations (euh, bah, um). "Quoi" at the end of a sentence adds nothing. Use slang only where the speaker does. Into French, "you" is tu unless they clearly speak to several people or politely to a stranger.',
    'Ages and times: "il va avoir huit ans" is "he\'s turning eight", "half seven" is "sept heures et demie", "quinze heures" is "three o\'clock".',
    'Take care with words that look alike: "actuellement" is "at the moment", "sensible" is "sensitive", "librairie" is "bookshop", "assister à" is "to attend", "passer un examen" is "to sit an exam", "déception" is "disappointment", "ma belle-mère" is nearly always "my mother-in-law".',
  ],
};
const MILD = {
  english: "(Blimey: Vaya or Madre mía; ¡Mentira!: Liar or That's not true); never write hostia, joder, coño, bullshit or similar",
  french: "(Mince or Zut: Vaya or Ostras; ¡Mentira!: C'est pas vrai); never write hostia, joder, coño, putain, merde or similar",
  frenchEnglish: "(Mince or Zut: Oh no; Blimey: Ça alors); never write putain, merde, bordel, shit, bullshit or similar",
};

// The same instructions for both. They answer the mistakes seen in the tests.
export function instructions(from, to, withSound = false) {
  const both = [from, to];
  const pair = !both.includes('fr') ? 'english' : both.includes('en') ? 'frenchEnglish' : 'french';
  const tags = both.map((language) => ({ en: "isn't it?", es: '¿no?', fr: 'hein ?' })[language]);
  if (tags[0] === '¿no?') tags.reverse(); // the Spanish one last
  return [
    `You write live subtitles. People in a family are talking in ${LANGUAGE[from]}; translate into ${from === 'en' ? STYLE[to].replace('the Spanish says usted', 'they speak politely to a stranger') : STYLE[to]}`,
    'The text comes from speech recognition, so question marks and commas are often missing and some words may be misheard.',
    ...(withSound ? [`You also get the sound of the new line. Listen to it first and write in "heard" exactly what is said, in ${LANGUAGE[from]}; the text is only the phone's guess, so do not copy its mistakes, and use it only where the sound is unclear. Then write in "translation" the translation of what you heard into ${LANGUAGE[to]}.`] : []),
    'Use the earlier lines to understand who and what is meant, and quietly fix obvious mishearings. If unsure, translate what was heard.',
    `Write normal punctuation. If the line is a question, keep it a question, with a question mark; tag questions too ("${tags[0]}", "${tags[1]}").`,
    ...CARE[pair],
    "Keep people's names exactly as said, and keep amounts and money as said (euros stay euros, pounds stay pounds).",
    `Keep the tone, and keep it as mild as the speaker: children may be reading. Mild words stay mild ${MILD[pair]} unless the speaker said a swear word.`,
    `Translate only the new line: never answer it, never add other lines. ${withSound ? 'Put nothing else in the translation' : 'Reply with the translation and nothing else'}: no quotes, no notes.`,
  ].join(' ');
}

export function prompt({ text, who, earlier = [] }) {
  const before = earlier.length
    ? `Earlier lines:\n${earlier.map((l) => `[${l.who}] ${l.text}`).join('\n')}\n\n`
    : '';
  return `${before}New line, spoken by ${who}:\n${text}`;
}

// The sound of a line (numbers from -1 to 1) as a WAV file, written as text to
// fit in a request: 16-bit, one channel.
export function wavText(sound) {
  const bytes = new Uint8Array(44 + sound.length * 2);
  const view = new DataView(bytes.buffer);
  const word = (at, letters) => { for (let i = 0; i < letters.length; i++) bytes[at + i] = letters.charCodeAt(i); };
  word(0, 'RIFF');
  view.setUint32(4, 36 + sound.length * 2, true);
  word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);        // plain samples
  view.setUint16(22, 1, true);        // one channel
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true); // bytes per second
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  word(36, 'data');
  view.setUint32(40, sound.length * 2, true);
  sound.forEach((v, i) => view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, v)) * 32767), true));
  let letters = '';
  for (let i = 0; i < bytes.length; i += 8192) letters += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(letters);
}

// A translation should look like one subtitle, not an explanation.
export function usable(answer, text) {
  const out = String(answer ?? '').trim().replace(/^["“«]+|["”»]+$/g, '').trim();
  if (!out || out.includes('\n')) return null;
  if (out.length > text.length * 2.5 + 40) return null;
  const NOTE = /mishear|transcri|speech recognition|reconocimiento de voz|reconnaissance vocale|mal entendu|\btraduit|\btranslat(?:ion|ed|e)\b|\btraduc|^note\b(?! (?:ça|cela|bien|que|le|la|les)\b)|\(note|nota:/i;
  if (NOTE.test(out) && !NOTE.test(text)) return null;
  // "turning eight" is a birthday, not "eight years ago"
  if (/\bturn(?:s|ing)\s+\w+/i.test(text)) return out.replace(/\bhace (\w+) años\b/, 'cumple $1 años');
  return out;
}

// Given the sound, Gemini sometimes writes down what it heard instead of
// translating it. Everyday little words show which language an answer is in.
const LITTLE = {
  es: new Set('el la los las un una de del que y en es está por con para se te lo le mi tu su muy pero si sí como cuando ya al'.split(' ')),
  en: new Set("the a an of to and in is are it it's i i'm you he she we they my your for with on at that this do have what not".split(' ')),
  fr: new Set("le la les un une des du de et est que qui dans pour avec pas ne ce c'est je j'ai tu t'as il elle nous vous on mais au aux ça sa mon ma ton ta n'est qu'il qu'on y'a".split(' ')),
};
export function untranslated(out, from, to) {
  const words = out.toLowerCase().replace(/’/g, "'").split(/[^\p{L}']+/u);
  // French and Spanish share some (la, de, que): those tell nothing.
  const count = (language, not) => words.filter((w) => LITTLE[language].has(w) && !LITTLE[not].has(w)).length;
  return count(from, to) >= 2 && count(to, from) === 0;
}

// A family link carries the engine to start with and every key after
// "#family=", so the person who opens it has nothing to set up and can switch
// engines. Browsers never send that part to a website.
// keys: { gemini: '…', claude: '…' }, or one key for the engine chosen.
export function familyCode(cloud, keys) {
  const k = typeof keys === 'string' ? { [cloud]: keys } : keys;
  return btoa(JSON.stringify({ c: cloud, k })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const goodKey = (k) => typeof k === 'string' && /^[\w.:-]{20,300}$/.test(k);
export function readFamilyCode(hash) {
  const found = String(hash).match(/#family=([\w-]+)$/);
  if (!found) return null;
  try {
    const { c, k } = JSON.parse(atob(found[1].replace(/-/g, '+').replace(/_/g, '/')));
    const given = typeof k === 'string' ? { [c]: k } : k; // older links carried one key
    const keys = {};
    for (const [name, key] of Object.entries(given || {})) if (CLOUDS[name] && goodKey(key)) keys[name] = key;
    if (!CLOUDS[c] || !keys[c]) return null;
    return { cloud: c, keys };
  } catch {
    return null;
  }
}

// Why the cloud could not answer, in words for the person.
export class CloudTrouble extends Error {
  constructor(kind, detail) { super(detail); this.kind = kind; } // kind: key | credit | busy | slow | network | other
}

function trouble(status, body) {
  const text = String(body).slice(0, 400);
  if (status === 401 || status === 403 || /API_KEY_INVALID|API key not valid|invalid x-api-key|authentication_error/i.test(text)) return new CloudTrouble('key', text);
  if (/credit balance|billing|prepay|quota/i.test(text)) return new CloudTrouble('credit', text);
  if (status === 429 || status >= 500) return new CloudTrouble('busy', text);
  return new CloudTrouble('other', `${status} ${text}`);
}

async function post(url, headers, body, signal) {
  let response;
  try {
    response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal });
  } catch (e) {
    throw new CloudTrouble('network', e?.message || 'no connection');
  }
  const answer = await response.text();
  if (!response.ok) throw trouble(response.status, answer);
  return JSON.parse(answer);
}

// With the sound, Gemini writes down what it hears before translating it. In the
// tests, asked for the translation alone, it mostly followed the phone's mistakes.
const HEARD_FIRST = {
  responseMimeType: 'application/json',
  responseSchema: {
    type: 'OBJECT',
    properties: { heard: { type: 'STRING' }, translation: { type: 'STRING' } },
    required: ['heard', 'translation'],
    propertyOrdering: ['heard', 'translation'],
  },
};

const ASK = {
  async gemini(key, request, signal) {
    const answer = await post(`https://generativelanguage.googleapis.com/v1beta/models/${CLOUDS.gemini.model}:generateContent`, { 'x-goog-api-key': key }, {
      systemInstruction: { parts: [{ text: instructions(request.from, request.to, !!request.sound) }] },
      contents: [{ role: 'user', parts: [
        { text: prompt(request) },
        ...(request.sound ? [{ inlineData: { mimeType: 'audio/wav', data: wavText(request.sound) } }] : []),
      ] }],
      generationConfig: { maxOutputTokens: 300, ...(request.sound ? HEARD_FIRST : {}) },
    }, signal);
    const parts = answer.candidates?.[0]?.content?.parts ?? [];
    const out = parts.filter((p) => !p.thought).map((p) => p.text).join('');
    return request.sound ? JSON.parse(out).translation : out;
  },
  async claude(key, request, signal) {
    const answer = await post('https://api.anthropic.com/v1/messages', {
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true', // the key is the person's own, kept on their phone
    }, {
      model: CLOUDS.claude.model,
      max_tokens: 300,
      thinking: { type: 'disabled' }, // subtitles need speed more than deep thought
      output_config: { effort: 'low' },
      system: instructions(request.from, request.to),
      messages: [{ role: 'user', content: prompt(request) }],
    }, signal);
    if (answer.stop_reason === 'refusal') return '';
    return (answer.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  },
};

async function askOnce(cloud, key, request, wait) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), wait);
  try {
    return usable(await ASK[cloud](key.trim(), request, stop.signal), request.text);
  } catch (e) {
    if (stop.signal.aborted) throw new CloudTrouble('slow', 'took too long');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// { from, to, text, who, earlier: [{ who, text }], sound } -> the translation, or null to keep the phone's.
// sound is optional: 16 kHz numbers, sent only to an engine that hears. If it
// does not work, onSoundTrouble is told why and the text is sent by itself.
// Throws CloudTrouble when the key, the credit or the connection is the problem.
export async function cloudTranslate(cloud, key, { sound, onSoundTrouble, ...request }) {
  if (sound?.length && CLOUDS[cloud].hears) {
    try {
      const out = await askOnce(cloud, key, { ...request, sound }, SOUND_WAIT);
      if (out && !untranslated(out, request.from, request.to)) return out;
      onSoundTrouble?.(new CloudTrouble('other', 'no usable answer'));
    } catch (e) {
      if (e?.kind === 'key') throw e; // the text would be turned away too
      onSoundTrouble?.(e);
    }
  }
  return askOnce(cloud, key, request, WAIT);
}
