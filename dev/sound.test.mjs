// Checks sending the sound of a line with its text, with a pretend Gemini: no
// key, no internet and no credit needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cloudTranslate, wavText, instructions, untranslated, familyCode, readFamilyCode } from '../docs/cloud.js';

const LINE = { from: 'es', to: 'en', text: 'quiero cargar mi tarjeta', who: 'Ana', earlier: [{ who: 'Luis', text: 'Dime' }] };
const SOUND = Float32Array.from({ length: 16000 }, (_, i) => Math.sin(i / 20) / 2);
const says = (text) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }));

const hears = (heard, translation) => says(JSON.stringify({ heard, translation }));

// Answers each request with the next of `answers`, and keeps what was sent.
function pretend(t, ...answers) {
  const sent = [];
  t.mock.method(globalThis, 'fetch', async (url, { body, signal }) => {
    sent.push(JSON.parse(body));
    return answers[sent.length - 1](signal);
  });
  return sent;
}
const soundIn = (request) => request.contents?.[0].parts.find((p) => p.inlineData)?.inlineData;

test('the sound becomes a proper WAV file', () => {
  const file = Buffer.from(wavText(Float32Array.of(0, 1, -1, 2)), 'base64');
  assert.equal(file.length, 44 + 8);
  assert.equal(file.toString('latin1', 0, 4) + file.toString('latin1', 8, 16), 'RIFFWAVEfmt ');
  assert.equal(file.readUInt32LE(4), file.length - 8);
  assert.equal(file.readUInt32LE(24), 16000);
  assert.equal(file.readUInt32LE(40), 8);
  assert.deepEqual([0, 1, 2, 3].map((i) => file.readInt16LE(44 + i * 2)), [0, 32767, -32767, 32767]);
});

test('without sound, only text is sent, with the same instructions as before', async (t) => {
  const sent = pretend(t, () => says('I want to top up my card.'));
  assert.equal(await cloudTranslate('gemini', 'k', LINE), 'I want to top up my card.');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].contents[0].parts.length, 1);
  assert.deepEqual(sent[0].generationConfig, { maxOutputTokens: 300 });
  assert.equal(sent[0].systemInstruction.parts[0].text, instructions('es', 'en'));
  assert.doesNotMatch(instructions('es', 'en'), /sound of the new line/);
});

test('with sound, the text and the sound go together', async (t) => {
  const sent = pretend(t, () => hears('Quiero bloquear mi tarjeta.', 'I want to block my card.'));
  const troubles = [];
  assert.equal(await cloudTranslate('gemini', 'k', { ...LINE, sound: SOUND, onSoundTrouble: (e) => troubles.push(e) }), 'I want to block my card.');
  assert.equal(sent.length, 1);
  assert.match(sent[0].contents[0].parts[0].text, /quiero cargar mi tarjeta/);
  assert.deepEqual(soundIn(sent[0]), { mimeType: 'audio/wav', data: wavText(SOUND) });
  assert.match(sent[0].systemInstruction.parts[0].text, /sound of the new line/);
  assert.deepEqual(sent[0].generationConfig.responseSchema.required, ['heard', 'translation']);
  assert.equal(troubles.length, 0);
});

test('Claude never gets the sound', async (t) => {
  const sent = pretend(t, () => new Response(JSON.stringify({ content: [{ type: 'text', text: 'Hi.' }] })));
  assert.equal(await cloudTranslate('claude', 'k', { ...LINE, sound: SOUND }), 'Hi.');
  assert.equal(sent.length, 1);
  assert.ok(JSON.stringify(sent[0]).length < 5000);
});

for (const [name, fails] of Object.entries({
  'is refused': () => new Response('unsupported', { status: 400 }),
  'finds it busy': () => new Response('', { status: 503 }),
  'loses the connection': () => { throw new TypeError('Load failed'); },
  'comes back written down but not translated': () => hears('Claro, dígame el número de la tarjeta.', 'Claro, dígame el número de la tarjeta.'),
  'gets a note instead of a translation': () => hears('', 'The audio says:\nblock'),
  'gets an answer it cannot read': () => says('I want to block my card.'),
})) {
  test(`if the sound ${name}, the text is sent by itself`, async (t) => {
    const sent = pretend(t, fails, () => says('I want to top up my card.'));
    const troubles = [];
    assert.equal(await cloudTranslate('gemini', 'k', { ...LINE, sound: SOUND, onSoundTrouble: (e) => troubles.push(e) }), 'I want to top up my card.');
    assert.deepEqual(sent.map((r) => !!soundIn(r)), [true, false]);
    assert.equal(troubles.length, 1);
  });
}

test('if the sound takes over 4 seconds, the text is sent by itself', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const never = (signal) => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason)));
  const sent = pretend(t, never, () => says('I want to top up my card.'));
  const troubles = [];
  const answer = cloudTranslate('gemini', 'k', { ...LINE, sound: SOUND, onSoundTrouble: (e) => troubles.push(e.kind) });
  t.mock.timers.tick(3999);
  assert.equal(sent.length, 1);
  t.mock.timers.tick(1);
  assert.equal(await answer, 'I want to top up my card.');
  assert.deepEqual(troubles, ['slow']);
});

test('a wrong key is reported at once, not tried twice', async (t) => {
  const sent = pretend(t, () => new Response('API key not valid', { status: 400 }));
  await assert.rejects(cloudTranslate('gemini', 'k', { ...LINE, sound: SOUND }), { kind: 'key' });
  assert.equal(sent.length, 1);
});

test('a family link says nothing about sound, so it stays off on their phone', () => {
  assert.deepEqual(Object.keys(readFamilyCode(`#family=${familyCode('gemini', 'x'.repeat(39))}`)), ['cloud', 'keys']);
});

test('an answer in the wrong language is noticed, and a right one is kept', () => {
  assert.ok(untranslated('Claro, dígame el número de la tarjeta.', 'es', 'en'));
  assert.ok(untranslated("It's in the cupboard above the sink.", 'en', 'es'));
  assert.ok(!untranslated("I'll meet you at La Romareda in Las Fuentes.", 'es', 'en'));
  assert.ok(!untranslated('Bravo!', 'es', 'en'));
  assert.ok(!untranslated('¿Vemos The Lord of the Rings en casa?', 'en', 'es'));
});

test('French and Spanish have their own instructions, and English keeps its own', () => {
  for (const [from, to] of [['fr', 'es'], ['es', 'fr']]) {
    const said = instructions(from, to, true);
    assert.match(said, new RegExp(`talking in ${from === 'fr' ? 'French' : 'Spanish'}`));
    assert.doesNotMatch(said, /undefined|British|half seven|isn't it/);
    assert.match(said, /cumplir ocho años/);
  }
  assert.doesNotMatch(instructions('en', 'es') + instructions('es', 'en'), /French|putain/);
});

test('French written down instead of translated is noticed, shared little words or not', () => {
  assert.equal(untranslated("Il faut que je parte avec elle.", 'fr', 'es'), true);
  assert.equal(untranslated('No me lo creo, es para ti.', 'es', 'fr'), true);
  assert.equal(untranslated('La de Marie está aquí.', 'fr', 'es'), false);
  assert.equal(untranslated("C'est le vélo de Marie.", 'es', 'fr'), false);
});

test('a French line with sound comes back translated', async (t) => {
  const sent = pretend(t, () => hears("Tu n'as pas vu mes clés ?", '¿No has visto mis llaves?'));
  assert.equal(await cloudTranslate('gemini', 'k', { from: 'fr', to: 'es', text: 'tu as pas vu mes clé', who: 'Ana', earlier: [], sound: SOUND }), '¿No has visto mis llaves?');
  assert.match(sent[0].systemInstruction.parts[0].text, /exactly what is said, in French/);
});
