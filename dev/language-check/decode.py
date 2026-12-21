# Decodes any sound file given on stdin (4-byte length + bytes) to 16 kHz mono float32 on stdout. Keeps nothing.
import sys, io, struct, numpy as np, soundfile as sf
i, o = sys.stdin.buffer, sys.stdout.buffer
while True:
    h = i.read(4)
    if len(h) < 4: break
    b = i.read(struct.unpack('<I', h)[0])
    try:
        x, r = sf.read(io.BytesIO(b), dtype='float32', always_2d=True); x = x.mean(1)
        if r != 16000: x = np.interp(np.arange(0, len(x) * 16000 // r) * r / 16000, np.arange(len(x)), x).astype(np.float32)
    except Exception: x = np.zeros(0, np.float32)
    d = x.astype('<f4').tobytes(); o.write(struct.pack('<I', len(d)) + d); o.flush()
