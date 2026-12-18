import test from 'node:test';
import assert from 'node:assert/strict';
import { People, isOther, heardTalking } from '../docs/people.js';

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

test('a voice that is hard to tell still has a closest person', () => {
  const people = new People();
  assert.equal(people.closest(voice(1, 0))[0], null);
  people.whose(voice(1, 0), 3);
  people.whose(voice(5, 0), 3);
  assert.equal(people.closest(voice(5, 0.5))[0], 2);
});

test('following someone hides everybody else, also before the voice is known', () => {
  const ana = new Set([1]);
  assert.equal(isOther({ heard: true }, ana), true, 'nobody knows yet who is talking');
  assert.equal(isOther({ heard: true, talking: true }, ana), false, 'it sounds like Ana');
  assert.equal(isOther({ heard: true, talking: true, told: true, person: 2 }, ana), true, 'it was Luis after all');
  assert.equal(isOther({ heard: true, told: true, person: 1 }, ana), false);
  assert.equal(isOther({ heard: true, told: true, person: null, closest: 2 }, ana), true);
  assert.equal(isOther({ heard: true, told: true, person: 2 }, new Set([1, 2])), false, 'following both');
  assert.equal(isOther({ heard: true, told: true, person: 2 }, new Set()), false, 'following nobody');
});

test('an early guess at who is talking has to be clear', () => {
  const people = new People();
  const mix = (a, b) => Float32Array.from({ length: 16 }, (_, i) => (i === 1 ? a : i === 5 ? b : 0));
  people.whose(mix(1, 0), 3);
  people.whose(mix(0, 1), 3);
  assert.equal(people.isChosen(mix(1, 0.2), new Set([1])), true);
  assert.equal(people.isChosen(mix(1, 0.95), new Set([1])), null);
  assert.equal(people.isChosen(mix(0.2, 1), new Set([1])), false);
  assert.equal(people.isChosen(mix(0.2, 1), new Set([1, 2])), true);
});

test('a sentence that two people share waits until it is divided', () => {
  const ana = new Set([1]);
  const after = (...checks) => { const line = { heard: true }; checks.forEach((c) => heardTalking(line, c)); return line; };
  assert.equal(isOther(after(true), ana), false);
  assert.equal(isOther(after(null), ana), true);
  assert.equal(isOther(after(false, true, true), ana), true, 'Luis began it, so his words are in there');
  assert.equal(isOther(after(true, false), ana), true, 'one early guess, and it was wrong');
  assert.equal(isOther(after(true, true, false), ana), false, "Ana's words stay");
  assert.equal(after(true, true, false).held, true, 'and nothing is added to them');
});

test('saved voices are known from the first sentence next time', () => {
  const voice = (k) => Float32Array.from({ length: 16 }, (_, i) => (i === k ? 1 : 0.05));
  const before = new People();
  before.whose(voice(1), 3);
  before.whose(voice(6), 3);
  const kept = before.saved(new Set([2])); // only the named one is kept
  assert.equal(kept.length, 1);

  const after = new People();
  after.restore(kept.map((p) => ({ ...p, voice: Array.from(p.voice) })));
  assert.equal(after.whose(voice(6), 0.8), 2, 'a short first sentence is enough for a saved voice');
  assert.equal(after.whose(voice(11), 3), 3, 'someone new gets a new number after the saved ones');
});

test('a recorded voice makes a person, or adds to one', () => {
  const voice = (k) => Float32Array.from({ length: 16 }, (_, i) => (i === k ? 1 : 0.05));
  const people = new People();
  const ana = people.teach(voice(2), 10);
  assert.equal(people.whose(voice(2), 0.8), ana);
  assert.equal(people.teach(voice(2), 10, ana), ana, 'recording Ana again improves Ana');
  people.forget(ana);
  assert.equal(people.whose(voice(2), 0.8), null, 'a forgotten voice is not known any more');
});
