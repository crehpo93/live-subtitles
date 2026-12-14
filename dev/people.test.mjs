import test from 'node:test';
import assert from 'node:assert/strict';
import { People } from '../docs/people.js';

// A made-up voice: mostly one direction, plus a little of everything else.
const voice = (who, wobble = 0.3) => Float32Array.from({ length: 16 }, (_, i) => (i === who ? 1 : 0) + wobble * Math.sin(i * 7 + who));

test('the same voice keeps its number, a new voice gets the next', () => {
  const people = new People();
  assert.equal(people.whose(voice(1), 3), 1);
  assert.equal(people.whose(voice(5), 3), 2);
  assert.equal(people.whose(voice(1, 0.2), 2), 1);
  assert.equal(people.whose(voice(5, 0.1), 0.7), 2);
});

test('a very short unknown sound is left without a name', () => {
  const people = new People();
  assert.equal(people.whose(voice(1), 0.6), null);
  people.whose(voice(1, 0), 3);
  assert.equal(people.whose(voice(9, 0), 0.6), null);
  assert.equal(people.whose(voice(9, 0), 3), 2);
});

test('two numbers can be joined into one person', () => {
  const people = new People();
  people.whose(voice(1, 0), 3);
  people.whose(voice(5, 0), 3);
  people.join(1, 2);
  assert.equal(people.whose(voice(5, 0), 3), 1);
  assert.equal(people.whose(voice(1, 0), 3), 1);
});

test('in a crowd, named people are kept and others make room', () => {
  const people = new People();
  const clear = (who) => Float32Array.from({ length: 32 }, (_, i) => (i === who ? 1 : 0));
  for (let who = 0; who < 20; who++) people.whose(clear(who), 2, new Set([1, 2]));
  assert.equal(people.whose(clear(0), 2, new Set([1, 2])), 1);
  assert.equal(people.whose(clear(1), 2, new Set([1, 2])), 2);
  assert.equal(people.whose(clear(19), 2, new Set([1, 2])), 20);
});
