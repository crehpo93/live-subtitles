import test from 'node:test';
import assert from 'node:assert/strict';
import { Segmenter, tidy, joinable, joined } from '../docs/segmenter.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function make() {
  const out = { finals: [], live: [] };
  out.s = new Segmenter({ onFinal: (t) => out.finals.push(t), onLive: (t) => out.live.push(t), pauseMs: 30 });
  return out;
}

test('final results settle once, even when repeated', () => {
  const o = make();
  o.s.update('how are'); o.s.update('how are you', true); o.s.update('how are you', true);
  assert.deepEqual(o.finals, ['how are you']);
});

test('a pause settles text that never becomes final, then continues', async () => {
  const o = make();
  o.s.update('good morning'); await wait(60);
  o.s.update('good morning how did you sleep'); await wait(60);
  assert.deepEqual(o.finals, ['good morning', 'how did you sleep']);
});

test('recogniser starting over does not lose words', async () => {
  const o = make();
  o.s.update('I am very happy'); await wait(60);
  o.s.update('I'); o.s.update('I think so'); await wait(60);
  o.s.update('no'); o.s.update('no thanks'); await wait(60);
  assert.deepEqual(o.finals, ['I am very happy', 'I think so', 'no thanks']);
});

test('a small correction to settled text is not repeated', async () => {
  const o = make();
  o.s.update('I went to the store'); await wait(60);
  o.s.update('I went to a store'); await wait(60);
  assert.deepEqual(o.finals, ['I went to the store']);
});

test('non-stop talking is split, and every word survives in order', async () => {
  const o = make();
  const words = ('we went to the market this morning and bought some bread but they had no milk so we ' +
    'drove to the other shop near the school which was closed because of the holiday').split(' ');
  for (let i = 1; i <= words.length; i++) o.s.update(words.slice(0, i).join(' '));
  o.s.endSession();
  assert.ok(o.finals.length >= 2);
  assert.equal(o.finals.join(' '), words.join(' '));
});

test('a new session starts clean', () => {
  const o = make();
  o.s.update('see you later'); o.s.endSession();
  o.s.update('see you tomorrow', true);
  assert.deepEqual(o.finals, ['see you later', 'see you tomorrow']);
});

test('tidy adds capitals and punctuation', () => {
  assert.equal(tidy('where are you going'), 'Where are you going?');
  assert.equal(tidy('do you want coffee'), 'Do you want coffee?');
  assert.equal(tidy('when I was young'), 'When I was young.');
  assert.equal(tidy("i think i'm late"), "I think I'm late.");
  assert.equal(tidy('Already done!'), 'Already done!');
});

test('a sentence cut by a pause is put back together', () => {
  assert.equal(joinable('If you press the other button in another mode,', 'It will change the colour.'), true);
  assert.equal(joined('If you press the other button in another mode,', 'It will change the colour.'), 'If you press the other button in another mode, it will change the colour.');
  assert.equal(joined('So these are all', "I'm sure"), "So these are all I'm sure");
  assert.equal(joinable('That is all.', 'Then we go'), false);       // already finished
  assert.equal(joinable('Somebody playing with it. Okay', 'We are going'), false); // a new sentence after okay
  assert.equal(joinable('Maybe I can find anyone', 'Well, if you find it'), false);
});
test('French halves join, but not across an aside', () => {
  assert.equal(joinable('Si tu veux venir avec nous,', 'Il faut partir maintenant.', 'fr'), true);
  assert.equal(joinable('On y va', 'D’accord, j’arrive', 'fr'), false);
  assert.equal(joinable('Je pense que oui', 'On verra', 'fr'), false);
});
