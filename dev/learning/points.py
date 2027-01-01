import json,sys,numpy as np,glob
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
kind=sys.argv[1];mode='taught' if kind=='added' else 'self'
D={}
for f in sorted(glob.glob(f'/home/user/lab/ev-{mode}-*.json')):
    d=json.load(open(f));k='-'.join(f.split('-')[2:4]);D[k]=d
K=['gain','apart','n1','sure','usually'] if kind=='added' else ['gain','apart','n1','own','rival','sure']
F=lambda c:[{'n1':c['n']-1,'length':c['length']/2,'gain':max(c['gain'],-16)}.get(k,c.get(k)) for k in K]
def ev(cs,p,th):
    by={}
    for c,v in zip(cs,p):
        if v>th:by.setdefault(c['id'],[]).append((v,c))
    g=b=o=d=0;L=[]
    for l in by.values():
        l.sort(key=lambda x:-x[0]);u=set()
        for v,c in l:
            s=set(range(c['i'],c['i']+c['n']))
            if s&u:continue
            u|=s;d+=c['d'];g+=c['d']<0;b+=c['d']>0;o+=c['d']==0;L.append((v,c))
    return g,b,o,d,L
T=(-1.5,-1,-.75,-.5,-.25,0,.25,.5,1);tot={t:np.zeros(4,int) for t in T}
def fit(names):
    X=[F(c) for t in names for c in D[t]['signs'] if True];y=[c['d']<0 for t in names for c in D[t]['signs'] if True]
    sc=StandardScaler().fit(X);m=LogisticRegression().fit(sc.transform(X),y);w=m.coef_[0]/sc.scale_;return w,m.intercept_[0]-(w*sc.mean_).sum()
for s in D:
    te=[c for c in D[s]['signs'] if True]
    if not te:continue
    w,b=fit([t for t in D if t!=s]);p=np.array([F(c) for c in te])@w+b
    r={t:ev(te,p,t)[:4] for t in T};print(s,D[s]['refs'],D[s]['base'],{t:tuple(int(x) for x in v) for t,v in r.items() if t in(-1,-.5,0,.5)})
    for t in T:tot[t]+=r[t]
print({t:v.tolist() for t,v in tot.items()});w,b=fit(list(D));print(dict(zip(K,w.round(3).tolist())),round(float(b),3))
