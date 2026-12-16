// Spanish as spoken in Spain and Aragón, made plain for the Spanish-to-English translator.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plainSpanish, frases, tidySpanish, likeEnglish, joinShort } from '../docs/spanish.js';

test('Spain and Aragón words become plain Spanish', () => {
  const cases = [
    ['Estoy hecho polvo, mañana curro temprano.', 'Estoy muy cansado, mañana trabajo temprano.'],
    ['Pásame el pozal, maño.', 'Pásame el cubo.'],
    ['Ten cuidado, que te vas a esbarizar.', 'Ten cuidado, que te vas a resbalar.'],
    ['Ese zagal es muy espabilado.', 'Ese chico es muy listo.'],
    ['Un poquico de pan, por favor.', 'Un poquito de pan, por favor.'],
    ['La yaya está echando la siesta.', 'La abuela está echando la siesta.'],
    ['Hace un cierzo que te mueres.', 'Hace un viento frío horrible.'],
    ['Estoy hasta las narices.', 'Estoy harto.'],
    ['¿Qué pasa, tío? ¿Cómo va todo?', '¿Qué pasa? ¿Cómo va todo?'],
    ['Mola mucho tu chaqueta.', 'Me gusta mucho tu chaqueta.'],
    ['Es muy majo tu novio.', 'Es muy simpático tu novio.'],
  ];
  for (const [said, plain] of cases) assert.equal(plainSpanish(said), plain, said);
});

test('ordinary Spanish is left alone', () => {
  for (const s of ['Mañana vamos a comer a casa de la abuela.', 'El tío Pedro viene a cenar.', 'Hace frío en Zaragoza.', 'Vale la pena verlo.', 'Mi tía vive en Huesca.'])
    assert.equal(plainSpanish(s), s);
});

test('Spanish sentences are told apart, and tidied', () => {
  assert.deepEqual(frases('Hola. ¿Qué tal estás? ¡Qué bien! Vale.'), ['Hola.', '¿Qué tal estás?', '¡Qué bien!', 'Vale.']);
  assert.deepEqual(frases('Habla con el Sr. García mañana.'), ['Habla con el Sr. García mañana.']);
  assert.equal(tidySpanish('¿qué hora es'), '¿Qué hora es?');
  assert.equal(tidySpanish('¡qué frío'), '¡Qué frío!');
  assert.equal(tidySpanish('vamos a casa,'), 'Vamos a casa.');
  assert.equal(likeEnglish('Pick up the table when you are done.'), 'Clear the table when you are done.');
});

test('what the listener gets wrong is put right', () => {
  assert.equal(plainSpanish('Hace un cierto que te mueres.'), 'Hace un viento frío horrible.');
  assert.equal(plainSpanish('La yalla está echando la siesta.'), 'La abuela está echando la siesta.');
  assert.equal(plainSpanish('ten cuidado, que te vas a desvariizar.'), 'Ten cuidado, que te vas a resbalar.');
  assert.equal(plainSpanish('Está desvariando otra vez.'), 'Está desvariando otra vez.');
  assert.equal(plainSpanish('¿Qué pasa? tío? ¿Cómo va todo?'), '¿Qué pasa? ¿Cómo va todo?');
  assert.deepEqual(joinShort(['Un poquito de pan.', 'Por favor.']), ['Un poquito de pan, por favor.']);
  assert.deepEqual(joinShort(['Hola.', '¿Qué tal?']), ['Hola.', '¿Qué tal?']);
  assert.equal(likeEnglish('Morning, morning, morning, morning.'), 'Morning.');
  assert.equal(likeEnglish('No, no, no.'), 'No, no, no.');
});

test('everyday Spain Spanish that the translator gets wrong', () => {
  const cases = [
    ['Estoy liadísimo esta semana.', 'Estoy muy ocupado esta semana.'],
    ['No te enrolles, que tengo prisa.', 'No hables tanto, que tengo prisa.'],
    ['Vamos a echar una partida al guiñote.', 'Vamos a jugar a las cartas.'],
    ['¿Quedamos para tomar unas cañas?', '¿Nos vemos para tomar unas cervezas?'],
    ['Se ha ido la luz.', 'Hay un apagón.'],
    ['Esta noche cenamos fuera.', 'Esta noche cenamos en un restaurante.'],
    ['Ese tío es un chulo.', 'Ese tío es muy arrogante.'],
    ['¡Qué chula es tu casa!', '¡Qué bonita es tu casa!'],
    ['Echa un vistazo al horno, que se quema la carne.', 'Echa un vistazo al horno, porque se quema la carne.'],
    ['Chiquet, qué bien te veo.', 'Chico, tienes muy buen aspecto.'],
  ];
  for (const [said, plain] of cases) assert.equal(plainSpanish(said), plain, said);
  assert.equal(likeEnglish("We're not going to town this weekend."), "We're not going to the village this weekend.");
});

test('fillers and surprise', () => {
  const cases = [
    ['Hombre, claro que sí.', 'Claro que sí.'],
    ['Mujer, no te pongas así.', 'No te pongas así.'],
    ['Vamos, que no tiene ni idea.', 'O sea, que no tiene ni idea.'],
    ['¡Anda! Si estás aquí.', '¡Vaya! Estás aquí.'],
    ['¡Ostras, se me ha olvidado!', '¡Vaya, se me ha olvidado!'],
    ['Jo, qué rabia.', 'Vaya, qué fastidio.'],
    ['Ese hombre, el de la gorra, es mi tío.', 'Ese hombre, el de la gorra, es mi tío.'],
  ];
  for (const [said, plain] of cases) assert.equal(plainSpanish(said), plain, said);
  assert.equal(likeEnglish('Really? No shit.'), "Really? You don't say.");
});

test('questions the listener wrote without marks', () => {
  const cases = [
    ['Cariño, has visto mi cartera.', 'Cariño, ¿has visto mi cartera?'],
    ['Quien quiere más tortilla.', '¿Quién quiere más tortilla?'],
    ['donde habéis dejado las llaves', '¿Dónde habéis dejado las llaves?'],
    ['en serio. No me digas.', '¿En serio? No me digas.'],
    ['Que tal el trabajo.', '¿Qué tal el trabajo?'],
    ['Oye, tú sabes dónde está mi chaqueta.', 'Oye, ¿tú sabes dónde está mi chaqueta?'],
    ['Quien la sigue la consigue.', 'Quien la sigue la consigue.'],
    ['Cuando llegues, llámame.', 'Cuando llegues, llámame.'],
    ['Como no venías, me fui.', 'Como no venías, me fui.'],
    ['Sabe si abren el domingo.', 'Sabe si abren el domingo.'],
  ];
  for (const [heard, written] of cases) assert.equal(tidySpanish(heard), written, heard);
});
