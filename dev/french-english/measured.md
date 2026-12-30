# French and English translators: what was measured

2026-12-29, on a computer, not on a phone, through the app's own code. Compared with one
reference each (chrF++, higher is better). The lines and references are Claude's, British English
and French of France, not a native speaker's.

| | Helsinki's translator alone | Taught, with `docs/french-english.js` |
|---|---|---|
| French to English, 40 family lines nothing was tuned on | 66.8 | 72.2 |
| English to French, 40 such lines | 64.2 | 68.3 |
| French to English, lines clearly wrong | 3 of 40 | 2 of 40 |
| English to French, lines clearly wrong | 9 of 40 | 5 of 40 |

- Claude did the marking, once, knowing which answer was which. Take it as a guide.
- The translators alone also said "vous" to one person at home in 5 more lines, and none do now.
- Two of the three wrong French lines, and two of the English, had half of what was said left
  out: given two short sentences, the translator drops one. The app sends them one at a time.
- Reading those lines showed a few faults, fixed afterwards: "le bébé a plus de fièvre", "three nil",
  "are you pulling my leg", "don't get cross", "she split up with". They are no longer unseen.

On the 50 lines each way that the rules were tuned on (`lines/*-dev.txt`):

| | Alone | With the rules | Rules and training |
|---|---|---|---|
| French to English | 59.8 | 66.9 | 68.8 |
| English to French | 64.8 | 69.1 | 72.4 |

Most of the gain comes from the rules. Training alone adds little to French to English, more to
English to French.

Still weak: names and brands, unfinished sentences, "his" or "her" where French does not say
which, and "tu" or "vous" where English does not say.

## Update 22: taught by a larger translator (2026-12-30)

The same way of measuring, whole app against whole app, with the `family-*` lines:

| chrF++ | Update 21 | Update 22 |
|---|---|---|
| French to English, 50 lines nothing was tuned on | 67.0 | 72.7 |
| English to French, 50 such lines | 67.3 | 69.8 |
| French to English, lines clearly wrong | 12 of 50 | 8 of 50 |
| English to French, lines clearly wrong | 8 of 50 | 5 of 50 |
| French to English, the 60 lines tuned on | 64.7 | 71.9 |
| English to French, the 60 lines tuned on | 64.9 | 71.9 |

- Claude did the marking, once, knowing which answer was which. These lines have more idioms than
  those of update 21, so the counts of the two tables cannot be compared.
- The large model itself scored 72.9 and 72.3 on the 60 lines.
- Reading the 50 lines showed a few faults, fixed afterwards: "faire la tête", "maîtresse", "it's been
  engaged", "no way", a line ending in "that". They are no longer unseen.
- On 30 lines each way of real speech as the listeners wrote it, the new translators leave out less,
  but nonsense heard still gives nonsense. Mishearing is now the main weak point.
- Tried and dropped: beam search, Helsinki's larger tc-big models, and a 1.8B version of the large model.
