# Teaching the French and English translators more everyday speech

How `docs/translator-fr-en-2` and `docs/translator-en-fr-2` were made from Helsinki-NLP's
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

That gave the translators of update 21. Those of update 22 learned from a larger one, in `teacher/`:

6. `pick.py` chooses lines that sound like a family, `hear.py` writes down what the app's listeners
   hear in real recordings, and `mess.mjs` mixes those lines in.
7. `translate.py` has Hy-MT3-7B (Tencent, Apache 2.0, in 4 bits, run by llama.cpp) translate them,
   about 1.3 lines a second on 4 cores. It took two and a half hours for 9,400 lines.
8. `build.py 25000 3` drops the bad ones (4%), uses the rest in both directions, and adds
   `phrases.txt`, `phrases2.txt` and 25,000 of the film lines.
9. `train.py fr-en 40 <update 21's weights> <out>` reads all of it once, in about 13 minutes.
   A second round (`build.py 14000 4`) sounded more natural but made more mistakes. French to English
   is the first round alone; English to French is 70% the first and 30% the second.

`run.mjs fr-en lines/fr-dev.txt <model folder>` translates a list through the app's own code.
In `lines/`, `dev` was read while fixing things. `final` was written before the last check and
read only then. `family-dev` and `family-final` are the same for update 22. The subtitles themselves are not in the repository.
