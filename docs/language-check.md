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
