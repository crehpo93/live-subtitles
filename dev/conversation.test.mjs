// The conversation kept on the phone, and written out to share.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEEP, pack, unpack, asText } from '../docs/conversation.js';

const now = 1_800_000_000_000;
const line = (more) => ({ from: 'en', to: 'es', heard: 'Hello.', shown: 'Hola.', who: null, at: now - 1000, ...more });

test('what is kept comes back the same', () => {
  const lines = [line(), line({ who: 'Ana' }), line({ from: 'es', to: 'en', heard: 'Hola.', shown: 'Hello.', who: '' })];
  assert.deepEqual(unpack(pack(lines), now), lines);
});

test('old lines do not come back', () => {
  const lines = [line({ at: now - KEEP - 1, shown: 'Vieja.' }), line({ shown: 'Nueva.' })];
  assert.deepEqual(unpack(pack(lines), now).map((l) => l.shown), ['Nueva.']);
});

test('damaged storage gives an empty conversation, not an error', () => {
  for (const text of ['', 'null', '{}', '{"a":', '[null, 3, {"from":"fr"}]', pack([line({ shown: '' }), line({ at: 'x' }), line({ at: now + 1e6 })])]) {
    assert.deepEqual(unpack(text, now), [], text);
  }
});

test('shared text has both languages, and a name when the speaker changes', () => {
  const lines = [line({ who: 'Ana' }), line({ who: 'Ana', heard: 'Hungry?', shown: '¿Tienes hambre?' }), line({ who: 'Tom', heard: 'Yes.', shown: 'Sí.' })];
  assert.equal(asText(lines, 'Title'), 'Title\n\nAna:\nHola.\n(Hello.)\n\n¿Tienes hambre?\n(Hungry?)\n\nTom:\nSí.\n(Yes.)');
});

test('a conversation in French comes back too', () => {
  const lines = [line({ from: 'fr', to: 'es', heard: 'Tu as faim ?', shown: '¿Tienes hambre?' })];
  assert.deepEqual(unpack(pack(lines), now), lines);
});
