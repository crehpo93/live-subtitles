# Listeners taught with real conversations: what was measured

2026-12-31, on a computer, not on a phone, with the app's own files. Misheard words in every 100: words
changed, missed or added, against what people wrote down. "Euh", "um" and stutters do not count.
Lower is better. No one in these recordings was in the teaching, and nothing was chosen by looking at them.

| | Update 22 | Update 23 |
|---|---|---|
| French, close by: 600 phrases from 6 group conversations (SUMM-RE) | 22.8 | 19.8 |
| The same, as if from across a room (echo and murmur added) | 53.1 | 45.3 |
| English, close by: 500 phrases from friends chatting and dinners (EdAcc, DiPCo) | 16.8 | 16.1 |
| The same, as if from across a room | 41.7 | 37.1 |
| English, two real dinners recorded from across the room: 576 phrases (DiPCo) | 55.2 | 51.2 |
| English, real meetings, one microphone on the table: 400 phrases (AMI) | 26.5 | 22.5 |

So in French about one misheard word in seven is gone, close by and from across the room. In English it is
about one in ten from across the room or a table, and very little close by. More than 35 in 100 are still
misheard from across a room.

## Making the files small lost part of the lessons

On 300 French and 250 English phrases kept for trying things, close by:

| Encoder | Size | French | English |
|---|---|---|---|
| Whole, in 32 bits | 456 MB | 20.3 | 19.5 |
| 4 bits, and every convolution in 8 bits with one scale a layer (as before) | 97 MB | 23.0 | 20.8 |
| 4 bits, one-step-wide convolutions in 8 bits in blocks of 32, the rest whole (`../french/smaller.py`) | 99 MB | 21.2 | 19.9 |

A quick way to compare such files is how far their output is from the whole one's: 7.2%, then 1.9% in French.
4 bits in blocks of 16 for everything came as close (2.1%), but at 108 MB GitHub does not take the file.
The Spanish listener was not checked for this.

Played while trying things, from other sources: French lessons (MEscriva/french-education-speech) 16.9 to 14.8
and read French (FLEURS) 6.1 to 5.6, both after the first round only; read English (FLEURS) 5.4 and 5.4.

- The microphones in the teaching are not an iPhone's.
- The English listener used to be downloaded in 8 bits (136.5 MB). In 4 bits it is 105 MB, and before
  any teaching it heard as well (22.1 against 22.3 on 80 phrases).
- Tried and dropped: blending the taught weights with the original ones, which helped only while the lessons
  were split into the wrong pieces (see `README.md`).

## Tried for the translators, and dropped

The translators were taught 5,900 conversation lines too (with and without the listener's mistakes), translated
by Hy-MT3-7B as in `../french-english/teacher/`. On 200 unseen conversation lines each way the score against that
same model went up (chrF++ 43.5 to 46.8 French to English, 52.4 to 55.5 English to French), but on 40 household
lines translated separately it went down (75.0 to 71.8, 73.3 to 72.6). Comparing 60 changed lines without knowing
which was which, Claude found the new one better in 13 and the old one in 12. It had learned the larger model's manner more
than better meaning, so the app keeps update 22's translators. What still spoils these lines is misheard words.
