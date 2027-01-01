// The family's own words: kept on the phone, and compared with what was unsure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Learned, wordsOf, usualness, namesIn, splitter, fitSpelled, fitSteps, soundOf, recheck, rewrite } from '../docs/learned.js';
import french from '../docs/usual-fr.js';
import pieces from '../docs/parakeet-fr-words.js';

const DAY = 86400e3;
const now = 20000 * DAY;
const usual = usualness(french);
// "▁Au ▁marché" -> pieces, all as sure as said
const written = (text, sure = -1) => text.split(' ').map((word) => ({ text: `▁${word}`, sure }));

test('a name heard three times is offered, however it was spelled', () => {
  const words = new Learned('', now);
  words.notice('fr', ['Marcy'], now);
  words.notice('fr', ['Marsy'], now);
  assert.deepEqual(words.offers('fr'), []);
  words.notice('fr', ['Marcy'], now);
  assert.deepEqual(words.offers('fr').map(({ word, times }) => [word, times]), [['Marcy', 3]]);
  assert.deepEqual(words.offers('en'), []);
  assert.deepEqual(words.offers('fr', ['Marcy']), [], 'already the name of a person');
});

test('a corrected name is no longer offered, and is known by how it was misheard', () => {
  const words = new Learned('', now);
  words.notice('fr', ['Marcy', 'Marcy', 'Marcy'], now);
  assert.equal(words.add('Omar Sy', words.offers('fr')[0]), true);
  assert.deepEqual(words.offers('fr'), []);
  assert.deepEqual(words.known(['Ana', 'Omar Sy']), [{ word: 'Omar Sy', as: ['Marcy'] }, { word: 'Ana', as: [] }]);
  const again = new Learned(words.pack(), now);
  assert.deepEqual(again.known(), words.known());
});

test('refused names stay away, and old ones are forgotten', () => {
  const words = new Learned('', now);
  words.notice('es', ['Teruel', 'Teruel', 'Teruel', 'Huesca', 'Huesca', 'Huesca'], now);
  words.refuse('es', words.offers('es').find(({ word }) => word === 'Teruel'));
  words.notice('es', ['Teruel', 'Teruel', 'Teruel'], now);
  assert.deepEqual(new Learned(words.pack(), now).offers('es').map(({ word }) => word), ['Huesca']);
  assert.deepEqual(new Learned(words.pack(), now + 61 * DAY).offers('es'), []);
});

test('erasing what was noticed leaves the words that were added', () => {
  const words = new Learned('', now);
  words.notice('es', ['Huesca'], now);
  words.add('Teruel');
  words.forgetNoticed();
  assert.equal(words.pack(), JSON.stringify({ added: [{ word: 'Teruel', as: [] }], unwanted: [], noticed: {} }));
});

test('only words are kept: no sentences, no numbers, nothing broken', () => {
  const words = new Learned('', now);
  for (const bad of ['', '  ', 'ab', '<b>hola</b>', '12345', 'x'.repeat(31), null]) assert.equal(words.add(bad), false, String(bad));
  assert.equal(words.add("  L'Hospitalet  "), true);
  for (const broken of ['{', '[]', '5', '{"added":5,"noticed":{"fr":5,"xx":[]}}', '{"added":[{}],"noticed":{"fr":[null,{"sound":5}]}}']) {
    assert.deepEqual(new Learned(broken, now).known(), []);
  }
});

test('names are capitals inside a sentence, on words not everybody uses', () => {
  const words = wordsOf(written("Marsy arrive. Caprio vient de Nîmes avec Marcy, et Paris aussi."), 'fr');
  assert.deepEqual(namesIn(words, usual), ['Nîmes', 'Marcy']);
  assert.deepEqual(namesIn(wordsOf([{ text: '▁c', sure: 0 }, { text: "'", sure: 0 }, { text: 'est', sure: 0 }, { text: '▁d', sure: 0 }, { text: "'", sure: 0 }, { text: 'Adelin', sure: 0 }], 'fr'), usual), ['Adelin']);
});

test('words are split the way the listener writes them', () => {
  const split = splitter(pieces);
  const back = (ids) => ids.map((i) => pieces[i]).join('');
  assert.equal(back(split('Omar Sy')), '▁Omar▁Sy');
  assert.equal(back(split('omar', true)), 'omar');
  assert.equal(split('Ω'), null);
});

test('sounds: spellings that sound the same are the same', () => {
  assert.equal(soundOf('marcy', 'fr'), soundOf('marsy', 'fr'));
  assert.equal(soundOf('vaca', 'es'), soundOf('baca', 'es'));
});

// A listener that hears "a b" clearly, piece by piece: 0 = a, 1 = b, 2 = nothing.
test('what was said fits better than what was not', async () => {
  const says = [0, 2, 1, 2];
  const row = (k) => [0, 1, 2].map((i) => (i === k ? -0.1 : -4));
  const scores = Float32Array.from(says.flatMap(row));
  const steps = (ids) => fitSteps({ scores, width: 3, blank: 2 }, ids, 0, 4);
  assert.ok(steps([0, 1]) > steps([1, 0]) + 5);
  assert.ok(steps([0, 1]) > steps([0]) + 2);
  const spell = async (t, { n }) => ({ scores: row(says[t] === [0, 1][n] ? says[t] : 2), next: () => ({ n: n + 1 }) });
  const spelled = (ids) => fitSpelled({ spell, blank: 2 }, { n: 0 }, ids, 0, 4);
  assert.ok(await spelled([0, 1]) > await spelled([1, 0]) + 5);
});

const split = (word) => [word];
const options = (gain) => ({ language: 'fr', usual, split, fit: async (first, end, ids) => (ids ? gain : 0) });
const heardAs = async (text, known, gain, sure) => {
  const words = wordsOf(written(text, sure), 'fr');
  return rewrite(words, await recheck(words, known, options(gain)));
};
const omar = [{ word: 'Omar Sy', as: ['Marcy'] }];

test('an unsure word becomes theirs when it sounds alike and fits the sound', async () => {
  assert.equal(await heardAs("J'aime Marcy.", omar, 0), "J'aime Omar Sy.");
  assert.equal(await heardAs('Avec Ansimer, ils passent', [{ word: 'Hans Zimmer', as: [] }], 1), 'Avec Hans Zimmer, ils passent');
});

test('it stays as heard when it was sure, does not fit, or is nothing like it', async () => {
  assert.equal(await heardAs("J'aime Marcy.", omar, 0, -0.01), "J'aime Marcy.");
  assert.equal(await heardAs("J'aime Marcy.", omar, -15), "J'aime Marcy.");
  assert.equal(await heardAs('Je prends du fromage', omar, 5), 'Je prends du fromage');
  assert.equal(await heardAs("J'aime Marcy.", [], 5), "J'aime Marcy.");
});

test('a slow phone does not hold the line up', async () => {
  const words = wordsOf(written('Marcy Marcy Marcy'), 'fr');
  const fit = async (first, end, ids) => { await new Promise((r) => setTimeout(r, 20)); return ids ? 1 : 0; };
  const began = performance.now();
  await recheck(words, omar, { ...options(0), fit, patience: 30 });
  assert.ok(performance.now() - began < 200);
});

test('nothing changes when nothing is known', () => {
  const words = wordsOf(written("Voilà, c'est ça ."), 'fr');
  assert.equal(rewrite(words, []), "Voilà, c'est ça.");
});
