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


## French and Spanish

The French listener now leaves out Spanish, and the Spanish listener leaves out
French. English and Spanish use the same numbers as before: in a browser, 96 clips
gave exactly the same text, score and answer as update 18.

French is closer to Spanish than English is, so the Spanish listener writes some of
it as real words ("los actores social son"). Two things are different there:

- it looks at the average of the listener's scores before they are turned into
  chances, which shows much more of what it worked out inside. On French phrases of
  1.6 seconds this raised what is left out from 41% to 73%, with limits set the
  same way;
- real and made-up words add or take points, at any length.

The French listener needs neither. It often writes nothing at all when it hears Spanish.

Learned from about 1,390 recordings in each language, from the same four kinds of
collection for both, so that it learns the language and not the recording: MINDS-14,
FLEURS (validation), Multilingual LibriSpeech (dev), and VoxPopuli (validation),
Wang et al., Meta (CC0). Murmuring voices were added behind three in ten.
The limits were set on these voices only, to give up about 1% of the own language.

Tested on voices it never learned from. Each number is hidden or left out of all:

| | 1.6 s | 3.2 s | 7 s |
|---|---|---|---|
| Listening for Spanish: Spanish hidden | 8 of 801 | 3 of 792 | 2 of 632 |
| Listening for Spanish: French left out | 73% | 93% | 98% |
| Listening for French: French hidden | 11 of 801 | 14 of 791 | 11 of 698 |
| Listening for French: Spanish left out | 82% | 96% | 99% |
| the same, or nothing written | 89% | 96% | 99% |

The Spanish voices are from Argentina, Chile, Colombia, books and the European
Parliament; the French ones from books, the European Parliament and lessons
(MEscriva/french-education-speech, used only for testing). The French that is hidden
is nearly all from the lessons (3 to 4% of those phrases), which sound rougher, and
most of it was misheard or not written at all. The French listener may have met some of the books
and parliament speeches when LINAGORA taught it, so the lessons are the fairer test.

Weak spots: about a quarter of French phrases under 2 seconds still get through when
listening for Spanish. No Canadian, African, Belgian or Swiss French was tested on its
own, nor Caribbean Spanish. Not tried on a phone.

The tools are in `dev/language-check/french/`: `cut.py` takes clips from the
collections' parquet files, `listen.py` plays them to the listeners, `learn.py`
works out the numbers and prints this table. A new French or Spanish listener needs
all of it again.

## French and English

The French listener now leaves out English, and the English listener leaves out French.
The numbers for the other four ways are unchanged. They were learned and tested the same way
as French and Spanish, from 1,589 recordings in each language: MINDS-14,
FLEURS (validation), Multilingual LibriSpeech and LibriSpeech (dev), VoxPopuli (validation),
AMI meetings, with near and far microphones, and French lessons
(MEscriva/french-education-speech, MIT).

Tested on recordings it never learned from. Each number is hidden or left out of all:

| | 1.6 s | 3.2 s | 7 s |
|---|---|---|---|
| Listening for French: French hidden | 3 of 800 | 5 of 792 | 2 of 708 |
| Listening for French: English left out | 76% | 96% | 98% |
| the same, or nothing written | 88% | 98% | 98% |
| Listening for English: English hidden | 3 of 876 | 3 of 803 | 2 of 580 |
| Listening for English: French left out | 76% | 96% | 99.7% |
| the same, or nothing written | 81% | 96% | 99.7% |

The English voices are Scottish, Irish, Welsh and northern, books, the European Parliament and
meetings; the French ones are books, the European Parliament and lessons. The lessons do not
say who is speaking, so a few voices may be in both the learning and the testing.

Weak spots: about a quarter of phrases under 2 seconds in the other language still get through,
and more of the French lessons (44%) and of English from a far microphone (58%). Of the English
hidden, most was from a far microphone. Not tried on a phone.

### Right after the other language (update 22, only French and English)

A phrase under 2.2 seconds that follows a phrase in the other language must sound a little more
like the language listened for (`after` in `docs/language-check.js`, applied in
`docs/own-language.js`). It counts for 5 seconds after a phrase that was surely in the other
language by sound alone, and ends as soon as someone speaks the right one.

On the same test recordings, cut to 1.6 seconds, as if each followed the other language:

| | Before | Now |
|---|---|---|
| Listening for French: English left out | 76% | 89% |
| Listening for English: French left out | 76% | 88% |
| French hidden by mistake | 0.4% | 3.5% |
| English hidden by mistake | 0.3% | 1.5% |

So the first very short answer after a change of language is hidden a little more often. In
every other place the numbers above stay as they were.

## Update 23: the listeners taught further

The French and English listeners learned from real conversations (`dev/conversations/`), so the four
sets of numbers that belong to them were learned again, the same way and tested on the same
recordings as above. English and Spanish, when listening for English, is now learned like the
others, also from FLEURS, VoxPopuli and Multilingual LibriSpeech. Listening for Spanish did not change.

| | 1.6 s | 3.2 s | 7 s |
|---|---|---|---|
| Listening for French: French hidden, against Spanish | 4 of 800 | 8 of 792 | 5 of 708 |
| the same, against English | 6 of 800 | 9 of 792 | 6 of 708 |
| Listening for French: Spanish left out | 85% | 97% | 99% |
| Listening for French: English left out | 82% | 97% | 99% |
| Listening for English: English hidden, against Spanish | 5 of 876 | 4 of 803 | 1 of 580 |
| the same, against French | 5 of 876 | 5 of 803 | 2 of 580 |
| Listening for English: Spanish left out | 96% | 99% | 100% |
| Listening for English: French left out | 80% | 98% | 100% |

The first two limits for English against Spanish are still lowered by hand by 0.1 and 0.39, so that people far
from the microphone are kept. Right after the other language, a brief phrase in it is now left out 88 to 89% of
the time, hiding 3.1% of the French and 1.1% of the English.
