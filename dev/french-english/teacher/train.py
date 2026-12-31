# train.py way minutes start-folder out-folder : reads train2-<way>.json
import torch,sys,time,random,json,math,os
from transformers import MarianMTModel,MarianTokenizer
way=sys.argv[1]; START,OUT=sys.argv[3:5]; minutes=float(sys.argv[2]); torch.set_num_threads(4); torch.manual_seed(7); random.seed(7)
D=json.load(open(f'train2-{way}.json')) # [src,tgt]
tok=MarianTokenizer.from_pretrained('m/'+way); m=MarianMTModel.from_pretrained(START,dtype=torch.float32); pad=tok.pad_token_id
S=tok([a for a,_ in D],truncation=True,max_length=56)['input_ids']; T=tok(text_target=[b for _,b in D],truncation=True,max_length=56)['input_ids']
idx=list(range(len(D))); random.shuffle(idx); B=[]
for k in range(0,len(idx),7200):
    c=sorted(idx[k:k+7200],key=lambda i:(len(T[i]),len(S[i]))); bs=[c[j:j+112] for j in range(0,len(c),112)]; random.shuffle(bs); B+=bs
print('batches',len(B),flush=True)
ps=[p for p in m.parameters() if p.requires_grad]; opt=torch.optim.AdamW(ps,lr=1,betas=(.9,.98),weight_decay=0.0,fused=True)
LR=5e-5; t0=time.time(); run=0; m.train(); n=0; limit=minutes*60
for s,b in enumerate(B):
    done=(time.time()-t0)/limit
    if done>=1: break
    f=max(done,s/len(B)); lr=LR*min(1,(s+1)/60)*(1-f)+1e-7
    for g in opt.param_groups: g['lr']=lr
    ml=max(len(S[i]) for i in b); mt=max(len(T[i]) for i in b)
    x=torch.tensor([S[i]+[pad]*(ml-len(S[i])) for i in b]); y=torch.tensor([T[i]+[pad]*(mt-len(T[i])) for i in b])
    dec=torch.cat([torch.full((len(b),1),pad),y[:,:-1]],1)
    with torch.autocast('cpu',torch.bfloat16):
        h=m.model(input_ids=x,attention_mask=(x!=pad).long(),decoder_input_ids=dec).last_hidden_state
        k=y!=pad; lo=m.lm_head(h[k])
    lo=lo.float()+m.final_logits_bias.float()
    lo=lo[:,:pad] # never the padding
    l=torch.nn.functional.cross_entropy(lo,y[k],label_smoothing=.1)
    l.backward(); torch.nn.utils.clip_grad_norm_(ps,1.); opt.step(); opt.zero_grad(set_to_none=False); run+=l.item(); n+=len(b)
    if s%100==99: m.save_pretrained(OUT)
    if s%25==24: print(s+1,round(int(open("/proc/self/statm").read().split()[1])*4096/1e9,1),"GB",round(run/25,3),round(n/(time.time()-t0)),'/s',flush=True); run=0
os.makedirs(OUT,exist_ok=True); m.save_pretrained(OUT); print('saved',flush=True)
