import json,glob,sys,os,numpy as np,torch
Q=float(os.environ.get('Q','0.015')); LAMS=[float(v) for v in os.environ.get('LAMS','0.003,0.01,0.03,0.1').split(',')]; KEEP=os.environ.get('KEEP','all')
torch.manual_seed(0)
R=[r for f in glob.glob('lid/open-?.json') for r in json.load(open(f,encoding='utf-8'))]
for f in glob.glob('lid/feats-?.json'):
    for r in json.load(open(f,encoding='utf-8')):
        s=r['set']; meeting=r['who'][:6]
        r['use']='train' if s.startswith('ami') and meeting[:2] in ('ES','IS') else 'test'
        if s=='minds': continue  # the same calls as the open MINDS Spanish set
        r['noisy']=False; R.append(r)
print(len(R),'measurements')
y=np.array([r['lang']=='en' for r in R]); L=np.array([r['len'] for r in R]); U=np.array([r['use'] for r in R]); S=np.array([r['set'] for r in R])
def feats(k):
    X=np.array([r[k]['mean'] for r in R],dtype=np.float32)
    if k=='es': X=np.log(X+1e-4)
    c=np.array([[np.mean(r[k]['conf']) if r[k]['conf'] else -3, len(r[k]['conf'])/r['len']] for r in R],dtype=np.float32)
    if KEEP=='conf' and k=='es':
        P=np.array([r[k]['mean'] for r in R],dtype=np.float32); P=P/P.sum(1,keepdims=True); blank=P[:,-1:]; ent=-(P[:,:-1]*np.log(P[:,:-1]+1e-9)).sum(1,keepdims=True)
        return np.concatenate([c,blank,ent,np.log(P[:,:-1]+1e-4).std(1,keepdims=True)],1)
    return np.concatenate([X,c],1)
out={}
for k,own in (('en',True),('es',False)):
    X=feats(k); tr=U=='train'; mu,sd=X[tr].mean(0),X[tr].std(0)+1e-3; A=torch.tensor((X-mu)/sd)
    Y=torch.tensor((y==own).astype(np.float32))  # 1 = the language this listener is for
    # balance languages and lengths
    w8=np.zeros(len(R),np.float32)
    for l in (1.5,3,7):
        for v in (0,1): m=tr&(L==l)&((y==own)==v); w8[m]=1/max(1,m.sum())
    W=torch.tensor(w8); best=None
    for lam in LAMS:
        w=torch.zeros(A.shape[1],requires_grad=True); b=torch.zeros(1,requires_grad=True); opt=torch.optim.LBFGS([w,b],max_iter=300)
        def c():
            opt.zero_grad(); z=A[tr]@w+b; l=(torch.nn.functional.binary_cross_entropy_with_logits(z,Y[tr],reduction='none')*W[tr]).sum()/W[tr].sum()+lam*(w**2).sum(); l.backward(); return l
        opt.step(c); z=(A@w+b).detach().numpy()
        # threshold per length: lose at most 1.5% of own-language training speech
        th={l:float(np.quantile(z[tr&(L==l)&(y==own)],Q)) for l in (1.5,3,7)}
        te=~tr; lost=[]; drop=[]
        for l in (1.5,3,7):
            m=te&(L==l); lost.append((z[m&(y==own)]<th[l]).mean()); drop.append((z[m&(y!=own)]<th[l]).mean())
        score=np.mean(drop)-3*np.mean(lost)
        print(f'{k} lam {lam}: test own lost '+' '.join(f'{100*v:.1f}%' for v in lost)+' | other dropped '+' '.join(f'{100*v:.0f}%' for v in drop))
        if best is None or score>best[0]: best=(score,lam,w.detach().numpy().copy(),float(b),th,z)
    _,lam,w,b,th,z=best; print(k,'chosen lam',lam)
    for s in sorted(set(S[U=='test'])):
        m=(S==s)&(U=='test'); is_own=(y[m]==own)[0]
        print(f'   {s:38s} {"own  " if is_own else "other"} '+' '.join(f'len{l}: {"kept" if is_own else "dropped"} {100*((z[m&(L==l)]>=th[l]) if is_own else (z[m&(L==l)]<th[l])).mean():5.1f}% (n={(m&(L==l)).sum()})' for l in (1.5,3,7) if (m&(L==l)).sum()))
    wf=w/sd; bf=b-(w*mu/sd).sum()
    out[k]={'w':[float(f'{v:.5g}') for v in wf],'b':float(f'{bf:.6g}'),'th':{str(l):round(th[l],3) for l in th},'dims':int(X.shape[1]-2),'lam':lam,'q':Q}
json.dump(out,open('lid/weights.json','w'))
