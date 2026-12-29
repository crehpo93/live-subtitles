# French-to-Spanish translator

[opus-mt-fr-es](https://huggingface.co/Helsinki-NLP/opus-mt-fr-es) by Helsinki-NLP
(Apache 2.0), in the ONNX copy made by [Xenova](https://huggingface.co/Xenova/opus-mt-fr-es).
First, `tokenizer.json` is rebuilt from the original `source.spm` by
`dev/french/make-tokenizer.py`. The copy online has one list for French and Spanish
mixed together, so many words were split wrongly ("anoche" as "a-no-che").

Second, it was trained further on everyday dialogue from
[OpenSubtitles](https://opus.nlpl.eu/OpenSubtitles), by way of OPUS, and on family sayings
written for this app. The weights are 70% the newly trained ones and 30% the original.
How: `dev/french/teach/README.md`.
