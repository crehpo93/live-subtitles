import test from 'node:test';
import assert from 'node:assert/strict';
import { plainEnglish, sentences } from '../docs/slang.js';
import { literal } from './phrases.mjs';

test('ordinary sentences are left alone', () => { for (const t of literal) assert.equal(plainEnglish(t), t); });
test('slang is rewritten by meaning', () => {
  assert.equal(plainEnglish('she hit me up yesterday'), 'she contacted me yesterday');
  assert.equal(plainEnglish("let's bounce this place is dead"), "let's leave. This place is boring");
  assert.equal(plainEnglish("let's bounce before he comes"), "let's leave before he comes");
  assert.equal(plainEnglish("he's such a tool"), "he's a jerk");
});
test('sentences are separated, titles are not', () => {
  assert.deepEqual(sentences('Let\'s leave. This is boring.'), ["Let's leave.", 'This is boring.']);
  assert.deepEqual(sentences('Dr. Smith is here. Come in!'), ['Dr. Smith is here.', 'Come in!']);
});