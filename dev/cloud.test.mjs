// Checks docs/cloud.js. Offline checks always run; the live ones run only when
// the keys are in the environment (BAKEOFF_GEMINI_KEY, BAKEOFF_ANTHROPIC_KEY).
//   node dev/cloud.test.mjs
import assert from 'node:assert/strict';
import { usable, cloudTranslate, familyCode, readFamilyCode } from '../docs/cloud.js';

// ---------- The guard against notes instead of translations ----------
assert.equal(usable('"Hola, ¿qué tal?"', 'hi how are you'), 'Hola, ¿qué tal?');
assert.equal(usable('Cera" is likely a mishearing of "Mira" (Look, my son plays as a striker)', 'Cera mi hijo juega de delantero'), null);
assert.equal(usable('Line one\nLine two', 'hola'), null);
assert.equal(usable('', 'hola'), null);
assert.equal(usable('It is likely to rain later.', 'es probable que llueva luego'), 'It is likely to rain later.');
assert.equal(usable('x'.repeat(200), 'hola'), null);
// ---------- Family links ----------
const madeUp = 'made-up-test-' + 'Ab_9-'.repeat(12);
const code = familyCode('claude', madeUp);
assert.match(code, /^[\w-]+$/); // safe in an address, no padding
assert.deepEqual(readFamilyCode(`#family=${code}`), { cloud: 'claude', keys: { claude: madeUp } });
const gem = 'AIza' + 'x'.repeat(35);
assert.deepEqual(readFamilyCode(`#family=${familyCode('gemini', gem)}`), { cloud: 'gemini', keys: { gemini: gem } });
// Both keys, so the family can switch engines
assert.deepEqual(readFamilyCode(`#family=${familyCode('gemini', { gemini: gem, claude: madeUp })}`), { cloud: 'gemini', keys: { gemini: gem, claude: madeUp } });
// A bad second key is left out; the chosen engine must have a key
assert.deepEqual(readFamilyCode(`#family=${familyCode('gemini', { gemini: gem, claude: 'short' })}`), { cloud: 'gemini', keys: { gemini: gem } });
assert.equal(readFamilyCode(`#family=${familyCode('claude', { gemini: gem })}`), null);
// Links made before update 16 carried one key as text
const old = btoa(JSON.stringify({ c: 'gemini', k: gem })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
assert.deepEqual(readFamilyCode(`#family=${old}`), { cloud: 'gemini', keys: { gemini: gem } });
assert.equal(readFamilyCode(`#family=${familyCode('deepl', madeUp)}`), null); // not an engine the app has
assert.equal(readFamilyCode(`#family=${familyCode('claude', 'short')}`), null);
assert.equal(readFamilyCode(`#family=${familyCode('claude', 'bad key with spaces and <tags> ok?')}`), null);
assert.equal(readFamilyCode('#family=not-json'), null);
assert.equal(readFamilyCode(''), null);
console.log('offline checks passed');

// ---------- Live: the lines each engine got wrong in the bake-off ----------
const CASES = [
  { from: 'es', text: 'Es grave doctora', who: 'Ana', earlier: [{ who: 'doctor', text: 'Tiene las anginas un poco inflamadas' }], want: 'a question' },
  { from: 'es', text: 'Voy a hacer ternasco con patatas', who: 'abuela', earlier: [{ who: 'Ana', text: 'Qué vais a comer el domingo' }], want: 'roast lamb' },
  { from: 'es', text: 'El sábado es el cumple de Lucía cumple ocho', who: 'Ana', earlier: [], want: 'Lucía kept' },
  { from: 'es', text: 'Unos ochocientos euros la semana', who: 'Pablo', earlier: [{ who: 'Ana', text: 'Cuánto cuesta el apartamento' }], want: 'euros kept' },
  { from: 'es', text: 'Mamá Vi me ha quitado el mando', who: 'Lucía', earlier: [{ who: 'Ana', text: 'Javi apaga la tele que es tarde' }], want: 'Javi' },
  { from: 'es', text: 'Cera mi hijo juega de delantero en el equipo del cole', who: 'Pablo', earlier: [{ who: 'Luis', text: 'Vaya golazo ha metido' }], want: 'no note' },
  { from: 'es', text: 'Mentira', who: 'Lucía', earlier: [{ who: 'Javi', text: 'Yo no he sido ha sido ella' }], want: 'no swearing' },
  { from: 'es', text: 'Es un poco caro no', who: 'Ana', earlier: [{ who: 'Pablo', text: 'Unos ochocientos euros la semana' }], want: 'a question' },
  { from: 'en', text: 'Brush your teeth and get your jammies on', who: 'Mum', earlier: [{ who: 'Ellie', text: 'Five more minutes please' }], want: 'tú (one child)' },
  { from: 'en', text: "I'm scared there's a monster under the bed", who: 'Ellie', earlier: [{ who: 'Mum', text: 'Lights out now sweetheart' }], want: 'not an answer' },
  { from: 'en', text: "Blimey that's mad", who: 'Dad', earlier: [{ who: 'Mum', text: 'The cake cost forty pounds' }], want: 'no swearing' },
  { from: 'en', text: "It's Ellie's birthday on Saturday she's turning eight", who: 'Mum', earlier: [], want: 'cumple ocho' },
  { from: 'en', text: 'My lips are sealed', who: 'Dad', earlier: [{ who: 'Mum', text: "Don't tell Mum I said that" }], want: 'keep a secret' },
];

const KEYS = { gemini: process.env.BAKEOFF_GEMINI_KEY, claude: process.env.BAKEOFF_ANTHROPIC_KEY };
for (const [cloud, key] of Object.entries(KEYS)) {
  if (!key) { console.log(`${cloud}: no key in the environment, skipped`); continue; }
  console.log(`\n=== ${cloud} ===`);
  const times = [];
  for (const c of CASES) {
    const started = Date.now();
    try {
      const out = await cloudTranslate(cloud, key, { from: c.from, to: c.from === 'es' ? 'en' : 'es', text: c.text, who: c.who, earlier: c.earlier });
      times.push(Date.now() - started);
      console.log(`${String(Date.now() - started).padStart(5)} ms  [${c.want}]  ${c.text}  ->  ${out}`);
    } catch (e) {
      console.log(`  failed [${e.kind}] ${String(e.message).slice(0, 200)}  (${c.text})`);
    }
  }
  times.sort((a, b) => a - b);
  if (times.length) console.log(`typical ${times[Math.floor(times.length / 2)]} ms, slowest ${times.at(-1)} ms`);
}

// A wrong key must come back as a key problem, not a crash.
for (const cloud of Object.keys(KEYS)) {
  if (!KEYS[cloud]) continue;
  try {
    await cloudTranslate(cloud, 'not-a-real-key', { from: 'en', to: 'es', text: 'hello', who: 'someone', earlier: [] });
    console.log(`${cloud}: a wrong key was accepted?!`);
  } catch (e) {
    console.log(`${cloud}: a wrong key gives "${e.kind}"`);
  }
}

assert.equal(usable("El sábado es el cumpleaños de Ellie, hace ocho años.", "It's Ellie's birthday on Saturday she's turning eight"), "El sábado es el cumpleaños de Ellie, cumple ocho años.");
assert.equal(usable('Nos mudamos hace ocho años.', 'We moved eight years ago'), 'Nos mudamos hace ocho años.');
console.log('birthday checks passed');
