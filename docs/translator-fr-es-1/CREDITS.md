# French-to-Spanish translator

[opus-mt-fr-es](https://huggingface.co/Helsinki-NLP/opus-mt-fr-es) by Helsinki-NLP
(Apache 2.0), in the ONNX copy made by [Xenova](https://huggingface.co/Xenova/opus-mt-fr-es).
One change: `tokenizer.json` is rebuilt from the original `source.spm` by
`dev/french/make-tokenizer.py`. The copy online has one list for French and Spanish
mixed together, so many words were split wrongly ("anoche" as "a-no-che").
