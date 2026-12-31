# teach/*.jsonl (big model) + phrases + film lines -> train2-<way>.json
from pathlib import Path
import json,re,random,subprocess,glob,collections
random.seed(7)
PREP=str(Path(__file__).resolve().parents[1]/'prep.mjs')
key=lambda s:re.sub(r'\W+',' ',s.lower()).strip()
seen={key(x) for f in glob.glob('lines/*.txt') if 'phrases' not in f for l in open(f) for x in l.split('|')}
def full(fr):
    for a,b in ((r"\b([Tt])'(as|es|avais|étais|auras|aurais)\b",lambda m:('Tu ' if m[1]=='T' else 'tu ')+m[2]),(r"(^|[.?!] )Y (a|avait|aura)\b",r"\1Il y \2"),(r"(?<![Ii]l )(?<!qu'il )(?<!n')\by (a|avait|aura) (?!(?:aller|un moment))",r"il y \1 ")): fr=re.sub(a,b,fr)
    return fr
clean=lambda s: re.sub(r'\s+',' ',re.sub(r'\s*[;–—]\s*',', ',s.replace('’',"'").replace('…','').replace('...',''))).strip(' ,"«»')
RUDEF=r"\b(?:putain|merde|con|cons|connard|foutre|fous|foutu|chier|bordel|cul|enculé|salope)\b"; RUDEE=r"\b(?:fuck\w*|shit\w*|damn|hell|arse|ass|bitch\w*|bastard\w*|bloody|crap|bollocks|piss\w*)\b"
def ok(fr,en):
    r=(len(fr)+4)/(len(en)+4)
    return en and fr and .55<r<2.1 and re.findall(r'\d+',fr)==re.findall(r'\d+',en) and not re.search(r'[\u0400-\u9fff\n:*]',fr+en) and ('?' in fr)==('?' in en) and bool(re.search(RUDEF,fr,re.I))==bool(re.search(RUDEE,en,re.I)) and key(fr)!=key(en) and key(fr) not in seen and key(en) not in seen
load=lambda w:[json.loads(l) for l in open(f'teach/{w}.jsonl')]
mess={w:set(json.load(open(f'mess-{w}.json'))) for w in('fr','en')}
FE=[(clean(a),clean(b),a in mess['fr']) for a,b in load('fr-en')]; EF=[(clean(a),clean(b),a in mess['en']) for a,b in load('en-fr')]
n0=len(FE),len(EF); FE=[x for x in FE if ok(x[0],x[1])]; EF=[x for x in EF if ok(x[1],x[0])]; print('kept',n0,len(FE),len(EF))
json.dump(dict(fe=FE,ef=EF),open('teach/kept.json','w'),ensure_ascii=False)
def through(way,x):
    json.dump(x,open(f'/tmp/a-{way}.json','w'),ensure_ascii=False); subprocess.run(['node',PREP,way,f'/tmp/a-{way}.json',f'/tmp/b-{way}.json'],check=True); return json.load(open(f'/tmp/b-{way}.json'))
ph=[tuple(l.rstrip('\n').split('|')) for f in('phrases','phrases2') for l in open(f'lines/{f}.txt')]; ph=[p for p in ph if key(p[0]) not in seen and key(p[1]) not in seen]; print('phrases',len(ph))
import sys
FILM=int(sys.argv[1]) if len(sys.argv)>1 else 25000; REP=int(sys.argv[2]) if len(sys.argv)>2 else 3
british=lambda pairs: through('after',[[e,f] for f,e in pairs])
for way in('fr-en','en-fr'):
    if way=='fr-en':
        a=[(f,e) for f,e,_ in FE]; back=[(f,e) for e,f,m in EF if not m]; big=a; back=list(zip([f for f,_ in back],british(back)))
    else:
        a=[(e,full(f)) for e,f,_ in EF]; back=[(e,full(f)) for f,e,m in FE if not m and not re.search(r'\b(?:vous|votre|vos)\b',f,re.I)]; big=a
    P=ph if way=='fr-en' else [(e,full(f)) for f,e in ph]
    old=json.load(open(f'train-{way}.json')); random.shuffle(old); old=old[:FILM]
    q=through(way,[s for s,_ in big+back+P]); out=list(old); i=0
    for k,(group,rep) in enumerate(((big,REP),(back,REP-1),(P,10))):
        for s,t in group:
            out+=[[q[i],t]]*(rep-rep//3)+[[s,t]]*(rep//3); i+=1
    random.shuffle(out); json.dump(out,open(f'train2-{way}.json','w'),ensure_ascii=False); print(way,len(out),'big',len(big),'back',len(back)); print(*random.sample(out,12),sep='\n')
