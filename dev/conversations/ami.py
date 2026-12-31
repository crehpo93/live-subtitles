# ami.py split shard out [n] : meetings recorded by one microphone on the table
import sys,os,io,json,re,subprocess,numpy as np,soundfile as sf,pyarrow.parquet as pq,random
from cuten import fix,BAD
split,k,out=sys.argv[1:4]; n=int(sys.argv[4]) if len(sys.argv)>4 else 0; random.seed(2)
if os.path.exists(out+'.json'): sys.exit()
tot={'train':'27','validation':'05','test':'04'}[split]; f=f'/tmp/ami-{split}-{k}.parquet'
subprocess.run(['curl','-sfL','--retry','4','-o',f,f'https://huggingface.co/datasets/edinburghcstr/ami/resolve/main/sdm/{split}-000{k}-of-000{tot}.parquet'],check=True); W=[];M=[]
for b in pq.ParquetFile(f).iter_batches(64):
    for r in b.to_pylist():
        t=re.sub(r'\s+',' ',r['text']).strip().lower(); w=t.split()
        if not t or BAD.search(t) or (len(w)<4 and random.random()<.8): continue
        x,rate=sf.read(io.BytesIO(r['audio']['bytes']),dtype='float32'); assert rate==16000
        if not .6<=len(x)/rate<=12.5: continue
        W.append(fix(x)); M.append([r.get('speaker_id') or r['meeting_id'],round(r['begin_time'],2),round(len(x)/16000,2),t])
os.remove(f)
if n: I=sorted(random.sample(range(len(M)),min(n,len(M)))); W=[W[i] for i in I]; M=[M[i] for i in I]
np.savez(out+'.npz',wav=np.concatenate(W),len=np.array([len(w) for w in W])); json.dump(M,open(out+'.json','w')); print(out,len(M),round(sum(m[2] for m in M)/3600,2),'h')
