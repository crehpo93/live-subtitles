// Film-style subtitles: short pieces, up long enough to read, none left out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Film, pieces } from '../docs/film.js';

function screen(options = {}) {
  const seen = []; // [when, text]
  let clock = 0;
  const film = new Film({ show: (s) => { const t = s?.answer ? `${s.text} / ${s.answer}` : s?.text ?? ''; if ((seen.at(-1)?.[1] ?? '') !== t) seen.push([clock, t]); }, ...options });
  return {
    film, seen, texts: () => seen.map(([, t]) => t).filter(Boolean),
    say: (id, text, final = true) => film.update(id, text, final, clock),
    wait(ms) { for (const end = clock + ms; clock < end;) film.tick(clock += 100); },
    get clock() { return clock; },
  };
}

test('pieces are short, whole and cut where a reader would pause', () => {
  const text = 'Mañana vamos a la playa con los niños, pero si llueve nos quedamos en casa y hacemos una tarta de chocolate para la abuela.';
  const cut = pieces(text, 42);
  assert.equal(cut.join(' '), text);
  assert.ok(cut.every((p) => p.length <= 42), cut.join(' | '));
  assert.equal(cut[0], 'Mañana vamos a la playa con los niños,');
  assert.deepEqual(pieces('Hola.', 42), ['Hola.']);
  assert.deepEqual(pieces('', 42), []);
  assert.deepEqual(pieces('Supercalifragilisticoespialidoso ya', 10), ['Supercalifragilisticoespialidoso', 'ya']);
});

test('a subtitle stays long enough to read, then goes', () => {
  const s = screen();
  s.say(1, 'Hola.');
  s.wait(3000);
  assert.equal(s.seen.at(-1)[1], 'Hola.');
  s.wait(1000);
  assert.equal(s.seen.at(-1)[1], '');
});

test('the words of someone still speaking grow in place', () => {
  const s = screen();
  s.say(1, 'Vamos', false);
  s.wait(20000);
  assert.equal(s.seen.at(-1)[1], 'Vamos'); // stays while they speak
  s.say(1, 'Vamos a la playa.');
  assert.deepEqual(s.texts(), ['Vamos', 'Vamos a la playa.']);
});

test('fast talk is hurried, in order, with nothing left out', () => {
  const s = screen({ most: () => 42 });
  const lines = Array.from({ length: 12 }, (_, i) => `Esta es la frase número ${i} de la conversación de hoy, y sigue un poco más.`);
  lines.forEach((text, i) => { s.say(i, text); s.wait(4000); });
  s.wait(20000);
  assert.deepEqual(s.texts(), lines.flatMap((l) => pieces(l, 42)));
});

test('a better translation replaces the one on screen, but never brings back an old one', () => {
  const s = screen();
  s.say(1, 'Hola a todos.');
  s.say(1, '¡Hola, chicos!');
  assert.equal(s.seen.at(-1)[1], '¡Hola, chicos!');
  s.wait(10000);
  s.say(1, '¡Buenas!');
  s.wait(1000);
  assert.equal(s.seen.at(-1)[1], '');
});

test('a sentence joined after a pause goes on from where it was', () => {
  const s = screen({ most: () => 42 });
  const first = 'Mañana por la mañana vamos a ir a la playa';
  s.say(1, first);
  s.wait(10000);
  s.say(2, 'con los niños.');
  s.film.join(1, 2, first.length, s.clock);
  s.say(1, `${first} con los niños.`);
  s.wait(500);
  assert.match(s.seen.at(-1)[1], /con los niños\.$/);
});

test('people who are not followed are left out, and do not hold up the others', () => {
  const s = screen({ hidden: (id) => id === 1 });
  s.say(1, 'No.');
  s.say(2, 'Sí.');
  s.wait(8000);
  assert.deepEqual(s.texts(), ['Sí.']);
});

test('a removed line leaves the screen', () => {
  const s = screen();
  s.say(1, 'Ruido', false);
  s.film.remove(1, 0);
  assert.equal(s.seen.at(-1)[1], '');
});

test('a quick answer from someone else shares the screen', () => {
  const s = screen({ pair: (a, b) => a % 2 !== b % 2 });
  s.say(1, '¿Vienes?');
  s.wait(600);
  s.say(2, 'Sí, voy.');
  s.wait(1500);
  assert.deepEqual(s.texts(), ['¿Vienes?', '¿Vienes? / Sí, voy.']);
  s.wait(3000);
  assert.equal(s.seen.at(-1)[1], '');
  s.say(3, 'Vale.');
  s.say(5, 'Pues vamos.'); // the same person: one after the other
  s.wait(8000);
  assert.deepEqual(s.texts().slice(2), ['Vale.', 'Pues vamos.']);
});
