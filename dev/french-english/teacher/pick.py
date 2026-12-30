# everyday lines for the big model to translate -> src-fr.json, src-en.json
import polars as pl,json,random,re,math,collections
c=pl.col; random.seed(4)
d=pl.read_parquet('cand.parquet')
test=set()
import glob
for f in glob.glob('lines/*.txt'):
    if 'phrases' in f: continue
    for l in open(f): test|={re.sub(r'\W+',' ',x.lower()).strip() for x in l.split('|')}
PH=[l.rstrip('\n').split('|') for l in open('lines/phrases.txt')]
NAMES={'fr':"Camille Théo Léa Hugo Manon Lucas Chloé Emma Louis Inès Jules Sarah Nathan Julie Antoine Sophie Nicolas Céline Mathieu Pauline Thomas Élodie Maxime Aurélie Clément Isabelle Olivier Nathalie Philippe Sandrine".split(),'en':"Oliver Emily Jack Charlotte Harry Sophie Tom Lucy James Hannah Ben Olivia George Chloe Sam Megan Daniel Katie Adam Rachel Emma Luke Alice Pablo Elena Carmen Javier Lucía Camille Théo".split()}
COMMON=r"\b(?:Paul|John|Jack|Mary|Mike|Peter|Tom|Sam|Bob|Joe|Charlie|David|Michael|George|Frank|Anna|Sarah|Alice|Marie|Pierre|Jean|Nick|Ben|Danny|Kate|Lucy|Henry)\b"
ODD={'fr':r"\b(?:Ià|Iui|ma'm|monseigneur|sire|messire|maître|honneur|épée|mourir|mort|morts|tuer|tué|tue|flic|flics|arme|armes|guerre|ennemi|patrie|dieu|seigneur|diable|ainsi|nul|car|hélas|dollars?|colonel|police|prisonnier|sang|empereur|roi|reine|âme|cadavre)\b",'en':r"\b(?:ma'm|thee|thou|sire|sword|die|dead|death|kill\w*|cops?|gun|war|enemy|lord|devil|shall not|upon|dollars?|bucks|colonel|police|prisoner|blood|king|queen|soul|honou?r|body|y o|gonna|wanna|gotta|ain't|folks|supper|sheriff|sis|pa|ma)\b"}
for w,o in(('fr',0),('en',1)):
    t=c(w); x=d.filter(t.str.count_matches(' ').is_between(2,13), ~t.str.contains(r'\d{3,}|\d\d%|\. [a-z]|Ià|Iu'), c('fam')|c('tu')|c('ef'), c('ef')).sample(fraction=1,shuffle=True,seed=8)[w].to_list()
    W=lambda s: re.findall(r"[\w]+'?|[?!]",s.lower())
    A=collections.Counter(q for p in PH for q in W(p[o])); B=collections.Counter(q for s in x[:60000] for q in W(s)); na,nb=sum(A.values()),sum(B.values()); V=len(B)
    def like(s): q=W(s); return sum(math.log((A[k]+.3)/(na+.3*V))-math.log((B[k]+.3)/(nb+.3*V)) for k in q)/len(q)
    def rare(s): return min((B[k] for k in W(s)),default=0)
    out=[];seen=set()
    for s in x:
        key=re.sub(r'\W+',' ',s.lower()).strip()
        if key in test or key in seen or re.search(ODD[w],s,re.I) or rare(s)<4: continue
        nm=re.findall(COMMON,s); rest=re.sub(COMMON,'',s)
        if re.search(r"[a-zéè,'’] [A-Z][a-zéè]{2,}",rest) and not nm: continue
        seen.add(key); s=re.sub(COMMON,lambda m:random.choice(NAMES[w]),s).replace('oeur','œur'); s=re.sub(r'\s+([?!.,;:])',r'\1',s); out.append((like(s)+random.gauss(0,.35)+(.8 if nm else 0),s))
    out.sort(reverse=True); print(w,len(x),len(out)); out=[s for _,s in out[:16000]]; random.shuffle(out)
    for i in range(len(out)):
        if random.random()<.07 and len(out[i].split())>5: q=out[i].split(); out[i]=' '.join(q[:random.randint(3,len(q)-1)]).rstrip(',.;?!')
    json.dump(out,open(f'src-{w}.json','w'),ensure_ascii=False); print(*out[:22],sep='\n')
