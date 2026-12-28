# Teaching the French and Spanish translators more everyday speech

How `docs/translator-fr-es-2` and `docs/translator-es-fr-2` were made from Helsinki-NLP's
opus-mt models, on 4 processor cores and no graphics card. The scripts expect to run in one
work folder outside the repository, with these beside them:

- `d/`: the English-Spanish and English-French parts of OpenSubtitles (OPUS), as parquet files
- `m/fr-es`, `m/es-fr`: the original models, as safetensors
- `x/fr-es`, `x/es-fr`: Xenova's ONNX copies in full precision

1. `join.py` pairs French and Spanish subtitles that share the same English line.
2. `filt.py` drops Latin American, rude and mismatched pairs, and leans towards Spain.
3. `score.py` asks the original model how likely each pair is, and `build.py` keeps the likely
   ones, adds `phrases.txt` (family sayings written by Claude, repeated 13 times) and
   passes three quarters of the lines through the app's own code with `prep.mjs`. Lines used for
   testing are left out.
4. `train.py fr-es 33` trains for 33 minutes.
5. `mix.py fr-es 0.7` blends 70% of the trained weights with 30% of the original (0.5 for
   Spanish to French, which trained for 28 minutes). Fully trained,
   the translator was better at home but forgot other things ("ma carte" became "mi mapa").
6. `export.py` puts the weights in the ONNX files and makes them 8-bit, like the app's.

`run.mjs fr-es lines/fr-final.txt` translates a list through the app's own code. In `lines/`,
`dev` and `test` were read while fixing things; `final` was written before the last check and read
only then. A few rules were added after it, so it is no longer unseen either.
The subtitles themselves are not in the repository.
