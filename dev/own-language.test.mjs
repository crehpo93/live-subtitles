import test from 'node:test';
import assert from 'node:assert/strict';
import check from '../docs/language-check.js';
import { otherLanguage, realSpanish } from '../docs/own-language.js';

// Each line was played to the app's own listeners: seconds, score, and what they wrote.
const spanish = (seconds, score, text) => otherLanguage({ score, th: check['es-en'].th, wordsTell: true }, text, seconds);
const english = (seconds, score, text) => otherLanguage({ score, th: check['en-es'].th }, text, seconds);

test('correct Spanish is kept', () => {
  for (const [seconds, score, text] of [
    [2.88, 1.528, 'el domingo vamos a la Romareda.'],
    [2.31, 1.129, 'el domingo vamos a la Romareda.'],
    [3.13, 1.341, 'el domingo vamos a la Romareda a ver el partido.'],
    [2.92, 0.45, 'El domingo vamos a la Romadela.'],
  ]) assert.equal(spanish(seconds, score, text), false, text);
});

test('Spanish in an odd voice is saved by its real words', () => {
  for (const [seconds, score, text] of [
    [2.69, 0.236, 'Ennteluel ha caído una nevada tremenda.'],
    [3.3, 0.14, 'no me digas que has perdido las ygave sotable.'],
    [3.2, 0.21, 'me dejajan el móvil en casa de tu padre.'],
    [2.8, 0.2, 'A una sale el tren para la vsca.'],
    [5.4, 0.33, 'La reunión empieza las diez, pero yo voy a negarr ru portrotarme por el tráfico.'],
    [5.2, 0.49, 'compramos los billetes de avión para Londres porque estaban de cerca.'],
  ]) {
    assert.equal(otherLanguage({ score, th: check['es-en'].th }, text, seconds), true, `hidden before: ${text}`);
    assert.equal(spanish(seconds, score, text), false, text);
  }
});

test('English is still left out when listening for Spanish', () => {
  for (const [seconds, score, text] of [
    [3.5, -1.422, 'Ess más ve de no bula, ba. si.'],
    [3.4, -0.852, 'Es todo de me va.'],
    [2.1, -0.897, 'Motterdin medió en plaza.'],
    [2.7, -2.022, 'No camp más no me te.'],
    [2.4, -1.522, 'Aran entreyó casa en el estosto.'],
  ]) assert.equal(spanish(seconds, score, text), true, text);
});

test('words cannot save what sounds nothing like Spanish, nor a brief phrase', () => {
  assert.equal(spanish(3, check['es-en'].th[1] - 1.5, 'mañana vamos al partido'), true);
  assert.equal(spanish(1.5, check['es-en'].th[0] - 0.2, 'mañana vamos al partido'), true);
});

test('only long real words count', () => {
  assert.equal(realSpanish('y yo que no me lo sé'), false);
  assert.equal(realSpanish('domingo tontada sotable tomamate ygave'), false);
  assert.equal(realSpanish('el domingo vamos a la Romareda'), true);
  assert.equal(realSpanish(''), false);
});

test('English from the far end of a meeting table is kept', () => {
  for (const [seconds, score, text] of [
    [3.43, -0.544, "get told I think he's four months around."],
    [2.3, -0.632, 'So this is great under twenty fifth.'],
    [2.27, -0.625, 'Well, was that you were doing it?'],
    [3.95, -0.613, "Yeah, I think it's yesterday in one earlier years this year."],
  ]) assert.equal(english(seconds, score, text), false, text);
});

test('Spanish is still left out when listening for English, however fluent it reads', () => {
  for (const [seconds, score, text] of [
    [3, -1.194, 'But I like so shampoo'],
    [3.5, -1.204, 'Me that the most obligated to our demo is in a fair'],
    [2.5, -1.244, 'Are we thought going away soon that they sold them out?'],
  ]) assert.equal(english(seconds, score, text), true, text);
});

test('a listener without a score leaves nothing out', () => assert.equal(otherLanguage({}, 'hola', 3), false));
