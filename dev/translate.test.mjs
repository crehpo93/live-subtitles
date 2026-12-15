import test from 'node:test';
import assert from 'node:assert/strict';
import { toSpanish } from '../docs/translate.js';

const asked = [];
const speaker = (answers) => async (english) => { asked.push(english); return answers[english] ?? `(${english})`; };

test('Spanish that already speaks to several people is left as it is', async () => {
  assert.equal(await toSpanish('Can you all hear me?', speaker({ 'Can you all hear me?': '¿Me oís todos?' })), '¿Me oís todos?');
});

test('"ustedes" is replaced by asking about one person and making it vosotros', async () => {
  assert.equal(await toSpanish('Where do you guys live?', speaker({ 'Where do you guys live?': '¿Dónde viven?', 'Where do you live?': '¿Dónde vives?' })), '¿Dónde vivís?');
});

test('one person is asked about only once', async () => {
  asked.length = 0;
  assert.equal(await toSpanish('Where do you live?', speaker({ 'Where do you live?': '¿Dónde vives?' })), '¿Dónde vives?');
  assert.deepEqual(asked, ['Where do you live?']);
});

test('a question inside a longer line keeps its question mark', async () => {
  asked.length = 0;
  await toSpanish("That's great. Where did you get it", speaker({}));
  assert.deepEqual(asked, ["That's great.", 'Where did you get it?']);
});
