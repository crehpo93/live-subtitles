import test from 'node:test';
import assert from 'node:assert/strict';
import { People, isOther, heardTalking } from '../docs/people.js';

// A made-up voice: mostly one direction, plus a little of everything else.
const voice = (who, wobble = 0.3) => Float32Array.from({ length: 16 }, (_, i) => (i === who ? 1 : 0) + wobble * Math.sin(i * 7 + who));

test('the same voice keeps its number, a new voice gets the next', () => {
  const people = new People();
  assert.equal(people.whose(voice(1), 5), 1);
  assert.equal(people.whose(voice(5), 5), 2);
  assert.equal(people.whose(voice(1, 0.2), 2), 1);
  assert.equal(people.whose(voice(5, 0.1), 0.7), 2);
});

test('one phrase is not enough to make a person, but the wait is made up for', () => {
  const people = new People();
  const first = people.hear('a', voice(1, 0), 2);
  assert.equal(first.get('a'), null, 'too little heard to say there is somebody');
  const then = people.hear('b', voice(1, 0), 4);
  assert.deepEqual([...then], [['a', 1], ['b', 1]], 'and now the first phrase has its person too');
});

test('phrases that are hard to tell do not make up people', () => {
  const people = new People();
  const clear = (who) => Float32Array.from({ length: 64 }, (_, i) => (i === who ? 1 : 0));
  for (let i = 0; i < 6; i++) { people.whose(clear(0), 4); people.whose(clear(1), 4); }
  const given = Array.from({ length: 40 }, (_, i) => people.whose(clear(10 + i), 1.5));
  assert.deepEqual([...new Set(given)], [null], 'forty odd phrases, and nobody new');
});

test('a phrase given to the wrong person is corrected when more is heard', () => {
  const people = new People();
  const at = (angle) => Float32Array.of(Math.cos(angle), Math.sin(angle), 0);
  people.hear('ana', at(0), 5);
  assert.equal(people.hear('luis', at(1.2), 2).get('luis'), 1, 'a little like Ana, and nobody else is known');
  let changed = new Map();
  for (let i = 0; i < 4 && !changed.has('luis'); i++) changed = people.hear(`more ${i}`, at(1.5), 4);
  assert.equal(changed.get('luis'), 2);
  assert.equal(people.personOf('luis'), 2);
  assert.equal(people.personOf('ana'), 1);
});

test('a very short unknown sound is left without a name', () => {
  const people = new People();
  assert.equal(people.whose(voice(1), 0.6), null);
  people.whose(voice(1, 0), 5);
  assert.equal(people.whose(voice(9, 0), 0.6), null);
  assert.equal(people.whose(voice(9, 0), 5), 2);
});

test('two numbers can be joined into one person', () => {
  const people = new People();
  people.hear('a', voice(1, 0), 5);
  people.hear('b', voice(5, 0), 5);
  assert.deepEqual([...people.join(1, 2)], [['b', 1]]);
  assert.equal(people.whose(voice(5, 0), 3), 1);
  assert.equal(people.whose(voice(1, 0), 3), 1);
  assert.equal(people.saved(new Set([1])).length, 1, 'saved as one person');
});

test('a name stays with its voice, also in a crowd and after hours', () => {
  const people = new People();
  const clear = (who) => Float32Array.from({ length: 32 }, (_, i) => (i === who ? 1 : 0));
  people.whose(clear(0), 5);
  people.whose(clear(1), 5);
  people.name(1);
  people.name(2);
  const keep = new Set([1, 2]);
  for (let i = 0; i < 900; i++) people.whose(clear(2 + (i % 5)), 3, keep);
  assert.equal(people.whose(clear(0), 2, keep), 1);
  assert.equal(people.whose(clear(1), 2, keep), 2);
  assert.equal(people.whose(clear(6), 2, keep), 7, 'five others, numbered after the two with names');
});

test('two people with names never become one', () => {
  const people = new People();
  people.restore([{ id: 1, voice: voice(1, 0.3), heard: 20 }, { id: 2, voice: voice(1, 0.5), heard: 20 }]);
  const keep = new Set([1, 2]);
  assert.equal(people.whose(voice(1, 0.3), 3, keep), 1);
  assert.equal(people.whose(voice(1, 0.5), 3, keep), 2);
});

test('a voice that is hard to tell still has a closest person', () => {
  const people = new People();
  assert.equal(people.closest(voice(1, 0))[0], null);
  people.whose(voice(1, 0), 5);
  people.whose(voice(5, 0), 5);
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
  people.whose(mix(1, 0), 5);
  people.whose(mix(0, 1), 5);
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
  before.whose(voice(1), 5);
  before.whose(voice(6), 5);
  const kept = before.saved(new Set([2])); // only the named one is kept
  assert.equal(kept.length, 1);

  const after = new People();
  after.restore(kept.map((p) => ({ ...p, voice: Array.from(p.voice) })));
  assert.equal(after.whose(voice(6), 0.8), 2, 'a short first sentence is enough for a saved voice');
  assert.equal(after.whose(voice(11), 5), 1, 'someone new gets a number nobody has');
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
