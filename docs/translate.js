// One heard line of English -> Spanish as it is said in Spain, or Spanish -> English.
// French is in french.js, and with English in french-english.js. TRANSLATE, at the end, has them all by way.
import { plainEnglish, sentences } from './slang.js';
import { tidy } from './segmenter.js';
import { readSpeech, likeSpain, toSeveral } from './spain.js';
import { fromFrench, toFrench } from './french.js';
import { frenchToEnglish, englishToFrench } from './french-english.js';
import { plainSpanish, frases, likeEnglish, tidySpanish, joinShort } from './spanish.js';

// `translate` turns one English sentence into Spanish.
export async function toSpanish(english, translate) {
  const spanish = [];
  let plural = false; // "Hi guys. Are you hungry?" speaks to several people throughout
  for (const part of sentences(tidy(plainEnglish(english)))) {
    const sentence = tidy(part.replace(/([^.])\.$/, '$1')); // a question inside a longer line gets its mark too
    const said = readSpeech(sentence, plural);
    // The translator often says "vosotros" by itself. When it does not, spain.js turns "tú" into it.
    if (said.plural && said.text && said.named) {
      const whole = await translate(sentence);
      if (toSeveral(whole)) {
        spanish.push(likeSpain(whole, { text: sentence, plural: false }));
        plural = true;
        continue;
      }
    }
    plural = said.plural;
    spanish.push(likeSpain(said.text ? await translate(said.text) : '', said));
  }
  return spanish.join(' ').replace(/([^.])\.\.(?!\.)/g, '$1.');
}

// One heard line of Spanish -> English.
export async function toEnglish(spanish, translate) {
  const english = [];
  for (const part of joinShort(frases(plainSpanish(tidySpanish(spanish))))) { const plain = tidySpanish(part); english.push(likeEnglish(await translate(plain), plain)); }
  return english.join(' ');
}

export const TRANSLATE = { 'en-es': toSpanish, 'es-en': toEnglish, 'fr-es': fromFrench, 'es-fr': toFrench, 'fr-en': frenchToEnglish, 'en-fr': englishToFrench };
