# French-to-English translator

[opus-mt-fr-en](https://huggingface.co/Helsinki-NLP/opus-mt-fr-en) by Helsinki-NLP
(Apache 2.0), in the ONNX copy made by [Xenova](https://huggingface.co/Xenova/opus-mt-fr-en).
First, `tokenizer.json` is rebuilt from the original `source.spm` by
`dev/french/make-tokenizer.py`, because the copy online splits some words wrongly.

Second, it was trained further on everyday dialogue from
[OpenSubtitles](https://opus.nlpl.eu/OpenSubtitles), by way of OPUS, and on family sayings
written for this app. The weights are 70% the newly trained ones and 30% the original.
How: `dev/french-english/README.md`.
