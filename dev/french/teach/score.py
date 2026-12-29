import torch,polars as pl,sys,time
from transformers import MarianMTModel,MarianTokenizer
way,n=sys.argv[1],int(sys.argv[2]); torch.set_num_threads(4)
s,t=way.split('-')
d=pl.read_parquet('cand.parquet').with_row_index('i').head(n)
tok=MarianTokenizer.from_pretrained('m/'+way); m=MarianMTModel.from_pretrained('m/'+way,dtype=torch.float32).eval()
S=tok(d[s].to_list(),truncation=True,max_length=64)['input_ids']; T=tok(text_target=d[t].to_list(),truncation=True,max_length=64)['input_ids']
order=sorted(range(len(S)),key=lambda i:(len(T[i]),len(S[i]))); out=[0.]*len(S); pad=tok.pad_token_id; t0=time.time()
with torch.inference_mode(), torch.autocast('cpu',torch.bfloat16):
  for k in range(0,len(order),128):
    b=order[k:k+128]; ml=max(len(S[i]) for i in b); mt=max(len(T[i]) for i in b)
    x=torch.tensor([S[i]+[pad]*(ml-len(S[i])) for i in b]); y=torch.tensor([T[i]+[pad]*(mt-len(T[i])) for i in b])
    dec=torch.cat([torch.full((len(b),1),pad),y[:,:-1]],1)
    lo=m(input_ids=x,attention_mask=(x!=pad).long(),decoder_input_ids=dec).logits.float()
    l=torch.nn.functional.cross_entropy(lo.transpose(1,2),y,ignore_index=pad,reduction='none').sum(1)/(y!=pad).sum(1)
    for i,v in zip(b,l.tolist()): out[i]=v
print(way,len(S)/(time.time()-t0),'per s'); pl.DataFrame({'i':list(range(n)),way:out}).write_parquet(f'score-{way}.parquet')
