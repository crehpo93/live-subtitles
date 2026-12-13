import test from 'node:test';
import assert from 'node:assert/strict';
import { readSpeech, likeSpain } from '../docs/spain.js';

// [English, what the translator answers to the sentence it is given, what should be shown]
const check = (cases) => {
  for (const [english, raw, shown] of cases) assert.equal(likeSpain(raw, readSpeech(english)), shown, english);
};

test('several people are spoken to as vosotros', () => check([
  ['Are you guys coming to dinner?', '¿Vienes a cenar?', '¿Venís a cenar?'],
  ['You all have to see this.', 'Tienes que ver esto.', 'Tenéis que ver esto.'],
  ['Did you guys sleep well?', '¿Dormiste bien?', '¿Dormisteis bien?'],
  ['Do you all like it?', '¿Te gusta?', '¿Os gusta?'],
  ['Did you guys bring your jackets?', '¿Trajiste tus chaquetas?', '¿Trajisteis vuestras chaquetas?'],
  ['Is this your car, guys?', '¿Es este tu auto?', '¿Es este vuestro coche, chicos?'],
  ['If you guys need anything, call me.', 'Si necesitas algo, llámame.', 'Si necesitáis algo, llamadme.'],
  ['You two should go home.', 'Deberías irte a casa.', 'Deberíais iros a casa.'],
  ['You guys look tired.', 'Te ves cansada.', 'Os veis cansados.'],
  ['You guys are ready.', 'Estás listo.', 'Estáis listos.'],
]));

test('commands', () => check([
  ['Kids, put on your shoes.', 'Ponte los zapatos.', 'Niños, poneos los zapatos.'],
  ['Guys, sit down please.', 'Siéntate, por favor.', 'Chicos, sentaos, por favor.'],
  ['Come here, you two.', 'Ven aquí.', 'Venid aquí.'],
  ['Do not worry, guys.', 'No te preocupes.', 'No os preocupéis, chicos.'],
  ['Tell it to me, you two.', 'Dímelo.', 'Decídmelo.'],
]));

test('greeting several people', () => check([
  ['Hi guys.', 'Hola.', 'Hola, chicos.'],
  ['Hi everyone, how are you?', 'Hola, ¿cómo estás?', 'Hola a todos, ¿cómo estáis?'],
  ['Hey guys, are you hungry?', 'Oye, ¿tienes hambre?', 'Oíd, chicos, ¿tenéis hambre?'],
]));

test('one person stays tú, and other people stay ellos', () => check([
  ['How are you?', '¿Cómo estás?', '¿Cómo estás?'],
  ['They are late.', 'Llegan tarde.', 'Llegan tarde.'],
  ['I saw the guys at the bar.', 'Vi a los chicos en el bar.', 'Vi a los chicos en el bar.'],
  ['Are you all right?', '¿Estás bien?', '¿Estás bien?'],
  ['Do you guys have questions about the trips?', '¿Tienes preguntas sobre los viajes?', '¿Tenéis preguntas sobre los viajes?'],
  ['When you guys travel, do you buy things?', 'Cuando viajas, ¿compras cosas?', 'Cuando viajáis, ¿compráis cosas?'],
  ['You guys know they want the houses.', 'Sabes que quieren las casas.', 'Sabéis que quieren las casas.'],
]));

test('the past of today is "he ido", of yesterday "fui"', () => {
  assert.equal(readSpeech('I went to the store this morning.').text, 'I have gone to the store this morning.');
  assert.equal(readSpeech('Did you eat today?').text, 'Have you eaten today?');
  assert.equal(readSpeech('Grandpa went to the doctor today.').text, 'Grandpa has gone to the doctor today.');
  assert.equal(readSpeech('The kids ate well today.').text, 'The kids have eaten well today.');
  assert.equal(readSpeech('I saw him yesterday.').text, 'I saw him yesterday.');
  check([
    ['Have you guys eaten yet?', '¿Ya comiste?', '¿Ya habéis comido?'],
    ['Have you seen it?', '¿Lo viste?', '¿Lo has visto?'],
    ['Did you see the photos?', '¿Viste las fotos?', '¿Viste las fotos?'],
  ]);
});

test('words used in Spain, with the right gender', () => check([
  ['Do you want some juice?', '¿Quieres jugo?', '¿Quieres zumo?'],
  ['Buy some shrimp and beans.', 'Compra unos camarones y frijoles.', 'Compra unas gambas y judías.'],
  ['I need a new computer.', 'Necesito una computadora nueva.', 'Necesito un ordenador nuevo.'],
  ['We took the bus.', 'Tomamos el autobús.', 'Cogimos el autobús.'],
  ['Take the second train.', 'Toma el segundo tren.', 'Coge el segundo tren.'],
  ['Take your medicine.', 'Toma tu medicina.', 'Toma tu medicina.'],
  ['Where did you guys park?', '¿Dónde estacionaste?', '¿Dónde aparcasteis?'],
  ['My dad is here.', 'Mi papa está aquí.', 'Mi papa está aquí.'],
  ['Okay.', 'De acuerdo.', 'Vale.'],
]));

test('a touch of Aragón', () => check([
  ['Wait a little bit.', 'Espera un poco.', 'Espera un poquico.'],
  ['Wait a moment.', 'Espera un momentito.', 'Espera un momentico.'],
  ['It is my favorite, I need it.', 'Es mi favorito, lo necesito.', 'Es mi favorito, lo necesito.'],
  ['Grandma is sleeping.', 'La abuela está durmiendo.', 'La yaya está durmiendo.'],
  ['My grandmother is sleeping.', 'Mi abuela está durmiendo.', 'Mi abuela está durmiendo.'],
  ['Give me the bucket.', 'Dame el cubo.', 'Dame el pozal.'],
]));
