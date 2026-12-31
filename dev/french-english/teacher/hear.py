# hear.py file.parquet ear out.jsonl max least_s most_s skip : what the app's listener writes for whole recordings
import sys,io,json,re
sys.argv,A=[sys.argv[0],'none',sys.argv[2]],sys.argv[1:]
from pathlib import Path
D=str(Path(__file__).resolve().parents[2]/'language-check/french'); sys.path.insert(0,D)
src=open(D+'/listen.py').read().replace("Path(__file__)",f"Path('{D}/listen.py')"); src=src[:src.index("stored = np.load")]; exec(src)
import pyarrow.parquet as pq, soundfile as sf
f=pq.ParquetFile(A[0]); most=int(A[3]); lo,hi=float(A[4]),float(A[5]); skip=int(A[6]); T=[c for c in ('raw_transcription','transcription','text') if c in f.schema_arrow.names][0]
out=open(A[2],'w'); n=i=0
for b in f.iter_batches(16,columns=['audio',T]):
    for r in b.to_pylist():
        i+=1
        if i%skip or n>=most: continue
        said=r[T] or ''
        if not 4<=len(said.split())<=26: continue
        x,rate=sf.read(io.BytesIO(r['audio']['bytes']),dtype='float32',always_2d=True); x=x.mean(1)
        if not lo<=len(x)/rate<=hi: continue
        if rate!=16000: m=len(x)*16000//rate; x=np.interp(np.arange(m)*rate/16000,np.arange(len(x)),x).astype(np.float32)
        x=x/(abs(x).max()+1e-9)*.9; bands=features(x)[None]
        _,_,w=hear({'audio_signal':bands,'length':np.array([bands.shape[2]],np.int64)})
        out.write(json.dumps([said,''.join(w).replace('▁',' ').replace('<unk>','').strip()],ensure_ascii=False)+'\n'); n+=1
    if n>=most: break
print(A[2],n)
