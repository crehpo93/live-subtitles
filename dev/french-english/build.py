# pairs + phrases -> train-fr-en.json, train-en-fr.json
import polars as pl,json,subprocess,random,re
random.seed(5); c=pl.col
d=pl.read_parquet('cand.parquet').with_row_index('i').join(pl.read_parquet('score-fr-en.parquet').with_columns(c('i').cast(pl.UInt32)),on='i').rename({'fr-en':'s'})
print(d['s'].describe())
for lo,hi in ((1.6,1.8),(2,2.2),(2.5,2.8)): print(lo,hi); [print('  ',r) for r in d.filter(c('s').is_between(lo,hi)).sample(6,seed=2).select('fr','en').rows()]
k=d.filter(c('s').is_between(.15,1.9)); print('kept',len(k),k['ef'].sum())
seen={x.strip().lower() for f in ('fr-dev','en-dev','fr-final','en-final') for l in open(f'lines/{f}.txt') for x in l.split('|')}
ph=[tuple(l.rstrip('\n').split('|')) for l in open('lines/phrases.txt')]; ph=[p for p in ph if p[0].lower() not in seen and p[1].lower() not in seen]; print('phrases',len(ph))
clean=lambda t: re.sub(r'\s+([?!.,;:])',r'\1',t).replace('oeur','œur').replace('oeuf','œuf').replace('oeil','œil')
rows=[(clean(a),b,ef) for a,b,ef in k.select('fr','en','ef').rows() if a.lower() not in seen and b.lower() not in seen]
def through(way,x):
    json.dump(x,open(f'a-{way}.json','w'),ensure_ascii=False); subprocess.run(['node','prep.mjs',way,f'a-{way}.json',f'b-{way}.json'],check=True); return json.load(open(f'b-{way}.json'))
for way,R,P in (('fr-en',[(a,b) for a,b,_ in rows],ph),('en-fr',[(b,a) for a,b,ef in rows if ef],[(b,a) for a,b in ph if b not in('Good.','OK, great.','Yes, it is!')])):
    q=through(way,[a for a,_ in R+P]); n=len(R)
    if way=='fr-en': new=through('after',[[b,a] for a,b in R]); R=[(a,x) for (a,_),x in zip(R,new)]
    out=[[q[i] if random.random()<.75 else a,b] for i,(a,b) in enumerate(R)]
    for i,(a,b) in enumerate(P): out+=[[q[n+i],b]]*9+[[a,b]]*4
    random.shuffle(out); json.dump(out,open(f'train-{way}.json','w'),ensure_ascii=False); print(way,len(out),*out[:12],sep='\n')
