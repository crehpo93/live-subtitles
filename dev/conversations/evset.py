# evset.py list.json out : fixed test clips, close and as if across a table in a room (echo, murmur or hum)
import sys; from ears import *
L=json.load(open(sys.argv[1])); F={c:Clips(c) for c in {x[0] for x in L}}; R=np.random.default_rng(99); out={'near':[],'far':[]}
for c,i,*_ in L:
    x=F[c][i]; out['near'].append(x)
    n=int(16000*R.uniform(.25,.6)); t=np.arange(n)/16000; h=R.standard_normal(n)*np.exp(-6.9*t*16000/n); h[:32]=0; h/=np.sqrt((h**2).sum()); h[0]=10**(R.uniform(-4,4)/20)
    y=np.convolve(x,h)[:len(x)]; z=np.zeros(len(x))
    if R.random()<.5:
        for _ in range(3): d,j,*_=L[int(R.integers(len(L)))]; z+=np.resize(F[d][j],len(x))
    else: w=np.fft.rfft(R.standard_normal(len(x))); w/=np.maximum(np.arange(len(w)),30)**.6; z=np.fft.irfft(w,len(x))
    y=y+z*np.sqrt((y**2).mean()/((z**2).mean()+1e-12)/10**(R.uniform(6,16)/10)); out['far'].append((y/(abs(y).max()+1e-6)*.7).astype(np.float32))
for k,v in out.items(): np.savez(f'{sys.argv[2]}-{k}.npz',wav=np.concatenate([(np.clip(x,-1,1)*32767).astype(np.int16) for x in v]),len=np.array([len(x) for x in v])); json.dump([[x[0],x[1],0,x[2]] for x in L],open(f'{sys.argv[2]}-{k}.json','w'),ensure_ascii=False)
