# translate.py way in.json out.jsonl minutes : translates a list with the big model, many lines at once
import sys,json,time,ctypes,os
import llama_cpp as L, numpy as np
way,inp,out,minutes=sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4]); N=int(os.environ.get('N',48)); FILE=os.environ.get('GGUF','gg/Hy-MT3-7B-Q4_K_M.gguf')
EX={'fr-en':[("T'as pensé à sortir les poubelles ?","Did you remember to put the bins out?"),("On n'a plus de pain, tu peux en prendre en rentrant ?","We're out of bread, can you get some on your way home?"),("Elle est à la bourre, comme d'hab.","She's running late, as usual."),("Il s'est planté à son contrôle de maths.","He messed up his maths test."),("Bon ben, on y va ?","Right then, shall we go?"),("Et je lui ai dit que","And I told him that"),("Mince, j'ai oublié mon portable.","Oh no, I've forgotten my phone.")],
'en-fr':[("Did you remember to put the bins out?","T'as pensé à sortir les poubelles ?"),("We're out of bread, can you get some on your way home?","On n'a plus de pain, tu peux en prendre en rentrant ?"),("She's running late, as usual.","Elle est à la bourre, comme d'habitude."),("Kids, have you done your homework?","Les enfants, vous avez fait vos devoirs ?"),("Fancy a cuppa?","Ça te dit, un thé ?"),("And I told him that","Et je lui ai dit que"),("Oh no, I've forgotten my phone.","Mince, j'ai oublié mon portable.")]}[way]
ASK={'fr-en':"Translate each line of a family's everyday conversation from French into natural spoken British English, the way a native would really say it. Keep the exact meaning, leave nothing out, add nothing, and never be ruder than the line. If a line is cut short, leave the translation cut short. Output only the translation.",
'en-fr':"Translate each line of a family's everyday conversation from British English into natural spoken French from France, the way a family really talks: tu to one person, vous to several people or a stranger. Keep the exact meaning, leave nothing out, add nothing, and never be ruder than the line. If a line is cut short, leave the translation cut short. Output only the translation."}[way]

quiet=L.llama_log_callback(lambda *a:None); L.llama_log_set(quiet,None); L.llama_backend_init()
mp=L.llama_model_default_params(); model=L.llama_model_load_from_file(FILE.encode(),mp)
cp=L.llama_context_default_params(); cp.n_ctx=1024+N*110; cp.n_batch=2048; cp.n_ubatch=512; cp.n_seq_max=N+1; cp.n_threads=4; cp.n_threads_batch=4
if hasattr(cp,'kv_unified'): cp.kv_unified=True
ctx=L.llama_init_from_model(model,cp); vocab=L.llama_model_get_vocab(model); nv=L.llama_vocab_n_tokens(vocab); mem=L.llama_get_memory(ctx)
def tok(s,special=True):
    b=s.encode(); a=(L.llama_token*(len(b)+8))(); n=L.llama_tokenize(vocab,b,len(b),a,len(a),False,special); return list(a[:n])
def piece(t):
    b=ctypes.create_string_buffer(64); n=L.llama_token_to_piece(vocab,t,b,64,0,False); return b.raw[:n]
from llama_cpp.llama_chat_format import Jinja2ChatFormatter
tm=ctypes.create_string_buffer(20000)
def meta(k): n=L.llama_model_meta_val_str(model,k.encode(),tm,20000); return tm.value.decode()
bos=piece  # not used
fmt=Jinja2ChatFormatter(template=meta('tokenizer.chat_template'),eos_token='',bos_token='',add_generation_prompt=True)
msgs=[]
for i,(a,b) in enumerate(EX): msgs+=[{'role':'user','content':(ASK+'\n\n' if i==0 else '')+a},{'role':'assistant','content':b}]
msgs=msgs[:2]+msgs[4:6]+msgs[10:12]; mark='@@LINE@@'; whole=fmt(messages=msgs+[{'role':'user','content':mark}]).prompt; head,tail=whole.split(mark); H,Tl=tok(head),tok(tail)
batch=L.llama_batch_init(2048,0,1)
def add(i,t,pos,seq,want): batch.token[i]=t; batch.pos[i]=pos; batch.n_seq_id[i]=1; batch.seq_id[i][0]=seq; batch.logits[i]=want
for i,t in enumerate(H): add(i,t,i,0,False)
batch.n_tokens=len(H); assert L.llama_decode(ctx,batch)==0
todo=json.load(open(inp)); done=sum(1 for _ in open(out)) if os.path.exists(out) else 0; k=done; f=open(out,'a'); t0=time.time(); S=[None]*(N+1); made=0; order={}
while True:
    n=0; want=[]; stop=time.time()-t0>minutes*60
    for s in range(1,N+1):
        if S[s] is None and k<len(todo) and not stop:
            L.llama_memory_seq_cp(mem,0,s,-1,-1); q=tok(todo[k],False)+Tl; S[s]=dict(k=k,pos=len(H),new=q,out=b'',c=0); k+=1
        c=S[s]
        if c is None or n+len(c['new'])>2040: continue
        for j,t in enumerate(c['new']): add(n,t,c['pos'],s,j==len(c['new'])-1); c['pos']+=1; n+=1
        want.append((s,n-1))
    if not n: break
    batch.n_tokens=n; r=L.llama_decode(ctx,batch); assert r==0,r
    for s,i in want:
        c=S[s]; lo=np.ctypeslib.as_array(L.llama_get_logits_ith(ctx,i),shape=(nv,)); t=int(lo.argmax()); c['c']+=1; made+=1
        if L.llama_vocab_is_eog(vocab,t) or c['c']>60:
            f.write(json.dumps([todo[c['k']],c['out'].decode('utf-8','ignore').strip() if c['c']<=60 else ''],ensure_ascii=False)+'\n'); L.llama_memory_seq_rm(mem,s,-1,-1); S[s]=None
        else: c['out']+=piece(t); c['new']=[t]
    if made//500!=(made-len(want))//500: f.flush(); print(k,round(made/(time.time()-t0),1),'tok/s',round((k-done)/(time.time()-t0),2),'lines/s',flush=True)
f.close(); print('end',k,round((k-done)/(time.time()-t0),2),'lines/s',round(made/(time.time()-t0),1))
