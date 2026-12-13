import test from 'node:test';
import assert from 'node:assert/strict';
import { Conversation } from '../docs/conversation.js';

let clock = 0;
const en = (text, speaker, o = {}) => ({ text, speaker, is_final: true, language: 'en', translation_status: 'original', start_ms: (clock += o.gap ?? 100), end_ms: (clock += 100), ...o });
const es = (text, o = {}) => ({ text, is_final: true, language: 'es', source_language: 'en', translation_status: 'translation', ...o });
const show = (u) => u.lines.map((l) => `${l.speaker}|${l.en.trim()}|${l.es.trim()}`);

test('each speaker gets their own line with their own Spanish', () => {
  const c = new Conversation();
  c.update([en('Are', '1'), en(' you hungry?', '1'), es('¿Tienes'), es(' hambre?')]);
  const u = c.update([en(' Yes,', '2'), en(' very.', '2'), es(' Sí, mucha.')]);
  assert.deepEqual(show(u), ['1|Are you hungry?|¿Tienes hambre?', '2|Yes, very.|Sí, mucha.']);
});

test('late Spanish goes to the earlier speaker, with or without a speaker label', () => {
  for (const label of [false, true]) {
    const who = (s) => (label ? { speaker: s } : {});
    const c = new Conversation();
    c.update([en('Are you hungry?', '1'), en(' Yes, very.', '2')]);
    const u = c.update([es('¿Tienes hambre?', who('1')), es(' Sí, mucha.', who('2'))]);
    assert.deepEqual(show(u), ['1|Are you hungry?|¿Tienes hambre?', '2|Yes, very.|Sí, mucha.']);
  }
});

test('an interrupted sentence does not swallow the next speaker', () => {
  const c = new Conversation();
  c.update([en('I was going to', '1'), es('Iba a'), en(' Wait, look!', '2')]);
  const u = c.update([es(' ¡Espera, mira!')]);
  assert.deepEqual(show(u), ['1|I was going to|Iba a', '2|Wait, look!|¡Espera, mira!']);
});

test('guesses are replaced, never piled up, and a guessed speaker can be withdrawn', () => {
  const c = new Conversation();
  const guess = { is_final: false };
  c.update([en('See', '1', guess), en(' you', '2', guess)]);
  const u = c.update([en('See you', '1'), en(' tomorrow', '1', guess), es('Hasta', guess)]);
  assert.deepEqual(show(u), ['1|See you tomorrow|Hasta']);
  assert.deepEqual(show(c.update([en(' Tuesday.', '1')])), ['1|See you Tuesday.|']);
});

test('Spanish replies are shown as spoken', () => {
  const c = new Conversation();
  const u = c.update([en('How are you?', '1'), es('¿Cómo estás?'),
    { text: ' Muy bien, hija.', speaker: '2', is_final: true, language: 'es', translation_status: 'none', start_ms: 1, end_ms: 2 }]);
  assert.deepEqual(show(u), ['1|How are you?|¿Cómo estás?', '2|Muy bien, hija.|Muy bien, hija.']);
});

test('a pause after a sentence starts a new line; markers are ignored', () => {
  const c = new Conversation();
  const u = c.update([en('Hello.', '1'), es('Hola.'), { text: '<end>', is_final: true }, en(' Sit down.', '1', { gap: 1500 }), es(' Siéntate.')]);
  assert.deepEqual(show(u), ['1|Hello.|Hola.', '1|Sit down.|Siéntate.']);
});

test('a missing translation cannot block later lines', () => {
  const c = new Conversation();
  for (let i = 0; i < 8; i++) c.update([en(` Line ${i}.`, String(i % 2 + 1))]);
  const u = c.update([es('Última.', { speaker: '2' })]);
  assert.equal(u.lines.length, 8);
  assert.ok(u.lines.slice(3).some((l) => l.es === 'Última.'));
});

test('three people, word by word, with an interruption', () => {
  const script = [
    ['1', 'Grandma, are you hungry?', 'Abuela, ¿tienes hambre?'],
    ['2', ' I was going to order pizza', ' Iba a pedir pizza'],
    ['1', ' No way, she hates pizza.', ' Ni hablar, odia la pizza.'],
    ['3', ' Dude, everybody loves pizza.', ' Tío, a todo el mundo le gusta la pizza.'],
    ['2', ' Hit me up', ' Avísame'],
    ['1', ' Okay, will do.', ' Vale, lo haré.'],
  ];
  // Each person's Spanish either follows at once, or only after the next person has begun.
  for (const late of [false, true]) {
    const c = new Conversation();
    const words = (t) => t.split(/(?= )/);
    let held = [], u;
    for (const [who, said, spanish] of script) {
      words(said).forEach((w) => c.update([en(w, who)]));
      if (!late) held = words(spanish);
      held.forEach((w) => { u = c.update([es(w)]); });
      held = late ? words(spanish) : [];
    }
    held.forEach((w) => { u = c.update([es(w)]); });
    assert.deepEqual(show(u), script.map(([w, a, b]) => `${w}|${a.trim()}|${b.trim()}`), `late: ${late}`);
  }
});
test('whole phrases with live guesses, as the service sends them', () => {
  const script = [
    ['1', 'Grandma, are you hungry?', 'Abuela, ¿tienes hambre?'], ['2', ' I was going to order pizza', 'Iba a pedir pizza'],
    ['1', ' No way, she hates pizza.', ' Ni hablar, odia la pizza.'], ['3', ' Dude, everybody loves pizza.', ' Tío, a todo el mundo le gusta la pizza.'],
    ['2', ' Okay, I will hit you up when it gets here.', ' Vale, te aviso cuando llegue.'],
  ];
  const c = new Conversation();
  let u;
  for (const [who, said, spanish] of script) {
    const words = said.split(/(?= )/);
    words.forEach((_, i) => c.update(words.slice(0, i + 1).map((w) => en(w, who, { is_final: false }))));
    c.update(words.map((w) => en(w, who)));
    u = c.update(spanish.split(/(?= )/).map((w) => es(w)));
  }
  assert.deepEqual(show(u), script.map(([w, a, b]) => `${w}|${a.trim()}|${b.trim()}`));
});