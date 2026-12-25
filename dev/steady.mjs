// How much of a subtitle is rewritten while someone speaks, with and without
// docs/steady.js. Translates sentences two words at a time with the real translators.
//   npm install --no-save @huggingface/transformers@4.3.2 && node dev/steady.mjs
import { pipeline, env } from '@huggingface/transformers';
import { fileURLToPath } from 'node:url';
import { toSpanish, toEnglish } from '../docs/translate.js';
import { Steady } from '../docs/steady.js';

env.allowRemoteModels = false;
env.localModelPath = fileURLToPath(new URL('../docs/', import.meta.url));

const WAYS = {
  'English to Spanish': ['translator-1', toSpanish, [
    'tomorrow we are going to the beach with the children but if it rains we will stay at home',
    'I was talking to your mother yesterday and she said that she would like to come and see us at christmas',
    'do you remember that restaurant where we had the fish it was really good and not very expensive',
    'could you please put the plates on the table because dinner is almost ready',
    "I don't think he knows what he is doing but we should give him a chance",
    "when I was a child we used to spend every summer at my grandparents' house in the mountains",
    'the doctor told me to rest for a few days and drink a lot of water',
    'are you coming with us or do you want to stay here and watch the film']],
  'Spanish to English': ['translator-es-1', toEnglish, [
    'mañana vamos a la playa con los niños pero si llueve nos quedamos en casa',
    'ayer estuve hablando con tu madre y me dijo que le gustaría venir a vernos en navidad',
    'te acuerdas de aquel restaurante donde comimos pescado estaba muy bueno y no era muy caro',
    'puedes poner los platos en la mesa por favor que la cena ya casi está',
    'no creo que sepa lo que está haciendo pero deberíamos darle una oportunidad',
    'cuando era pequeño pasábamos todos los veranos en casa de mis abuelos en la montaña']],
};
const words = (text) => text.split(/\s+/).filter(Boolean);
const plain = (word) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function measure(all, chooser) {
  let rewritten = 0, said = 0, behind = 0, guesses = 0;
  for (const list of all) {
    const choose = chooser();
    let before = [];
    list.forEach((guess, i) => {
      const shown = words(i === list.length - 1 ? guess : choose(guess)); // the last one is settled
      let same = 0;
      while (same < Math.min(before.length, shown.length) && plain(before[same]) === plain(shown[same])) same++;
      rewritten += before.length - same;
      behind += Math.max(0, words(guess).length - shown.length);
      guesses++;
      before = shown;
    });
    said += before.length;
  }
  return `${(rewritten / said).toFixed(2)} words rewritten for each word, ${(behind / guesses).toFixed(1)} words behind`;
}

for (const [name, [folder, translate, sentences]] of Object.entries(WAYS)) {
  const model = await pipeline('translation', folder, { dtype: 'q8' });
  const ask = async (text) => (await model(text, { max_new_tokens: 120, no_repeat_ngram_size: 6 }))[0].translation_text;
  const all = [];
  for (const sentence of sentences) {
    const said = words(sentence);
    const list = [];
    for (let n = 2; n < said.length + 2; n += 2) list.push(await translate(said.slice(0, n).join(' '), ask));
    all.push(list);
  }
  console.log(name);
  console.log('  as guessed:', measure(all, () => (guess) => guess));
  console.log('  steady:    ', measure(all, () => { const s = new Steady(); return (guess) => s.next(guess); }));
}
process.exit();
