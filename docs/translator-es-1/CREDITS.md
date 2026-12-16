# Spanish-to-English translator

[opus-mt-es-en](https://huggingface.co/Helsinki-NLP/opus-mt-es-en) by Helsinki-NLP
(CC BY 4.0), in the ONNX copy made by [Xenova](https://huggingface.co/Xenova/opus-mt-es-en).
One change: `tokenizer.json` is rebuilt from the original `source.spm`, because the
copy online splits Spanish words with the English list ("fontanero" was translated
as "Saint-Annero", "suegra" as "su grava").
