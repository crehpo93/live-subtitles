import polars as pl,json,subprocess,random
random.seed(5)
d=pl.read_parquet('cand.parquet').with_row_index('i').join(pl.read_parquet('score-fr-es.parquet').with_columns(pl.col('i').cast(pl.UInt32)),on='i')
print(d['fr-es'].describe())
for lo,hi in ((2,2.3),(2.6,3),(3.2,3.6)):
    print(lo,hi); [print('  ',r) for r in d.filter(pl.col('fr-es').is_between(lo,hi)).sample(6,seed=2).select('fr','es').rows()]
k=d.filter((pl.col('fr-es')<1.8)&~((pl.col('fr-es')<.25)&~pl.col('vos'))); print(len(k),k['spain'].sum(),k['vos'].sum())
test=[tuple(x.strip() for x in l.split('|')) for f in ('fr-test','fr-dev','es-test','es-dev') for l in open(f'lines/{f}.txt')]
seen={y.lower() for t in test for y in t}
held=k.filter(pl.col('fr').str.len_chars()>18).sample(300,seed=9); k=k.join(held.select('i'),on='i',how='anti')
rows=[(a,b) for a,b in k.select('fr','es').rows() if a.lower() not in seen and b.lower() not in seen]
ph=[tuple(l.strip().split('|')) for l in open('phrases.txt')]
both=[p for p in ph if p[0].lower() in seen or p[1].lower() in seen]; print('phrases that are also test lines, left out:',both)
ph=[p for p in ph if p not in both]
json.dump(held.select('fr','es').rows(),open('held.json','w'),ensure_ascii=False)
for way,s in (('fr-es',0),('es-fr',1)):
    P=[(p[s],p[1-s]) for p in ph]; R=[(r[s],r[1-s]) for r in rows]
    src=[a for a,_ in R+P]; json.dump(src,open('a.json','w'),ensure_ascii=False)
    subprocess.run(['node','prep.mjs',way,'a.json','b.json'],check=True); q=json.load(open('b.json'))
    n=len(R); out=[[q[i] if random.random()<.75 else a,b] for i,(a,b) in enumerate(R)]
    for i,(a,b) in enumerate(P): out+=[[q[n+i],b]]*9+[[a,b]]*4
    random.shuffle(out); json.dump(out,open(f'train-{way}.json','w'),ensure_ascii=False); print(way,len(out),out[:5])
