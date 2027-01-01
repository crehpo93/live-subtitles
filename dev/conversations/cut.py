# cut.py file.parquet out.npz-dir : phrases of real French conversation, 1-12 s, with what was said cleaned
import sys,io,json,re,os
import pyarrow.parquet as pq, soundfile as sf, numpy as np
f,out=sys.argv[1:]; os.makedirs(out,exist_ok=True)
def clean(t):
    t=t.replace('’',"'").replace('_',' ').replace('+',' ')
    t=re.sub(r"\s*'\s*","'",t); t=re.sub(r"\s+-\s*(t-)?(?=\w)",lambda m:'-'+(m[1] or ''),t); return re.sub(r'\s+',' ',t).strip()
BAD=re.compile(r"[@*#\[\]()<>=/&%]|SPEAKER|\d|\b\w+-(?!\w)|xxx")
wav=[];meta=[]
for b in pq.ParquetFile(f).iter_batches(1,columns=['meeting_id','audio_id','audio','segments']):
    r=b.to_pylist()[0]; x,rate=sf.read(io.BytesIO(r['audio']['bytes']),dtype='float32',always_2d=True); x=x.mean(1)
    if rate!=16000:
        import torch,torchaudio.functional as F; x=F.resample(torch.from_numpy(x),rate,16000).numpy()
    seg=[s for s in r['segments'] if s['end']>s['start']]; seg.sort(key=lambda s:s['start']); g=[]
    def close():
        if not g: return
        a,e=g[0]['start'],g[-1]['end']; t=clean(' '.join(s['transcript'] for s in g))
        if .6<=e-a<=12.5 and t and not BAD.search(t):
            y=x[max(0,int((a-.15)*16000)):int((e+.2)*16000)]; y=y/(abs(y).max()+1e-6)*.7
            wav.append((y*32767).astype(np.int16)); meta.append([r['audio_id'],round(a,2),round(e-a,2),t])
    for s in seg:
        if g and (s['start']-g[-1]['end']>.5 or s['end']-g[0]['start']>9): close(); g=[]
        g.append(s)
    close()
n=os.path.basename(f)[:-8]; np.savez(f'{out}/{n}.npz',wav=np.concatenate(wav),len=np.array([len(w) for w in wav])); json.dump(meta,open(f'{out}/{n}.json','w'),ensure_ascii=False); print(n,len(meta),round(sum(m[2] for m in meta)/3600,2),'h')
