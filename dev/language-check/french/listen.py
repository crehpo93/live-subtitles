# listen.py <clips> <es|fr|en> [part/parts] : plays the clips in data/ to one of the app's listeners
# (docs/listener-es-1, docs/listener-fr-1, or for English the two files of Parakeet named in
# docs/ways.js, downloaded into the folder PARAKEET), cut to 1.6, 3.2 and 7 seconds, and keeps in
# heard/ what the check looks at: the averaged signals, how sure it was, and the words.
import json, os, sys
from pathlib import Path
import numpy as np, onnxruntime as ort
from features import features

clips, ear = sys.argv[1:3]
me, parts = map(int, (sys.argv[3] if len(sys.argv) > 3 else '0/1').split('/'))
DOCS = Path(__file__).resolve().parents[3] / 'docs'
source = (DOCS / ('parakeet-words.js' if ear == 'en' else f'parakeet-{ear}-words.js')).read_text(encoding='utf-8')
pieces = json.loads(source[source.index('['):source.rindex(']') + 1])
blank = len(pieces) - 1
options = ort.SessionOptions()
options.intra_op_num_threads = 1
folder = Path(os.environ.get('PARAKEET', '.')) if ear == 'en' else DOCS / f'listener-{ear}-1'
open_file = lambda name: ort.InferenceSession(str(folder / name), options)
if ear == 'en':
    encoder, speller = open_file('encoder-model.int8.onnx'), open_file('decoder_joint-model.int8.onnx')
elif ear == 'es':
    model = open_file('model.onnx')
else:
    encoder, speller = open_file('encoder.onnx'), open_file('speller.onnx')


def spanish(sound):
    scores = model.run(None, sound)[0][0]
    best = scores.argmax(1)
    new = (best != np.concatenate([[blank], best[:-1]])) & (best != blank)
    sure = scores[np.arange(len(best)), best][new]
    # Around its middle, the averaged score is a plain view of the listener's inner state.
    return (scores - scores.mean(1, keepdims=True)).mean(0), sure, [pieces[k] for k in best[new]]


def french(sound):
    inner = encoder.run(None, sound)[0][0]
    last, h, c, sure, wrote = blank, *[np.zeros((1, 1, 640), np.float32)] * 2, [], []
    for t in range(inner.shape[1]):
        for _ in range(10):
            scores, h2, c2 = speller.run(None, {'last': np.array([[last]], np.int64), 'moment': inner[:, t][None, None], 'h': h, 'c': c})
            scores = scores.ravel()
            best = int(scores.argmax())
            if best == blank: break
            sure.append(-np.log(np.exp(scores - scores[best]).sum()))
            wrote.append(pieces[best])
            last, h, c = best, h2, c2
    return inner.mean(1), sure, wrote


def english(sound):
    inner = encoder.run(None, sound)[0][0]
    last, h, c, sure, wrote = blank, *[np.zeros((1, 1, 640), np.float32)] * 2, [], []
    t = here = 0
    while t < inner.shape[1]:
        scores, _, h2, c2 = speller.run(None, {'encoder_outputs': inner[:, t][None, :, None], 'targets': np.array([[last]], np.int32),
                                               'target_length': np.array([1], np.int32), 'input_states_1': h, 'input_states_2': c})
        scores = scores.ravel()
        best, ahead = int(scores[:blank + 1].argmax()), int(scores[blank + 1:].argmax())
        if best != blank:
            sure.append(-np.log(np.exp(scores[:blank + 1] - scores[best]).sum()))
            wrote.append(pieces[best])
            last, h, c, here = best, h2, c2, here + 1
        if not ahead and (best == blank or here >= 10): ahead = 1
        if ahead: here = 0
        t += ahead
    return inner.mean(1), sure, wrote


hear = {'es': spanish, 'fr': french, 'en': english}[ear]
stored = np.load(f'data/{clips}.npz')
everything, ends = stored['x'], np.cumsum(stored['n'])
notes = json.load(open(f'data/{clips}.json'))
chance, signals, heard = np.random.default_rng(7), [], []
for i, note in enumerate(notes):
    noisy, db, seed = chance.random() < .3 and note['use'] == 'train', 5 + 15 * chance.random(), int(chance.integers(1e9))
    if i % parts != me: continue
    clip = everything[ends[i] - stored['n'][i]:ends[i]].astype(np.float32) / 32768
    for length in (1.6, 3.2, 7):
        if length > 1.6 and len(clip) < length * .62 * 16000: continue
        x = clip[:int(length * 16000)]
        if noisy:  # voices murmuring behind, made of other clips
            r, murmur = np.random.default_rng(seed), np.zeros(len(x), np.float32)
            for _ in range(5):
                at = int(r.integers(0, len(everything) - len(x)))
                murmur += everything[at:at + len(x)] / 32768
            x = x + murmur * np.sqrt((x ** 2).mean() / (murmur ** 2).mean() / 10 ** (db / 10))
        bands = features(x)[None]
        mean, sure, wrote = hear({'audio_signal': bands, 'length': np.array([bands.shape[2]], np.int64)})
        seconds = len(x) / 16000
        signals.append(np.concatenate([mean, [np.mean(sure) if len(sure) else -3, len(sure) / seconds]]).astype(np.float32))
        heard.append(dict(note, len=length, seconds=seconds, text=''.join(wrote).replace('▁', ' ').replace('<unk>', '').strip()))
os.makedirs('heard', exist_ok=True)
np.savez(f'heard/{clips}-{ear}-{me}.npz', signals=np.stack(signals))
json.dump(heard, open(f'heard/{clips}-{ear}-{me}.json', 'w'))
print(clips, ear, me, len(heard))
