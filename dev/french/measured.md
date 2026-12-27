# French and Spanish: what was measured

2026-12-27, on a computer, not on a phone. Share of words heard wrong, so lower is better.

| Real recordings | NVIDIA French, quick half, 4-bit | LinTO, quick half, 4-bit | LinTO with its speller, 4-bit (chosen) |
|---|---|---|---|
| Conversation in meetings (4 people, 153 clips) | 35.9% | 26.7% | 24.2% |
| Phone calls to a bank (177 clips) | 26.4% | 24.8% | 20.6% |
| Read sentences (150 clips) | 11.6% | 11.6% | 9.3% |

- The recordings are SUMM-RE ASRU (LPL and LINAGORA, CC BY-SA 4.0), MINDS-14 and FLEURS (CC BY 4.0).
  LinTO's makers say SUMM-RE was not used to teach it. A fifth SUMM-RE speaker was left out: the
  text did not match the sound. The conversation clips were cut at pauses, one speaker per microphone.
- Numbers written as digits count as wrong when the text has words, for every listener.
- The Spanish listener, already in the app, gets 8.0% wrong on read Spanish (FLEURS).
- Silence and plain noise gave no words.
- In a browser on this computer a line of 5 to 10 seconds took about 1 second to hear and 1 to translate.

Translation, compared with one reference each (chrF, higher is better):

| | Translator alone | With `docs/french.js` |
|---|---|---|
| French to Spanish, 40 everyday lines the rules had not seen | 69.8 | 79.2 |
| Spanish to French, 20 such lines | 72.1 | 74.0 |
| French to Spanish, 100 Tatoeba lines | 69.1 | 67.6 |
| Spanish to French, 100 Tatoeba lines | 70.1 | 71.0 |

- The everyday lines and their references were written by Claude, not by a native speaker. Some rules
  were added after reading the results, so those lines are no longer unseen.
- Tatoeba falls a little because its Spanish is often Latin American, and because "he roto" is
  sometimes used where the reference has "rompí". The translators may have learnt from Tatoeba.
- Going through English (French to English to Spanish) scored about the same and took longer.

Still weak: names and brands, unfinished sentences, and slang that is not in `docs/french.js`.
