# label.py out.json clips... : gives the transcripts the listener's own commas, stops and capitals, and leaves out "euh"
import sys; from ears import *; import difflib; LG=sys.argv[3] if len(sys.argv)>3 else 'fr'
torch.set_num_threads(2); m=load('lin') if LG=='fr' else load_en(__import__('os').environ.get('BY','par')); out=[]; bad=0
bare=lambda w:re.sub(r"[^\w']",'',w.lower())
def dress(ref,hyp):
    a=[w for w in ref.split()]; b=hyp.split(); A=[bare(w) for w in a]; Bb=[bare(w) for w in b]; r=list(a); first=set()
    for g in difflib.SequenceMatcher(None,A,Bb,autojunk=False).get_matching_blocks():
        for k in range(g.size):
            w=b[g.b+k]; r[g.a+k]=w if w[0].isalpha() and re.fullmatch(r"[\w'-]+[.,?!]?",w) else a[g.a+k]
            if k==g.size-1 and g.a+k+1<len(a) and r[g.a+k][-1] in '.?!': r[g.a+k]=r[g.a+k][:-1]
            if g.b+k and b[g.b+k-1][-1] in '.?!': first.add(g.a+k)
    r2=[]
    for q,w in enumerate(r):
        if q in first and r2 and r2[-1][-1] not in '.?!' and not re.match(r"I\b",w): w=w[0].lower()+w[1:]
        if bare(w) in FILL[LG]:
            if r2 and w[-1] in '?!' and r2[-1][-1].isalnum(): r2[-1]+=w[-1]
            continue
        r2.append(w)
    if not r2: return ''
    k=0 # "le le", "c'est c'est", "on a on a": said once
    KEEP={'so','bye','no','hey','wow','more','many','had','yeah','yes','no','bye','very','really','okay','that','oui','non','très','nous','vous','bla','ouais','si','trop','plus','bien','hop','allez','ah','vite'}
    while k<len(r2):
        for n in (3,2,1):
            if k+2*n<=len(r2) and [bare(w) for w in r2[k:k+n]]==[bare(w) for w in r2[k+n:k+2*n]] and not (n==1 and bare(r2[k]) in KEEP): del r2[k:k+n]; break
        else: k+=1
    t=' '.join(r2); t=re.sub(r'([.?!] )(\w)',lambda q:q[1]+q[2].upper(),t); t=t[0].upper()+t[1:]
    # a capital that only stood after a stop that is gone
    if t[-1] not in '.?!,': t+='?' if hyp.endswith('?') else '.'
    return re.sub(r',$','.',t)
me,parts=map(int,sys.argv[2].split('/')); import collections; W=collections.defaultdict(list)
for c,i,*_ in json.load(open(__import__('os').environ.get('LIST',f'conv/{LG}-train.json'))): W[c].append(i)
for c in list(W)[me::parts]:
    C=Clips(c); ids=W[c]; H=(write if LG=='fr' else write_en)(m,[C[i] for i in ids],32)
    for i,h in zip(ids,H):
        r=C.meta[i][3]
        if LG=='en': r=re.sub(r"\bi('\w+)?\b",lambda q:'I'+(q[1] or ''),r.lower().replace('okay','okay'))
        else: r=re.sub(r"\b([cdjlmnst]|qu|jusqu|lorsqu|puisqu|quelqu|aujourd) (?=[aeéèêiouyhàâîôœ])",r"\1'",r,flags=re.I)
        e=edits(norm(r,LG),norm(h,LG))/max(1,len(norm(r,LG)))
        if e>.8 and 'dipco' not in c and 'ami' not in c and len(norm(r,LG))>2: bad+=1; continue
        out.append([c,i,dress(r,h),h,r])
    print(c,len(out),bad,flush=True)
json.dump(out,open(sys.argv[1],'w'),ensure_ascii=False)
