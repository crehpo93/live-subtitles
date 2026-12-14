import test from 'node:test';
import assert from 'node:assert/strict';
import { turns, divide } from '../docs/turns.js';

const voice = (...parts) => Float32Array.from({ length: 8 }, (_, i) => parts[i] || 0.05);
const ANA = voice(1);
const LUIS = voice(0, 1);
const LAUGH = voice(0, 0, 1);
const spans = (list) => turns(list).map(({ first, last }) => [first, last]);

test('one person stays in one piece', () => assert.deepEqual(spans([ANA, ANA, ANA]), [[0, 2]]));
test('a change of speaker is found', () => assert.deepEqual(spans([ANA, ANA, LUIS]), [[0, 1], [2, 2]]));
test('an answer and back again', () => assert.deepEqual(spans([ANA, ANA, LUIS, LUIS, ANA]), [[0, 1], [2, 3], [4, 4]]));
test('one odd moment does not split a person', () => assert.deepEqual(spans([ANA, LAUGH, ANA]), [[0, 2]]));
test('the moment of change joins the likelier side', () => assert.deepEqual(spans([ANA, voice(0.2, 1, 1.9), LUIS]).length, 2));
test('nothing and a single stretch', () => {
  assert.deepEqual(spans([]), []);
  assert.deepEqual(spans([ANA]), [[0, 0]]);
});

test('a phrase is cut where its parts say, keeping the first words', () => {
  assert.deepEqual(divide('are you coming tonight yes of course', ['Are you coming to night?', 'Yes, of coarse.']), ['Are you coming tonight', 'Yes of course']);
  assert.deepEqual(divide("Pass the salt. Here you are. Thanks.", ['pass the salt', 'here you are', 'thanks']), ['Pass the salt.', 'Here you are.', 'Thanks.']);
  assert.equal(divide('Yes of course', ['', 'yes of course']), null);
});
