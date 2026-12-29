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

## Taught more everyday speech (2026-12-28)

Before and after further training (`teach/`) and new rules in `docs/french.js`, through the app's
own code, on 40 new family lines each way that nothing had been tuned on:

| | Before | After |
|---|---|---|
| French to Spanish, chrF | 62.6 | 68.1 |
| Spanish to French, chrF | 62.0 | 66.2 |
| French to Spanish, lines clearly wrong | 7 of 40 | 4 of 40 |
| Spanish to French, lines clearly wrong | 12 of 40 | 11 of 40 |

- The lines, the references and the marking are Claude's, knowing which answer was which.
- Reading those lines showed three faults, fixed afterwards: hundreds ("neuf cents" became nine
  cents), a half sentence left out at a comma, and some sayings. After that 2 of 40 were still
  clearly wrong each way, but those lines were no longer unseen.
- "vous" is now taken as several people one knows (vosotros) unless the line sounds formal
  (monsieur, pouvez-vous, votre banque). One stranger addressed without such a word gets vosotros.
- On 78 lines the phone heard in real recordings, most of what is wrong was heard wrong first,
  and the new translators do not mend that.

Still weak: names and brands, unfinished sentences, and slang that is not in `docs/french.js`.

## Gemini, for real (2026-12-27)

`gemini-3.5-flash-lite`, through the app's own `docs/cloud.js`, with Eduardo's approval: 80 lines, then the 44 French recordings again after one change to the instructions. About $0.07 in all, worked out from the tokens Gemini reported at $0.30 and $2.50 per million.

60 lines were open recordings (28 of conversation, 16 of phone calls, 16 of read Spanish), first heard by the listener on the phone. 20 were written everyday lines.

Of the 60 recordings, subtitles whose meaning was clearly wrong, against what was really said:

| On the phone alone | Gemini, text only | Gemini, with the sound |
| --- | --- | --- |
| 33 | 14 | 8 |

Claude did the marking, once, knowing which answer was which, so take the numbers as a guide. They are for the first round.

- With the sound, Gemini put right words the phone had missed: "changer d'après quelques semaines" back to "changer d'adresse dans quelques semaines", "promenade fixe" to "promo Netflix", "le sol" to "le solde".
- It still copies the phone when the French sounds alike: "aux fermetures des jours" for "au fur et à mesure des jours" stayed wrong both ways.
- The written everyday lines were right nearly everywhere, on the phone and with Gemini.
- Time from this machine: about 0.6 s for text and 1.2 s with the sound. One of the 60 sound requests was too slow in the first round and fell back to text; none in the second.
- Changed after the first round: "euh" was being kept in the subtitles, "voilà" once became "Ostras", and "vous" to a bank became vosotros. One line in the instructions now covers these. In the second round "voilà" and most of the hesitations were right, and the bank was usted in nearly all lines; "arrêtez" still came out as "parad".

Claude with French has not been tried for real.
