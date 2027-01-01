import json,glob,random
TUNE={'046','059','077'}; FINAL={'072','080','088','093','100','102'}; o={'train':[],'tune':[],'final':[]}
for f in sorted(glob.glob('conv/frc/*.json')):
    for i,m in enumerate(json.load(open(f))): k=m[0][:3]; o['tune' if k in TUNE else 'final' if k in FINAL else 'train'].append([f[:-5],i,m[3],m[2]])
random.seed(1)
for k in('tune','final'): o[k]=random.sample([x for x in o[k] if x[3]>1],300 if k=='tune' else 600)
for k,v in o.items(): json.dump(v,open(f'conv/fr-{k}.json','w'),ensure_ascii=False); print(k,len(v),round(sum(x[3] for x in v)/3600,2))
