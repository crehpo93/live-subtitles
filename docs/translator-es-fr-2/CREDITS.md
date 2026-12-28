# Spanish-to-French translator

[opus-mt-es-fr](https://huggingface.co/Helsinki-NLP/opus-mt-es-fr) by Helsinki-NLP
(Apache 2.0), in the ONNX copy made by [Xenova](https://huggingface.co/Xenova/opus-mt-es-fr).
First, `tokenizer.json` is rebuilt from the original `source.spm` by
`dev/french/make-tokenizer.py`. The copy online has one list for French and Spanish
mixed together, so many words were split wrongly ("anoche" as "a-no-che").

Second, it was trained further on everyday dialogue from
[OpenSubtitles](https://opus.nlpl.eu/OpenSubtitles), by way of OPUS, and on family sayings
written for this app. The weights are 50% the newly trained ones and 50% the original.
How: `dev/french/teach/README.md`.
