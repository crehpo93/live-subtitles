# learn.py <es|fr|en> : learns to tell the listener's own language from the other, from what
# listen.py kept, and writes the numbers for docs/language-check.js to <ear>.json. The limits
# come only from voices it learned from (each scored by a copy that never heard them):
# they give up this share of the own language. The rest are unseen voices, for testing.
import glob, json, re, sys
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold

ear = sys.argv[1]
STRENGTH, GIVE_UP = {'es': (.003, .01), 'fr': (.002, .01), 'en': (.002, .01)}[ear]
LENGTHS = (1.6, 3.2, 7)
source = (Path(__file__).resolve().parents[3] / 'docs/spanish-words.js').read_text(encoding='utf-8')
known = set(source[source.index("'") + 1:source.rindex("'")].split())


# The same as wordSigns() in docs/own-language.js.
def word_signs(text, seconds):
    words = re.findall(r'[^\W\d_]+', text.lower())
    long = [w for w in words if len(w) >= 4]
    real = [w for w in long if w in known]
    letters = lambda some: sum(map(len, some))
    return [len(real) / max(1, len(long)), min(len(real) / seconds, 2.5), (len(long) - len(real)) / seconds,
            sum(len(w) == 1 for w in words) / seconds, letters(real) / max(1, letters(words))]


files = sorted(glob.glob(f'heard/*-{ear}-?.npz'))
X = np.concatenate([np.load(f)['signals'] for f in files])
rows = [r for f in files for r in json.load(open(f[:-3] + 'json'))]
if ear == 'es': X = np.concatenate([X, [word_signs(r['text'], r['seconds']) for r in rows]], 1)
column = lambda f: np.array([f(r) for r in rows])
own, length, train = column(lambda r: r['lang'] == ear), column(lambda r: r['len']), column(lambda r: r['use'] == 'train')
who, where, empty = column(lambda r: r['who']), column(lambda r: r['set'].split(':')[0]), column(lambda r: not re.search(r'[^\W\d_]', r['text']))
middle, spread = X[train].mean(0), X[train].std(0) + 1e-3
A = (X - middle) / spread
weight = np.zeros(len(rows))  # each length and language counts the same
for l in LENGTHS:
    for v in (True, False):
        m = train & (length == l) & (own == v)
        weight[m] = train.sum() / 6 / m.sum()


def fit(some): return LogisticRegression(C=STRENGTH, max_iter=500).fit(A[some], own[some], sample_weight=weight[some])


index, unseen = np.where(train)[0], np.zeros(len(rows))
for a, b in GroupKFold(5, shuffle=True, random_state=0).split(index, groups=who[index]):
    unseen[index[b]] = fit(index[a]).decision_function(A[index[b]])
model = fit(index)
score = model.decision_function(A)
th = [float(np.quantile(unseen[train & own & (length == l)], GIVE_UP)) for l in LENGTHS]
hidden = score < np.array([th[LENGTHS.index(l)] for l in length])

print(len(rows), 'phrases,', train.sum(), 'to learn from; limits', np.round(th, 3))
for title, m in (('own language hidden', own), ('other language left out', ~own), ('other language, left out or nothing written', None)):
    out = hidden if m is not None else hidden | empty
    m = ~train & (~own if m is None else m)
    print(title, *(f'| {l} s: {out[m & (length == l)].sum()} of {(m & (length == l)).sum()} ({out[m & (length == l)].mean():.1%})' for l in LENGTHS))
    for s in sorted(set(where[m])): print('   ', s, *(f'{out[m & (length == l) & (where == s)].mean():.1%}' for l in LENGTHS))
short = lambda v: float(f'{v:.5g}')
w = model.coef_[0] / spread
entry = dict(b=short(model.intercept_[0] - (w * middle).sum()), th=[round(t, 3) for t in th], w=[short(v) for v in w])
if ear == 'es': entry.update(w=entry['w'][:-5], words=entry['w'][-5:], signals='logs')
json.dump(entry, open(f'{ear}.json', 'w'), separators=(',', ':'))
json.dump([dict(r, score=round(float(s), 3)) for r, s in zip(rows, score)], open(f'scores-{ear}.json', 'w'))
