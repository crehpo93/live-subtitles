# Live subtitles

A web app for iPhone and iPad. It listens to people speaking English and shows
large Spanish subtitles as they talk, or the other way round: Spanish in, English
subtitles out. It does the same for French and Spanish, and for French and English. The way is chosen before starting. Open it in Safari, or add it to
the Home Screen to use it as an app.

It is free: no account, no key and no paid service.

- **Translator:** [opus-mt-en-es](https://huggingface.co/Helsinki-NLP/opus-mt-en-es)
  (Helsinki-NLP, CC BY 4.0), trained further for this app on film and series dialogue
  subtitled in Spain, from [OpenSubtitles](https://opus.nlpl.eu/OpenSubtitles) by way of
  OPUS. It is in `docs/translator-1/` and runs on the device.
- **In a Safari tab:** Safari turns speech into text.
- **As a Home Screen app:** iPhones do not offer Safari's speech recognition there,
  so [Parakeet TDT-CTC 110M](https://huggingface.co/nvidia/parakeet-tdt_ctc-110m)
  (NVIDIA, CC BY 4.0) listens on the device instead, in a 4-bit copy in `docs/listener-en-1/` that
  was taught further for this app on real conversations (`dev/conversations/`). Add `?app` to the address to try this
  in any browser.
- **Voices:** a small model
  ([WeSpeaker ResNet34](https://huggingface.co/onnx-community/wespeaker-voxceleb-resnet34-LM),
  CC BY 4.0) tells people apart on the device, so each one can be given a name. Tap a
  name at the top to see only what that person says.
- **Spanish to English:** [FastConformer-Hybrid Large Spanish](https://huggingface.co/nvidia/stt_es_fastconformer_hybrid_large_pc)
  (NVIDIA, CC BY 4.0), its CTC part in a
  [4-bit copy](https://huggingface.co/bbbbbbb9/stt-es-fastconformer-ctc-int4-onnx), listens
  to Spanish on the device. It is in `docs/listener-es-1/`. The translator is
  [opus-mt-es-en](https://huggingface.co/Helsinki-NLP/opus-mt-es-en) (Helsinki-NLP,
  CC BY 4.0, [converted](https://huggingface.co/Xenova/opus-mt-es-en) by Xenova), with its word
  splitter rebuilt so that it reads Spanish words correctly. It is in `docs/translator-es-1/`.
  `docs/spanish.js` first turns Spain and Aragón words into plain Spanish
  (curro, pozal, zagal, cierzo).
- **French and Spanish:** [LinTO FastConformer](https://huggingface.co/linagora/linto_stt_fr_fastconformer_pc)
  (LINAGORA, CC BY 4.0), which learnt from French conversations, listens to French on the device,
  in a 4-bit copy in `docs/listener-fr-2/`, taught further for this app on more of them
  (`dev/conversations/`). Spanish is heard as above. The translators are
  [opus-mt-fr-es](https://huggingface.co/Helsinki-NLP/opus-mt-fr-es) and
  [opus-mt-es-fr](https://huggingface.co/Helsinki-NLP/opus-mt-es-fr) (Helsinki-NLP, Apache 2.0,
  converted by Xenova), each with its word splitter rebuilt and trained further for this app on
  everyday dialogue from [OpenSubtitles](https://opus.nlpl.eu/OpenSubtitles) by way of OPUS, in
  `docs/translator-fr-es-2/` and `docs/translator-es-fr-2/`. `docs/french.js` makes spoken French plain ("y a plus de lait")
  and the answer sound like Spain. How well it does is in `dev/french/measured.md`.
- **French and English:** the same two listeners. The translators are
  [opus-mt-fr-en](https://huggingface.co/Helsinki-NLP/opus-mt-fr-en) and
  [opus-mt-en-fr](https://huggingface.co/Helsinki-NLP/opus-mt-en-fr) (Helsinki-NLP, Apache 2.0,
  converted by Xenova), prepared the same way, in `docs/translator-fr-en-2/` and
  `docs/translator-en-fr-2/`. They also learned from the translations of a much larger open model,
  [Hy-MT3-7B](https://huggingface.co/tencent/Hy-MT3-7B) (Tencent, Apache 2.0), which is not in the app. `docs/french-english.js` makes the English British and the French
  "tu" at home. How well it does is in `dev/french-english/measured.md`.
- **Spanish from Spain:** the translation is adjusted to how people speak in Spain
  (vosotros, "he ido", zumo), with a few words from Aragón.
- **Without internet:** once downloaded, the app opens and translates offline. A new
  version comes by itself the next time there is internet.
- **Like a film:** while listening, one short subtitle at a time, up long enough to read.
  When it stops, the whole conversation is there. Settings can turn film style off.
  A quick answer from someone else shares the screen, with dashes.
- **Names and words of your own:** in Settings, names, places and words can be added, and the
  listener compares them with whatever it was not sure of. With "Learn from conversations" on
  (it starts off), the app also notices names it keeps hearing and offers them there, to be
  confirmed or corrected. Only names are kept, on the phone: never sound or sentences. It works
  when the page does the listening, not with Safari's own recognition. How much it helps is in
  `dev/learning/measured.md`. The lists of usual words come from
  [wordfreq](https://github.com/rspeer/wordfreq) (Robyn Speer, CC BY-SA 4.0).
- **Steady subtitles:** while someone speaks, words already on screen are rarely rewritten
  (`docs/steady.js`, measured by `dev/steady.mjs`).
- **The conversation** stays on the phone for up to 12 hours, so a reload does not lose it,
  and can be shared as text.
- **Gemini or Claude, optional:** off by default, with the person's own paid key. The text
  of each finished line is sent for a better translation. For Gemini, a second switch, also
  off by default, sends the sound of the line too, voices included, so it can correct
  misheard words. If the sound fails, only the text is sent.

## Files

- `docs/`: the app, served by GitHub Pages
- `docs/translator-1/`: the translator. Phones keep it, so a new one needs a new folder name
- `docs/listener-es-1/`: the Spanish listener, kept the same way
- `docs/pairs.js`: the ways it can translate; `dev/pairs.md` says how to add a pair of languages
- `docs/slang.js`: slang and idioms, the place to fix a phrase that translates badly
- `docs/spanish.js`: the same for Spanish to English
- `docs/french.js`: the same for French and Spanish
- `docs/french-english.js`: the same for French and English
- `docs/own-language.js`: leaves out speech in the other language; see `docs/language-check.md`
- `docs/learned.js`: names and words of the people using it, and when to put them
- `docs/spain.js`: Spanish from Spain; the Aragón words are in their own list
- `docs/sw.js`: keeps a copy of the app so it opens without internet. List every new file there
- `dev/`: tests and a local test server

## Testing

With [Node.js](https://nodejs.org) installed:

```
node --test dev/*.test.mjs
node dev/serve.mjs
```