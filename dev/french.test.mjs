// Checks docs/french.js with pretend translators: no models needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tidyFrench, plainFrench, fromFrench, toFrench, justNow, toYouAll } from '../docs/french.js';

const table = (tests, change) => { for (const [from, to] of tests) assert.equal(change(from), to); };
const pretend = (answers, asked = []) => async (text) => { asked.push(text); return answers[text] ?? `(${text})`; };

test('hesitations and repeated words go, and a missing question mark comes back', () => table([
  ['Je ne suis pas assez euh. Au courant.', 'Je ne suis pas assez au courant.'],
  ['Euh. La pollution', 'La pollution.'],
  ['ce sont les les films', 'Ce sont les films.'],
  ['nous nous levons tôt', 'Nous nous levons tôt.'],
  ["t'es où", "T'es où ?"],
  ['Pourquoi pas.', 'Pourquoi pas.'],
  ['heureusement il est là', 'Heureusement il est là.'],
  ['euh', ''],
], tidyFrench));

test('spoken French becomes plain French, with its "ne"', () => table([
  ["J'sais pas.", 'Je ne sais pas.'],
  ['Y a plus de lait, faut en racheter.', "Il n'y a plus de lait, il faut en racheter."],
  ['Il y a plus de monde que hier.', 'Il y a plus de monde que hier.'],
  ["C'est pas grave, t'inquiète.", "Ce n'est pas grave, ne t'inquiète pas."],
  ["J'ai pas faim.", "Je n'ai pas faim."],
  ['Je ne sais pas.', 'Je ne sais pas.'],
  ["Tu n'as pas froid ?", "Tu n'as pas froid ?"],
  ['Bon appétit tout le monde !', 'Bon appétit !'],
  ['Il est relou ton cousin.', 'Ton cousin est pénible.'],
  ["Je kiffe trop cette chanson.", "J'adore trop cette chanson."],
], plainFrench));

test('24-hour times become times of the day, but lengths of time do not', () => table([
  ['Il arrive à quinze heures.', "Il arrive à trois heures de l'après-midi."],
  ['Le film est à vingt heures trente.', 'Le film est à huit heures et demie du soir.'],
  ["J'ai dormi pendant quinze heures.", "J'ai dormi pendant quinze heures."],
  ['On mange à huit heures.', 'On mange à huit heures.'],
], plainFrench));

test('something just done is "he roto", unless it was long ago', () => {
  assert.equal(justNow('Mi hermano rompió el mando.', 'Mon frère a cassé la télécommande.'), 'Mi hermano ha roto el mando.');
  assert.equal(justNow('Lo vi ayer.', "Je l'ai vu hier."), 'Lo vi ayer.');
  assert.equal(justNow('¿Dónde compraste esto?', 'Où est-ce que tu as acheté ça ?'), '¿Dónde has comprado esto?');
  assert.equal(justNow('Bebió el vino.', 'Il a bu le vin.'), 'Ha bebido el vino.');
  assert.equal(justNow('Cenamos a las nueve.', 'Ils ont dit que le dîner est à neuf heures.'), 'Cenamos a las nueve.');
});

test('several people are vosotros; strangers and other people are not', () => {
  assert.equal(toYouAll('¿Han terminado sus deberes, niños?', 'Vous avez fini vos devoirs, les enfants ?'), '¿Habéis terminado vuestros deberes, niños?');
  assert.equal(toYouAll('¡Chicos, vengan a comer!', 'Les enfants, venez manger !'), '¡Chicos, venid a comer!');
  assert.equal(toYouAll('Señor, olvidó su bolso.', 'Monsieur, vous avez oublié votre sac.'), 'Señor, olvidó su bolso.');
  assert.equal(toYouAll('Los niños duermen.', 'Les enfants dorment.'), 'Los niños duermen.');
  assert.equal(toYouAll('Vienen mañana.', 'Ils viennent demain.'), 'Vienen mañana.');
});

test('each sentence is translated by itself, as the translator would drop one', async () => {
  const asked = [];
  assert.equal(await fromFrench("T'as faim ? Y a du poulet.", pretend({ 'Tu as faim ?': '¿Tienes hambre?', 'Il y a du poulet.': 'Hay pollo.' }, asked)), '¿Tienes hambre? Hay pollo.');
  assert.deepEqual(asked, ['Tu as faim ?', 'Il y a du poulet.']);
});

test('the mother-in-law is not a stepmother', async () => {
  assert.equal(await fromFrench('Ma belle-mère arrive.', pretend({ 'Ma belle-mère arrive.': 'Mi madrastra llega.' })), 'Mi suegra llega.');
});

test('marks written as web code are put right', async () => {
  assert.equal(await toFrench('Llega el tren.', pretend({ 'Llega el tren.': 'C &apos ; est l &apos ; heure.' })), "C'est l'heure.");
});

test('a heard "euh" alone is nothing', async () => assert.equal(await fromFrench('Euh.', pretend({})), ''));

test('Spanish from Spain is made plain for French, and French gets its spaces', async () => {
  const asked = [];
  assert.equal(await toFrench('¿Te apetece una caña?', pretend({ '¿Quieres una cerveza?': 'Tu veux une bière?' }, asked)), 'Tu veux une bière\u00a0?');
  await toFrench('Estoy constipado.', pretend({}, asked));
  assert.deepEqual(asked, ['¿Quieres una cerveza?', 'Estoy acatarrado.']);
});

test('"Hola, buenos días" is one greeting in French', async () => {
  const { toFrench } = await import('../docs/french.js');
  assert.equal(await toFrench('Hola, buenos días.', async () => 'Bonjour, bonjour.'), 'Bonjour.');
});
