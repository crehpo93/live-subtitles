# Teaching the French and English translators more everyday speech

How `docs/translator-fr-en-1` and `docs/translator-en-fr-1` were made from Helsinki-NLP's
opus-mt models, on 4 processor cores and no graphics card. Results are in `measured.md`.
The scripts expect to run in one work folder outside the repository, with these beside them:

- `d/`: the English-French part of OpenSubtitles (OPUS), as parquet files
- `m/fr-en`, `m/en-fr`: the original models, as safetensors
- `x/fr-en`, `x/en-fr`: Xenova's ONNX copies in full precision
- `lines/`, with `phrases.txt` copied into it

1. `prepare.py` drops rude, mismatched and film-only pairs, and leans towards family talk.
   For English to French it keeps "vous" only for several people or strangers.
2. `score.py fr-en 200000` asks the original model how likely each pair is.
3. `build.py` keeps the likely ones, adds `phrases.txt` (family sayings written by Claude,
   repeated 13 times) and passes three quarters of the lines through the app's own code with
   `prep.mjs`. Lines used for testing are left out.
4. `train.py fr-en 22` trains for 22 minutes, and the same for `en-fr`.
5. `../french/teach/mix.py fr-en 0.7` blends 70% of the trained weights with 30% of the original,
   and `../french/teach/export.py` puts them in the ONNX files and makes them 8-bit.
   `tokenizer.json` comes from `../french/make-tokenizer.py`.

`run.mjs fr-en lines/fr-dev.txt <model folder>` translates a list through the app's own code.
In `lines/`, `dev` was read while fixing things. `final` was written before the last check and
read only then. The subtitles themselves are not in the repository.
