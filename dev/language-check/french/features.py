# The same sound features as features() in docs/parakeet.js, for the lab.
import numpy as np

SIZE, WINDOW, HOP, MELS, RATE = 512, 400, 160, 80, 16000
BINS = SIZE // 2 + 1
hann = .5 - .5 * np.cos(2 * np.pi * np.arange(WINDOW) / (WINDOW - 1))
to_mel = lambda hz: np.where(hz < 1000, hz * 3 / 200, 15 + np.log(np.maximum(hz, 1) / 1000) * (27 / np.log(6.4)))
to_hz = lambda mel: np.where(mel < 15, mel * 200 / 3, 1000 * np.exp((mel - 15) * (np.log(6.4) / 27)))
edges = to_hz(to_mel(np.array(RATE / 2)) * np.arange(MELS + 2) / (MELS + 1))
hz = np.arange(BINS) * RATE / SIZE
filters = np.stack([
    np.maximum(0, np.minimum((hz - edges[m]) / (edges[m + 1] - edges[m]), (edges[m + 2] - hz) / (edges[m + 2] - edges[m + 1])))
    * 2 / (edges[m + 2] - edges[m]) for m in range(MELS)])


def features(x):
    x = np.asarray(x, np.float64)
    count = len(x) // HOP + 1
    sharp = np.concatenate([np.zeros(WINDOW // 2), x[:1], x[1:] - .97 * x[:-1], np.zeros(WINDOW)])
    frames = sharp[np.arange(count)[:, None] * HOP + np.arange(WINDOW)] * hann
    side = (SIZE - WINDOW) // 2
    power = np.abs(np.fft.rfft(np.pad(frames, ((0, 0), (side, side))), axis=1)) ** 2
    bands = np.log(power @ filters.T + 2 ** -24).T
    return ((bands - bands.mean(1, keepdims=True)) / (bands.std(1, ddof=1, keepdims=True) + 1e-5)).astype(np.float32)
