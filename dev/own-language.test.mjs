import test from 'node:test';
import assert from 'node:assert/strict';
import check from '../docs/language-check.js';
import { otherLanguage, realSpanish, wordSigns } from '../docs/own-language.js';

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

// French and Spanish. Unseen voices, played to the app's own listeners in a browser.
const spanishNotFrench = (seconds, score, text) => otherLanguage({ score, th: check['es-fr'].th, words: check['es-fr'].words }, text, seconds);
const frenchNotSpanish = (seconds, score, text) => otherLanguage({ score, th: check['fr-es'].th }, text, seconds);

test('listening for Spanish, French is left out and Spanish is kept', () => {
  for (const [seconds, score, text] of [
    [1.6, -4.361, 'L du mo, o no conden'],
    [3.2, -5.706, 'las modificación proposé por la Comisión en la'],
    [3.2, -3.963, 'Los actores social f el me tipo de analis.'],
    [3.2, -4.83, 'pues la emoción con la que eltrang personaje había pronu'],
  ]) assert.equal(spanishNotFrench(seconds, score, text), true, text);
  for (const [seconds, score, text] of [
    [1.6, -0.199, 'Si yove hoy, no sabrá.'],
    [1.6, 1.594, 'Salió al mercado nuevo mo.'],
    [3.2, 0.789, 'Si sus Señorías aprueban estos presupuestos y responde.'],
    [3.2, 1.336, 'Voy a ver primero la película original y luego veré la nuevave.'],
  ]) assert.equal(spanishNotFrench(seconds, score, text), false, text);
});

test('listening for French, Spanish is left out and French is kept', () => {
  for (const [seconds, score, text] of [
    [1.6, -3.75, 'Salut à Mercao.'],
    [1.6, -4.275, "Bah primaire l'appelait."],
    [3.2, -6.297, "Boyer primaire l'appel est le roi de la noire."],
  ]) assert.equal(frenchNotSpanish(seconds, score, text), true, text);
  for (const [seconds, score, text] of [
    [1.6, -0.065, "Ah oui, c'est pas une signature."],
    [1.6, 0.874, 'Ça me plaît.'],
    [3.2, 0.689, "Ça, qu'une conférence c'est plus dire un université."],
  ]) assert.equal(frenchNotSpanish(seconds, score, text), false, text);
});

test('French and English are told apart by both listeners', () => {
  const left = (way) => (seconds, score, text, out) => assert.equal(otherLanguage({ score, th: check[way].th }, text, seconds), out, text);
  const french = left('fr-en');
  french(1.6, -3.001, 'De sping driving direct.', true);
  french(3.2, -4.043, 'considérable.', true);
  french(1.6, 4.538, 'Un truc de radio.', false);
  french(3.2, 6.131, "Bah c'était drôle en plus en même temps. Le deux je l'ai pas vu, mais.", false);
  const english = left('en-fr');
  english(1.6, -4.461, 'Enough of that coach to know.', true);
  english(3.2, -5.3, 'for example in the workase', true);
  english(1.6, 1.288, 'We will campaign for an economy.', false);
  english(3.2, 4.525, "That's true. Just brainstorm, yeah.", false);
});

test('words give and take points in the same order as they were learned', () => {
  assert.deepEqual(wordSigns('', 2), [0, 0, 0, 0, 0]);
  assert.deepEqual(wordSigns('Y mañana ygave', 2), [0.5, 0.5, 0.5, 0.5, 0.5]);
});

test('every check has a number for each signal of its listener', () => {
  for (const [way, size] of [['en-es', 512], ['es-en', 1025], ['fr-es', 512], ['es-fr', 1025], ['fr-en', 512], ['en-fr', 512]]) {
    assert.equal(check[way].w.length, size + 2, way);
    assert.equal(check[way].th.length, 3, way);
  }
});

test('right after the other language, a brief phrase must sound more like its own', () => {
  const told = { score: -1.5, th: check['fr-en'].th, after: check['fr-en'].after };
  assert.equal(otherLanguage(told, 'Votre idience', 1.6), false);
  assert.equal(otherLanguage(told, 'Votre idience', 1.6, true), true);
  assert.equal(otherLanguage({ ...told, score: 1 }, 'Ça me plaît.', 1.6, true), false);
  assert.equal(otherLanguage({ ...told, score: -1.2 }, 'Une phrase plus longue.', 3.2, true), false);
  assert.equal(otherLanguage({ score: -1.5, th: check['fr-es'].th }, 'Votre idience', 1.6, true), false);
});
