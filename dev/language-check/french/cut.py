# cut.py <file.parquet> <name> <language> <train|test> <how many> : takes evenly spread
# recordings out of an open speech collection's parquet file and keeps up to 8 seconds of
# each, 16 kHz, in data/. The files used are listed in docs/language-check.md.
import io, json, os, sys
import numpy as np, pyarrow.parquet as pq, soundfile as sf

path, name, lang, use, want = sys.argv[1:6]
want = int(want)
TEXT = ('raw_transcription', 'transcript', 'transcription', 'raw_text', 'text')


def decode(data):
    x, rate = sf.read(io.BytesIO(data), dtype='float32', always_2d=True)
    x = x.mean(1)
    if rate != 16000:
        n = len(x) * 16000 // rate
        x = np.interp(np.arange(n) * rate / 16000, np.arange(len(x)), x)
    peak = np.abs(x).max() + 1e-9
    start = max(0, int(np.argmax(np.abs(x) > peak * .1)) - 3200)
    return (np.clip(x[start:start + 8 * 16000] / peak * .9, -1, 1) * 32767).astype(np.int16)


file = pq.ParquetFile(path)
step = max(1, file.metadata.num_rows // want)
columns = [c for c in file.schema_arrow.names if c in ('audio', 'speaker_id', 'id', *TEXT)]
sounds, notes, i = [], [], 0
for batch in file.iter_batches(16, columns=columns):
    for j in range(batch.num_rows):
        if i % step == 0 and len(sounds) < want:
            row = {c: batch.column(c)[j].as_py() for c in columns}
            x = decode(row['audio']['bytes'])
            if len(x) >= 16000:
                sounds.append(x)
                notes.append(dict(lang=lang, use=use, set=name, who=name + str(row.get('speaker_id', row.get('id', i))),
                                  said=next((row[c] for c in TEXT if row.get(c)), '')))
        i += 1
os.makedirs('data', exist_ok=True)
np.savez(f'data/{name}-{lang}-{use}.npz', x=np.concatenate(sounds), n=[len(x) for x in sounds])
json.dump(notes, open(f'data/{name}-{lang}-{use}.json', 'w'))
print(name, lang, use, len(sounds), 'clips,', len({n['who'] for n in notes}), 'voices')
