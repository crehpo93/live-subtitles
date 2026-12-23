# Language check

When the app listens in one direction, speech in the other language is left
out, so nobody sees made-up words. Settings has a switch to turn this off.

`language-check.js` holds a small set of numbers that look at what the listener
itself worked out about a phrase: its inner signals averaged over the phrase,
how sure it was of each piece, and how many pieces per second. Nothing extra
runs and nothing is sent anywhere.

The numbers were learned from these open speech collections, all under the
Creative Commons Attribution 4.0 licence:

- MINDS-14, PolyAI (English: UK, Australia, US; Spanish: Spain)
- FLEURS, Google (US English)
- LibriSpeech, Panayotov et al. (English)
- Multilingual LibriSpeech, Pratap et al., Meta (Spanish)
- AMI Meeting Corpus, University of Edinburgh and partners (English meetings)

Recordings were read from the internet in memory; only averaged numbers were
kept. The tools are in `dev/language-check/`.

Tested on voices it never learned from (Spanish talks; Argentinian, Chilean and
Colombian Spanish; Irish, Scottish, Welsh, northern and southern English;
meetings; synthetic voices):

| Phrase length | Own language kept | Other language left out |
|---|---|---|
| about 1.5 s | 97–100% (meetings with a far microphone: about 92%) | 85–96% |
| about 3 s | 95–100% | 96–100% |
| 7 s or more | 95–100% | 96–100% |

## Second look, after update 17

The check hid some correct speech. Two changes:

- **Listening for Spanish:** a phrase of 2.2 seconds or more that falls a little
  short is kept if at least two of its long words, and 40% of them, are real
  Spanish words. English heard by the Spanish listener comes out as made-up words.
  The list, `spanish-words.js`, was counted in the texts of Multilingual
  LibriSpeech and MINDS-14 by `dev/language-check/words.mjs`.
- **Listening for English:** the bar is a little lower for phrases under 5 seconds.
  Words do not help here: the English listener makes fluent English out of Spanish.

Measured on clips of 1.6 to 7 seconds (1.6, 3.2 and 7 where long enough), before and after:

| | Own language hidden | Other language left out |
|---|---|---|
| Spanish, real voices | 2 → 0 of 1077 | 88.6 → 88.1% of 1257 |
| Spanish, rough computer voices | 35 → 17 of 200 | 93.1 → 92.7% of 464 |
| English, real voices | 17 → 7 of 1257 | 91.3 → 89.0% of 1077 |
| English, rough computer voices | 9 → 5 of 464 | 85.5 → 84.0% of 200 |

The limits were chosen on these same clips. On 240 new lines in six natural
computer voices (Piper), 1 → 0 of 120 Spanish lines were hidden and none of 120
English ones; 97.5 to 99.2% of the other language was left out. Most of what still
gets through is under 2.2 seconds long. The real voices are from Google's Chilean,
Argentinian and Colombian Spanish and English dialects, MINDS-14, Multilingual
LibriSpeech and AMI. Not tried on a phone.
