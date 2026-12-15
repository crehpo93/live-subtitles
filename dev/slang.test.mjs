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
test('British expressions become plain English', () => {
  for (const [said, plain] of [
    ["I can't be bothered to cook.", "I don't feel like cooking."],
    ["She can't be arsed.", "She doesn't feel like it."],
    ["It's on me tonight.", "I'm paying tonight."],
    ['The spider is on me!', 'The spider is on me!'],
    ['I popped out for milk.', 'I went out for milk.'],
    ['It set me back fifty quid.', 'It cost me fifty pounds.'],
    ["I'm in the mood for pizza.", "I'm in the mood for pizza."],
    ['The milk has gone off.', 'The milk has gone off.'],
    ['Take the rubbish out.', 'Take the rubbish out.'],
    ['I could murder a curry.', 'I would love a curry.'],
  ]) assert.equal(plainEnglish(said), plain);
});

test('fillers and stumbles are dropped, real uses stay', () => {
  for (const [said, plain] of [
    ["So it's it's good, the the design.", "So it's good, the design."],
    ['I was I was going home.', 'I was going home.'],
    ["An option that's just there and, you know, they don't use it.", "An option that's just there and they don't use it."],
    ['You know, I like it.', 'I like it.'],
    ['So I mean we should go.', 'So we should go.'],
    ['Do you know him?', 'Do you know him?'],
    ['You know what I mean?', 'You know what I mean?'],
    ['You know the answer.', 'You know the answer.'],
    ['I mean it.', 'I mean it.'],
    ['I clicked on it it did nothing.', 'I clicked on it it did nothing.'],
    ["I I've seen it.", "I've seen it."],
    ['So you you can put it on the T. V. tonight.', 'So you can put it on the TV tonight.'],
    ["I didn't know that that was you.", "I didn't know that that was you."],
    ['He had had enough.', 'He had had enough.'],
    ['I told you you were right.', 'I told you you were right.'],
    ['It was very very good.', 'It was very very good.'],
    ['I know what it is.', 'I know what it is.'],
  ]) assert.equal(plainEnglish(said), plain);
});

test('initials do not end a sentence, and "just so you know" keeps its meaning', () => {
  assert.deepEqual(sentences('She got her S.A.T. Score today. He lives in the U.S. Now.'), ['She got her S.A.T. Score today.', 'He lives in the U.S. Now.']);
  assert.deepEqual(sentences('So do I. He left.'), ['So do I.', 'He left.']);
  assert.match(plainEnglish("Just so you know, I'm not going."), /^just to let you know, I'm not going/i);
});
