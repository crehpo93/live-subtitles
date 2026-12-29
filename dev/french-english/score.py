# asks the original translator how likely each pair is: python score.py fr-en 200000
import torch,polars as pl,sys,time
from transformers import MarianMTModel,MarianTokenizer
way,n=sys.argv[1],int(sys.argv[2]); torch.set_num_threads(4); s,t=way.split('-')
d=pl.read_parquet('cand.parquet').with_row_index('i').head(n)
tok=MarianTokenizer.from_pretrained('m/'+way); m=MarianMTModel.from_pretrained('m/'+way,dtype=torch.bfloat16).eval()
S=tok(d[s].to_list(),truncation=True,max_length=64)['input_ids']; T=tok(text_target=d[t].to_list(),truncation=True,max_length=64)['input_ids']
order=sorted(range(len(S)),key=lambda i:(len(T[i]),len(S[i]))); out=[0.]*len(S); pad=tok.pad_token_id; t0=time.time()
with torch.inference_mode():
  for k in range(0,len(order),64):
    b=order[k:k+64]; ml=max(len(S[i]) for i in b); mt=max(len(T[i]) for i in b)
    x=torch.tensor([S[i]+[pad]*(ml-len(S[i])) for i in b]); y=torch.tensor([T[i]+[pad]*(mt-len(T[i])) for i in b])
    dec=torch.cat([torch.full((len(b),1),pad),y[:,:-1]],1)
    h=m.model(input_ids=x,attention_mask=(x!=pad).long(),decoder_input_ids=dec).last_hidden_state; w=y!=pad
    lo=m.lm_head(h[w]).float()+m.final_logits_bias.float(); L=torch.zeros(y.shape); L[w]=torch.nn.functional.cross_entropy(lo,y[w],reduction='none')
    for i,v in zip(b,(L.sum(1)/w.sum(1)).tolist()): out[i]=v
    if k//64%200==0: print(k,round((k+64)/(time.time()-t0)),'/s',flush=True)
pl.DataFrame({'i':list(range(n)),way:out}).write_parquet(f'score-{way}.parquet'); print('done')
