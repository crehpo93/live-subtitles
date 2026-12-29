// French and English, both ways, with a stand-in for the translator.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frenchToEnglish, englishToFrench, likeBritish, plainForFrench } from '../docs/french-english.js';
import { plainFrench } from '../docs/french.js';
import { instructions } from '../docs/cloud.js';

// Answers from a list, and remembers what it was asked.
const fake = (answers = {}) => {
  const asked = [];
  const translate = async (said) => { asked.push(said); return answers[said] ?? said; };
  return { asked, translate };
};

test('spoken French reaches the translator as plain French', async () => {
  for (const [heard, plain] of [
    ['y a plus de lait', "Il n'y a plus de lait."],
    ['Ça a été ta journée ?', 'Comment était ta journée ?'],
    ['Tu as pensé à sortir les poubelles ?', "Tu t'es souvenu de sortir les poubelles ?"],
    ['Pense à acheter du pain.', "N'oublie pas d'acheter du pain."],
    ['Tu t\'es trompé de rue.', "Tu t'es trompé de rue."],
    ['Il a eu dix-huit en maths !', 'Il a obtenu dix-huit sur vingt en maths !'],
  ]) {
    const { asked, translate } = fake();
    await frenchToEnglish(heard, translate);
    assert.equal(asked[0], plain);
  }
});

test('"ne" is not added twice', () => {
  assert.equal(plainFrench('Ça ne nous regarde pas.'), 'Ça ne nous regarde pas.');
  assert.equal(plainFrench('Ça nous regarde pas.'), 'Ça ne nous regarde pas.');
});

test('the English is British, and a question stays one', () => {
  assert.equal(likeBritish('Mom left the trash in the apartment.', ''), 'Mum left the rubbish in the flat.');
  assert.equal(likeBritish('You want some fries', 'Tu veux des frites ?'), 'You want some chips?');
  assert.equal(likeBritish("You don't have a fever.", "T'as pas de fièvre."), "You don't have a temperature.");
  assert.equal(likeBritish('My pants are dirty.', 'Mon pantalon est sale.'), 'My trousers are dirty.');
});

test('the English is no ruder than the French', () => {
  assert.equal(likeBritish('Damn, I forgot.', "Mince, j'ai oublié."), 'Oh no, I forgot.');
  assert.equal(likeBritish('Damn, I forgot.', "Merde, j'ai oublié."), 'Damn, I forgot.');
});

test('British English is said so that the translator understands it', () => {
  assert.equal(plainForFrench("I'm knackered."), "I'm exhausted.");
  assert.equal(plainForFrench("Let's meet at half six."), "Let's meet at six thirty.");
  assert.equal(plainForFrench('Is there a cash machine here?'), 'Is there an ATM here?');
  assert.equal(plainForFrench('She has a temperature.'), 'She has a fever.');
  assert.match(plainForFrench("I can't be bothered to cook."), /don't feel like cooking/);
});

test('places in Aragón are not looked for when the subtitles are French', () => {
  assert.equal(plainForFrench('We saw the Pillar and the Jaka.'), 'We saw the Pillar and the Jaka.');
});

test('one person at home is "tu"; several people and strangers are "vous"', async () => {
  const one = fake({ 'Are you coming?': 'Vous venez ?', 'My darling, are you coming?': 'Mon chéri, tu viens ?' });
  assert.equal(await englishToFrench('Are you coming?', one.translate), 'Tu viens\u00a0?');
  const kids = fake({ 'Are you coming, kids?': 'Vous venez, les enfants ?' });
  assert.equal(await englishToFrench('Are you coming, kids?', kids.translate), 'Vous venez, les enfants\u00a0?');
  assert.equal(kids.asked.length, 1);
  const sir = fake({ 'Can I help you, sir?': 'Puis-je vous aider, monsieur ?' });
  assert.equal(await englishToFrench('Can I help you, sir?', sir.translate), 'Je peux vous aider, monsieur\u00a0?');
});

test('when "tu" cannot be had cleanly, the first answer stays', async () => {
  const odd = fake({ 'Are you coming?': 'Vous venez ?', 'My darling, are you coming?': 'Vous venez, ma chérie ?' });
  assert.equal(await englishToFrench('Are you coming?', odd.translate), 'Vous venez\u00a0?');
});

test('Gemini and Claude are told about French and English, without any Spanish', () => {
  for (const [from, to] of [['fr', 'en'], ['en', 'fr']]) {
    const told = instructions(from, to, true);
    assert.ok(!/Spanish|usted|vosotros|¿/.test(told), told);
    assert.match(told, from === 'fr' ? /talking in French; translate into natural British English/ : /talking in English; translate into natural French/);
  }
});

test('"plus de" says that there is none left, and questions are asked as at home', async () => {
  const { translate } = fake({ "We've run out of coffee.": 'On a plus de café', "There's no milk.": 'Il y a plus de lait', 'When are you coming home?': 'Quand rentres-tu ?', "There's more milk.": 'Il y a plus de lait' });
  assert.equal(await englishToFrench("We've run out of coffee.", translate), "On n'a plus de café");
  assert.equal(await englishToFrench("There's no milk.", translate), "Il n'y a plus de lait");
  assert.equal(await englishToFrench("There's more milk.", translate), 'Il y a plus de lait');
  assert.equal(await englishToFrench('When are you coming home?', translate), 'Tu rentres quand\u00a0?');
});

test('"a plus de fièvre" is said to have none, but "a plus de jouets" may be more', async () => {
  for (const [heard, plain] of [
    ['Le bébé a plus de fièvre.', "Le bébé n'a plus de fièvre."],
    ['Il a plus de jouets que moi.', 'Il a plus de jouets que moi.'],
  ]) {
    const { asked, translate } = fake();
    await frenchToEnglish(heard, translate);
    assert.equal(asked[0], plain);
  }
});
