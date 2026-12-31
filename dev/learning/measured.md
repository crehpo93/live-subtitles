# Learning from conversations: what was measured

31 December 2026, with the listeners of update 22, on recordings of real people:

- English: the AMI meetings (CC BY 4.0), four groups that met four times, from the microphone
  on the table. Half or a third of the phrases, plus a further quarter for two groups.
- French: SUMM-RE (LINAGORA, CC BY-SA 4.0), three groups, close microphones.
- Spanish: FLEURS (CC BY 4.0), sentences read aloud, as no open conversations were at hand.

## Learning entirely by itself: not used

The app counted the unusual words it heard surely, group by group, and compared unsure words
with them. Over six groups, choosing the points on the other groups each time, it put 15
changes right and 9 wrong in about 69,000 words. A name always misheard ("Omar Sy" as
"au Marcy", 14 times of 14) is never learned that way.

## Being told the words

For each group, up to 20 words or names that a person might add (`words.json`). A change is
right when the phrase ends with fewer wrong words than before, and wrong when it has more.

| | Right | Wrong |
|---|---|---|
| English, four groups | 34 | 12 |
| English, two groups, phrases not used to choose the points | 10 | 3 |
| French, three groups | 19 | 3 |
| Spanish, read aloud | 2 | 0 |
| Another group's words, which hardly anyone says (three tries) | 2 | 0 |

The points were chosen on most of these recordings. Choosing them on the other groups each
time, with an earlier version, gave 60 right and 21 wrong. Most misheard names are still
missed: when "Hans Zimmer" comes out as "on dit meurt", nothing is near enough.

## Noticing names

Names written with a capital inside a sentence, not among the usual words, three times or
more. On all that was heard it found Caprio, Marcy (Omar Sy), Spielberg, Marvel, Nîmes,
Adélaïde, Ciota (La Ciotat), Teletext and Java, and few that were no name.

## If a listener changes

How sure a listener is changes with it. The limits are `UNSURE`, `ENOUGH` and `POINTS` in
`docs/learned.js`. `eval.mjs` and `points.py` are the lab tools used here, as they were: they
expect the recordings already run through the listeners, in `/home/user/lab`.
