# How many people are talking

Eduardo saw 4 people counted as 46. Until update 19, a single phrase that did not
match well made a new person, and nothing was corrected later. `docs/people.js` now
groups the whole conversation again after each phrase, shows a number only once a
few seconds of that voice were heard, and corrects earlier lines.

Measured by listening with `docs/ears.js` in Node, then giving what it heard to the
old and the new `people.js`. "Right" is the share of speaking time under that
person's one main number, at the end.

| Conversations | People | Counted before | Counted now | Right before | Right now |
| --- | --- | --- | --- | --- | --- |
| 16 AMI meetings, one distant microphone, 20 min (not used for tuning) | 4 (one has 3) | 8 to 58, average 22.9 | 1 to 4, average 3.6, 12 exact | 86% | 91% |
| 6 made-up Spanish conversations (CIEMPIESS speech, simulated room), 10 min | 4 | 4 to 8, 1 exact | 5 with 4, one with 3 | 88% | 91% |
| 5 French meetings (SUMM-RE, close microphones put in a simulated room), 10 min | 4 (one has 3) | 5 to 10 | 4 exact, one with 3 for 4 | 80% | 87% |

When a phrase first appears, 86% is right in the AMI meetings: the rest comes from corrections.

Names, over all 34 AMI meetings: named after 5 minutes, that person's later words carry
the right name 88% of the time (55% before), a wrong one 4% (3% before). With voices saved
from an earlier meeting: 85% (59% before), wrong 2% (6% before).

Work per phrase: about 12 ms on the test computer, up to 40 ms after 2,600 phrases.
Phrases beyond the latest 300 are packed together, so it stays about the same.

Still weak: loud background chatter (4 people came out as 2 to 7), people who say little
(under about 50 seconds they may be joined with someone else), and 8 people (6.4 on average).
Not tried: an iPhone, children.

What did not help: another voice model (the full-size WeSpeaker ResNet34, CAM++), no limit
of 8 people, or only a looser match.
