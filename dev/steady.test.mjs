// Subtitles that hold still while someone speaks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Steady } from '../docs/steady.js';

const run = (guesses) => { const s = new Steady(); return guesses.map((g) => s.next(g)); };

test('grows a word behind, without a full stop that is not there yet', () => {
  assert.deepEqual(run(['Mañana.', 'Mañana iremos.', 'Mañana iremos a la playa.']), ['Mañana', 'Mañana', 'Mañana iremos a la']);
});

test('one odd guess does not rewrite the screen', () => {
  const seen = run(['I was talking to your mother.', 'Yesterday I was talking to your mother and.', 'I was talking to your mother yesterday and she.']);
  assert.deepEqual(seen, ['I was talking to your', 'I was talking to your', 'I was talking to your mother yesterday and']);
});

test('a real change is shown once guesses agree on it', () => {
  const seen = run(['He is a bank.', 'She works in a bank now.', 'She works in a bank now and likes it.']);
  assert.equal(seen[1], 'He is a');
  assert.equal(seen[2], 'She works in a bank now and likes');
});

test('it gives in after three guesses that disagree with the screen', () => {
  const seen = run(['Uno dos tres.', 'A b c d e.', 'F g h i j k.', 'L m n o p q r.']);
  assert.equal(seen.at(-1), 'L m n o p q');
});
