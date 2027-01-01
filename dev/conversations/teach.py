# train_ear.py start out minutes lr data.json... : data.json = [[clips file, index, target text], ...]
import sys,random,math,os; from ears import *
import torchaudio.functional as TF
from transformers.loss.loss_tdt import tdt_loss
EN=os.environ.get('EAR')=='en'; start,out,minutes,LR=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4]); torch.set_num_threads(4); SEED=int(os.environ.get('SEED',5)); torch.manual_seed(SEED); random.seed(SEED); R=np.random.default_rng(SEED)
D=[x for f in sys.argv[5:] for x in json.load(open(f))]; F={n:Clips(n) for n in {d[0] for d in D}}
import sentencepiece,glob; sp=sentencepiece.SentencePieceProcessor(model_file=glob.glob(('pkn/x/' if EN else 'nv/fr/')+'*tokenizer.model')[0]); assert all(sp.id_to_piece(k)==p for k,p in enumerate((PE if EN else P)[:1024])); enc=sp.encode
def rir():
    n=int(16000*R.uniform(.15,.6)); t=np.arange(n)/16000; h=R.standard_normal(n)*np.exp(-6.9*t/(n/16000)); h[:int(.002*16000)]=0; h=h/np.sqrt((h**2).sum()); d=10**(R.uniform(-6,9)/20); h[0]=d; return h/np.sqrt(1+d*d)
def rough(x,pool):
    u=R.random()
    if u<.35: return x
    if u<.85: h=rir(); m=len(x)+len(h); k=1<<m.bit_length(); x=np.fft.irfft(np.fft.rfft(x,k)*np.fft.rfft(h,k),k)[:len(x)].astype(np.float32)
    if R.random()<.6:
        db=R.uniform(4,22); z=np.zeros(len(x),np.float32)
        if R.random()<.6:
            for _ in range(R.integers(1,5)): c,i=pool(); y=c[i]; y=np.resize(y,len(x)); z+=y
        else: w=np.fft.rfft(R.standard_normal(len(x))); w/=np.maximum(np.arange(len(w)),20)**R.uniform(0,.9); z=np.fft.irfft(w,len(x)).astype(np.float32)
        x=x+z*np.sqrt((x**2).mean()/((z**2).mean()+1e-12)/10**(db/10))
    return (x/(abs(x).max()+1e-6)*.7).astype(np.float32)
names=list(F); pool=lambda:(lambda c:(c,int(R.integers(len(c)))))(F[random.choice(names)])
D=[(c,i,enc(t) if t else []) for c,i,t,*_ in D]; D=[d for d in D if len(d[2])<max(2,F[d[0]].n[d[1]]/1280)]; random.shuffle(D)
B=[]; size=lambda d:F[d[0]].n[d[1]]
for k in range(0,len(D),1200):
    c=sorted(D[k:k+1200],key=size); cur=[]; bs=[]
    for d in c:
        if cur and size(d)*(len(cur)+1)>16000*75: bs.append(cur); cur=[]
        cur.append(d)
    bs.append(cur); random.shuffle(bs); B+=bs
print(len(D),'clips',len(B),'batches',round(sum(map(size,D))/16000/3600,2),'h',flush=True)
m=(load_en if EN else load)(start); m.encoder.gradient_checkpointing=False
ps=[p for p in m.parameters() if p.requires_grad]; opt=torch.optim.AdamW(ps,lr=1,betas=(.9,.98),weight_decay=1e-3,fused=True); t0=time.time(); run=[]; EMA=[p.detach().clone() for p in ps]
def save():
    keep=[p.detach().clone() for p in ps]
    with torch.no_grad():
        for p,a in zip(ps,EMA): p.copy_(a)
    m.save_pretrained(out)
    with torch.no_grad():
        for p,k in zip(ps,keep): p.copy_(k)
from concurrent.futures import ThreadPoolExecutor
def make(b): 
    x=[features(rough(F[c][i],pool)) for c,i,_ in b]
    for y in x:
        for _ in range(2):
            w=int(R.integers(0,14)); a=int(R.integers(0,80-w)); y[a:a+w]=0
        for _ in range(max(1,y.shape[1]//150)): w=int(R.integers(0,18)); a=int(R.integers(0,max(1,y.shape[1]-w))); y[:,a:a+w]=0
    return pad(x)
ex=ThreadPoolExecutor(1); nxt=ex.submit(make,B[0]); s=0
while True:
    b=B[s%len(B)]; x,a=nxt.result(); nxt=ex.submit(make,B[(s+1)%len(B)]); f=(time.time()-t0)/60/minutes
    if f>=1: break
    for g in opt.param_groups: g['lr']=LR*min(1,(s+1)/50)*(.5+.5*math.cos(math.pi*f))+1e-8
    U=max(1,max(len(d[2]) for d in b)); y=torch.full((len(b),U),0); ln=torch.tensor([len(d[2]) for d in b])
    for i,d in enumerate(b): y[i,:len(d[2])]=torch.tensor(d[2],dtype=torch.long)
    with torch.autocast('cpu',torch.bfloat16):
        e=m.get_audio_features(x,a); L=e.attention_mask.sum(-1); E=e.pooler_output
        o=m.decoder(torch.cat([torch.full((len(b),1),BLANK),y],1)); J=m.joint(encoder_hidden_states=E[:,:,None],decoder_hidden_states=o[:,None])
    if EN: l=tdt_loss(J[...,:BLANK+1],J[...,BLANK+1:],y,L,ln,BLANK,[0,1,2,3,4],reduction='none')
    else: l=TF.rnnt_loss(J.float(),y.int(),L.int(),ln.int(),blank=BLANK,reduction='none',fused_log_softmax=True)
    l=l.sum()/ln.sum().clamp(min=1)
    if not torch.isfinite(l): print('skip',s,flush=True); opt.zero_grad(set_to_none=False); s+=1; continue
    l.backward(); torch.nn.utils.clip_grad_norm_(ps,1.); opt.step(); opt.zero_grad(set_to_none=False); run.append(l.item()); s+=1; torch._foreach_lerp_(EMA,[p.detach() for p in ps],max(.005,1/(s+1)))
    if s%20==0: print(s,round(np.mean(run[-20:]),3),round((time.time()-t0)/60,1),'min',flush=True)
    if s%200==0: save()
save(); print('saved',s,flush=True)
