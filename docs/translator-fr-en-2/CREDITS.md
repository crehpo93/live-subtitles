# French-to-English translator

[opus-mt-fr-en](https://huggingface.co/Helsinki-NLP/opus-mt-fr-en) by Helsinki-NLP
(Apache 2.0), in the ONNX copy made by [Xenova](https://huggingface.co/Xenova/opus-mt-fr-en).
First, `tokenizer.json` is rebuilt from the original `source.spm` by
`dev/french/make-tokenizer.py`, because the copy online splits some words wrongly.

Second, it was trained further on everyday dialogue from
[OpenSubtitles](https://opus.nlpl.eu/OpenSubtitles), by way of OPUS, and on family sayings
written for this app.

Third, it learned from about 9,000 lines translated by a much larger open model,
[Hy-MT3-7B](https://huggingface.co/tencent/Hy-MT3-7B) by Tencent (Apache 2.0): everyday lines
from the same subtitles, and what the app's own listeners wrote for real recordings of lessons
([MEscriva/french-education-speech](https://huggingface.co/datasets/MEscriva/french-education-speech), MIT)
and meetings ([AMI](https://groups.inf.ed.ac.uk/ami/corpus/), CC BY 4.0). The weights are those of this last round.
How: `dev/french-english/README.md`.
