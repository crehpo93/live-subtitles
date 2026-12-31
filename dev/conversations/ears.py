import json,re,sys,time,unicodedata,numpy as np,torch
from pathlib import Path
REPO=Path(__file__).resolve().parents[2]; sys.path.insert(0,str(REPO/'dev/language-check/french'))
from features import features
from transformers import ParakeetForRNNT
def pieces(ear='fr'):
    s=open(REPO/'docs'/('parakeet-words.js' if ear=='en' else f'parakeet-{ear}-words.js')).read(); return json.loads(s[s.index('['):s.rindex(']')+1])
FILL={'fr':{'euh','hum','mh','hm','mmh','mhm','heu','hem','eh'},'en':{'uh','um','mm','hmm','mmm','mhm','erm','er','ah','oh','eh','huh','hm','mmhmm','ummm','hmmm','uhh','uhhh','umm'}}
def norm(t,l='fr'):
    t=t.lower().replace('’',"'").replace('œ','oe'); t=re.sub(r"[^\w' ]",' ',t)
    if l=='fr': t=re.sub(r"\b(aujourd|quelqu|presqu|lorsqu|puisqu|jusqu|qu|[cdjlmnst])['\s]+(?=\w)",r"\1 ",t.replace("'"," "))
    w=[w for w in t.split() if w not in FILL[l] and w!="'"]; k=0 # what is said twice in a row counts once, on both sides
    while k<len(w):
        for n in (3,2,1):
            if w[k:k+n]==w[k+n:k+2*n] and k+2*n<=len(w): del w[k:k+n]; break
        else: k+=1
    return w
def edits(a,b):
    d=np.arange(len(b)+1)
    for i,x in enumerate(a,1):
        p=d.copy(); d[0]=i
        for j,y in enumerate(b,1): d[j]=min(p[j]+1,d[j-1]+1,p[j-1]+(x!=y))
    return int(d[-1])
def wer(ref,hyp,l='fr'):
    e=n=0
    for r,h in zip(ref,hyp): r=norm(r,l); e+=edits(r,norm(h,l)); n+=len(r)
    return 100*e/n
def pad(bands):
    m=max(b.shape[1] for b in bands); x=np.zeros((len(bands),m,80),np.float32); a=np.zeros((len(bands),m),np.int64)
    for i,b in enumerate(bands): x[i,:b.shape[1]]=b.T; a[i,:b.shape[1]]=1
    return torch.from_numpy(x),torch.from_numpy(a)
class Clips:
    def __init__(s,name):
        z=np.load(name+'.npz'); s.w=z['wav']; s.n=z['len']; s.e=np.cumsum(s.n); s.meta=json.load(open(name+'.json'))
    def __len__(s): return len(s.n)
    def __getitem__(s,i): return s.w[s.e[i]-s.n[i]:s.e[i]].astype(np.float32)/32768
P=pieces(); BLANK=len(P)-1
text=lambda ids: re.sub(r'\s+',' ',re.sub(r'\s+([.,?!])',r'\1',''.join(P[k] for k in ids).replace('▁',' ').replace('<unk>',''))).strip()
@torch.inference_mode()
def write(m,sounds,batch=24):
    order=sorted(range(len(sounds)),key=lambda i:len(sounds[i])); out=[None]*len(sounds)
    for k in range(0,len(order),batch):
        ids=order[k:k+batch]; x,a=pad([features(sounds[i]) for i in ids]); enc=m.get_audio_features(x,a); E=enc.pooler_output; L=enc.attention_mask.sum(-1)
        n=len(ids); last=torch.full((n,1),BLANK); lstm=m.decoder.lstm; h=c=torch.zeros(1,n,640); got=[[] for _ in ids]
        def step(last,h,c): y,(h,c)=lstm(m.decoder.embedding(last),(h,c)); return m.decoder.decoder_projector(y),h,c
        d,h1,c1=step(last,h,c)
        for t in range(E.shape[1]):
            live=t<L
            for _ in range(10):
                s=m.joint(encoder_hidden_states=E[:,t:t+1],decoder_hidden_states=d).squeeze(1); b=s.argmax(-1); go=live&(b!=BLANK)
                if not go.any(): break
                for i in go.nonzero()[:,0].tolist(): got[i].append(int(b[i]))
                last=torch.where(go[:,None],b[:,None],last); h=torch.where(go[None,:,None],h1,h); c=torch.where(go[None,:,None],c1,c)
                d2,h2,c2=step(last,h,c); d=torch.where(go[:,None,None],d2,d); h1=torch.where(go[None,:,None],h2,h1); c1=torch.where(go[None,:,None],c2,c1); live=go
        for i,g in zip(ids,got): out[i]=text(g)
    return out
def load(p='lin'): return ParakeetForRNNT.from_pretrained(p,attn_implementation='sdpa').eval()

from transformers import ParakeetForTDT
PE=pieces('en')
@torch.inference_mode()
def write_en(m,sounds,batch=24):
    order=sorted(range(len(sounds)),key=lambda i:len(sounds[i])); out=[None]*len(sounds); K=BLANK+1
    for k in range(0,len(order),batch):
        ids=order[k:k+batch]; x,a=pad([features(sounds[i]) for i in ids]); enc=m.get_audio_features(x,a); E=enc.pooler_output; L=enc.attention_mask.sum(-1); n=len(ids); at=torch.zeros(n,dtype=torch.long); here=torch.zeros(n,dtype=torch.long); got=[[] for _ in ids]; r=torch.arange(n)
        step=lambda last,h,c:(lambda y,hc:(m.decoder.decoder_projector(y),*hc))(*m.decoder.lstm(m.decoder.embedding(last),(h,c)))
        last=torch.full((n,1),BLANK); z=torch.zeros(1,n,640); d,h1,c1=step(last,z,z)
        while (at<L).any():
            live=at<L; s=m.joint(encoder_hidden_states=E[r,at.clamp(max=E.shape[1]-1)][:,None],decoder_hidden_states=d).squeeze(1); b=s[:,:K].argmax(-1); ah=s[:,K:].argmax(-1); go=live&(b!=BLANK)
            for i in go.nonzero()[:,0].tolist(): got[i].append(int(b[i]))
            if go.any():
                last=torch.where(go[:,None],b[:,None],last); d2,h2,c2=step(last,h1,c1); d=torch.where(go[:,None,None],d2,d); h1=torch.where(go[None,:,None],h2,h1); c1=torch.where(go[None,:,None],c2,c1); here+=go
            ah=torch.where((ah==0)&((b==BLANK)|(here>=10)),1,ah); here=torch.where(ah>0,0,here); at+=torch.where(live,ah,0)
        for i,g in zip(ids,got): out[i]=re.sub(r'\s+',' ',''.join(PE[k] for k in g).replace('▁',' ').replace('<unk>','')).strip()
    return out
def load_en(p='par'): return ParakeetForTDT.from_pretrained(p,attn_implementation='sdpa').eval()
