import io,json,re,glob,os,numpy as np,soundfile as sf,pyarrow.parquet as pq
from concurrent.futures import ProcessPoolExecutor
os.makedirs('conv/enc',exist_ok=True)
def save(n,W,M):
    if W: np.savez(f'conv/enc/{n}.npz',wav=np.concatenate(W),len=np.array([len(w) for w in W])); json.dump(M,open(f'conv/enc/{n}.json','w'),ensure_ascii=False)
    print(n,len(M),round(sum(m[2] for m in M)/3600,2),'h',flush=True)
fix=lambda y:(y/(abs(y).max()+1e-6)*.7*32767).astype(np.int16)
sec=lambda t:sum(float(x)*k for x,k in zip(t.split(':'),(3600,60,1)))
BAD=re.compile(r'[<>\[\]()*@#{}/\d]')
def dip(s):
    J=json.load(open(f'conv/en/dipco/{s}.json')); A={}
    for kind in('near','far'):
        W=[];M=[]
        for j in J:
            t=j['words'].replace('[noise]','').replace('[laugh]','').replace('[unintelligible]','<').strip(); t=re.sub(r'\s+',' ',t); k='close-talk' if kind=='near' else 'U01'
            if not t or BAD.search(t) or k not in j['start_time']: continue
            a,e=sec(j['start_time'][k]),sec(j['end_time'][k])
            if not .6<=e-a<=12.5: continue
            f=f"conv/en/dipco/{s}_{j['speaker_id'] if kind=='near' else 'U01.CH1'}.wav"
            if not os.path.exists(f): continue
            if f not in A: x,r=sf.read(f,dtype='float32'); assert r==16000; A[f]=x
            W.append(fix(A[f][max(0,int((a-.15)*16000)):int((e+.2)*16000)])); M.append([s+j['speaker_id'],round(a,2),round(e-a,2),t])
        save(f'dipco-{s}-{kind}',W,M)
def eda(f):
    if os.path.exists('conv/enc/edacc-'+os.path.basename(f)[:16]+'.json'): return
    import torch,torchaudio.functional as F
    W=[];M=[]
    for b in pq.ParquetFile(f).iter_batches(32,columns=['speaker','text','audio','accent']):
        for r in b.to_pylist():
            t=r['text']; t=re.sub(r'\s+',' ',re.sub(r'<(?:laugh|breath|lipsmack|click|cough)>','',t,flags=re.I)).strip()
            if not t or BAD.search(t): continue
            x,rate=sf.read(io.BytesIO(r['audio']['bytes']),dtype='float32',always_2d=True); x=x.mean(1)
            if not .6<=len(x)/rate<=12.8: continue
            if rate!=16000: x=F.resample(torch.from_numpy(x),rate,16000).numpy()
            W.append(fix(x)); M.append([r['speaker'],0,round(len(x)/16000,2),t,r['accent']])
    save('edacc-'+os.path.basename(f)[:16],W,M)
if __name__=='__main__':
    with ProcessPoolExecutor(1) as p: list(p.map(eda,sorted(glob.glob('conv/en/edacc/*.parquet'))))
