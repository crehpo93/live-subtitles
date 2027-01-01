# Teaching the listeners with real conversations

How `docs/listener-fr-2` and `docs/listener-en-1` were made (update 23), on 4 processor cores and no
graphics card. Results are in `measured.md`. The scripts run in one work folder outside the repository.
Needs: pip install torch torchaudio transformers sentencepiece soundfile pyarrow onnx onnx_ir onnxruntime

What they learned from, all with what was said written down by people:

- French: [SUMM-RE](https://huggingface.co/datasets/linagora/SUMM-RE), development and test parts,
  15 hours (LINAGORA, CC BY-SA 4.0). Three groups were kept for trying things and six for the last check.
- English: [EdAcc](https://groups.inf.ed.ac.uk/edacc/) 11 hours (CC BY-SA 4.0),
  [DiPCo](https://zenodo.org/records/8122551) 4 dinners (CDLA-Permissive 1.0) and
  [AMI](https://groups.inf.ed.ac.uk/ami/corpus/) 22 hours with one microphone on the table (CC BY 4.0).
  12 EdAcc conversations, 3 dinners and other AMI meetings were kept apart.

1. `cut.py`, `cuten.py` and `ami.py` cut the recordings into phrases of up to 12 seconds, and `split.py`
   sets the test groups apart. `evset.py` makes the test clips, close by and as if from across a room.
2. `label.py` gives the transcripts the commas, stops and capitals of the listener itself, and leaves out
   "euh", "um" and stutters, so that the subtitles do too.
3. `teach.py lin fr2 65 2e-5 labels.json` teaches for 65 minutes, and `EAR=en` does so for English. Two rounds
   each: the second starts from the first. Half of the sound gets an echo, and most of it murmur or noise.
   What it saves is the average of its latest steps, which is steadier.
4. `bold.py` makes the listener less inclined to write nothing (0.5 French, 0.25 English), because the
   teaching made it shy.
5. `../french/make-listener.py` and `make-english.py` put the weights in the app's files, in 4 bits.
6. `measure.py` counts misheard words, and `measure-app.py` does so with the app's own files.
7. The language filter was learned again: `../language-check/french/`.

**A trap:** the words must be split into pieces exactly as the listener does it, with the
`tokenizer.model` inside NVIDIA's .nemo file. The `tokenizer.json` in LinTO's converted copy splits them
differently. With it the teaching seemed to work (its own score fell from 2.2 to 0.9), but the listener began to misspell.
