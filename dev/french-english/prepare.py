# picks everyday French-English pairs out of OpenSubtitles
import polars as pl
c=pl.col; W=lambda s: r'(?:^|[^\p{L}])(?:'+s+r')(?:$|[^\p{L}])'
d=pl.scan_parquet('d/*.parquet').rename({'english':'en','non_english':'fr'})
en,fr=c('en').str.to_lowercase(),c('fr').str.to_lowercase()
harshf=W(r"putain|merde|connard|connards|connasse|salope|enculé|baiser|baisé|bite|pute|putes|con|cons|foutre|foutu|foutue|cul|chier|bordel|salaud|nique\p{L}*|garce|pétasse")
harsh=W(r"fuck\p{L}*|shit\p{L}*|bitch\p{L}*|asshole\p{L}*|cunt|dick|cock|pussy|bastard\p{L}*|damn\p{L}*|whore\p{L}*|crap|motherf\p{L}*|slut|ass|bullshit|goddamn\p{L}*|hell")
film=W(r"captain|sergeant|lieutenant|colonel|commander|majesty|lord|sire|general|soldier|kill|killed|murder|murderer|gun|guns|weapon|corpse|sheriff|detective|agent|fbi|cia|honor|warrior|sword|vampire|troops|enemy|bomb|god|jesus|prison|suspect")
d=d.filter(c('en').str.count_matches(' ').is_between(2,22), c('fr').str.count_matches(' ').is_between(1,24),
 ~c('en').str.contains(r'^[-–"\[(♪#]|[♪#{}\\<>|@"“”*_~=\[\]()]|\bwww|\. \. |[A-Z]{4,}|--|[.?!] -|\.\.\.|\u2026'),
 ~c('fr').str.contains(r'^[-–"\[(♪#]|[♪#{}\\<>|@"“”*_~=\[\]()¨]|\bwww|\p{Lu}{4,}|^\p{Ll}|--|[.?!] -|\.\.\.|\u2026|- \p{Ll}'),
 c('en').str.contains(r'^[A-Z]'), c('en').str.contains(r'[.?!]$'), c('fr').str.contains(r'[.?!]$'),
 c('en').str.contains(r'\?')==c('fr').str.contains(r'\?'), c('en').str.count_matches(r'\d')==c('fr').str.count_matches(r'\d'),
 ~en.str.contains(harsh), ~fr.str.contains(harshf), ~en.str.contains(film),
 ~fr.str.contains(r"[aàeéiou]\?|\bl['’] |quebec"))
d=d.with_columns(r=c('fr').str.len_chars()/c('en').str.len_chars()).filter(c('r').is_between(.6,1.9)).drop('r')
tu=fr.str.contains(r"(?:^|[^\p{L}])(?:(?:tu|toi|ton|ta|tes|te)(?:$|[^\p{L}])|t')"); vous=fr.str.contains(W(r"vous|votre|vos|(?:regardez|venez|allez|attendez|écoutez|laissez|prenez|faites|dites|soyez|arrêtez|donnez|restez|mettez|entrez|excusez|tenez|ayez)\p{L}*"))
you=en.str.contains(W(r"you|your|yours|yourself|you'\p{L}+"))
many=en.str.contains(W(r"guys|kids|children|boys|girls|everyone|everybody|you two|you all|all of you|both of you|yourselves|you three|ladies|gentlemen|folks|lads"))
polite=en.str.contains(W(r"sir|madam|ma'am|mr|mrs|miss|ms|doctor|dr|professor"))
names=c('en').str.contains(r"[a-z,'’] [A-HJ-Z][a-z]+")
fam=fr.str.contains(W(r"papa|maman|chéri|chérie|école|dîner|manger|dormir|maison|vacances|week-end|voiture|courses|cuisine|bébé|mamie|papi|froid|faim|train|anniversaire|médecin|cadeau|clés|téléphone|travail|boulot|films?|bus|heure|demain|hier|soir|matin|lit|gâteau|café|chien|chat|frère|sœur|soeur|cousine?|école|devoirs|prof|lave|range|dépêche|argent|euros?|magasin|froid|chaud|pluie|pleut|temps|marché|repas"))
talk=fr.str.contains(r"(?:^|[^\p{L}])(?:j'|t'|c'est|ça|on |tu |je |qu'est-ce|est-ce)")
d=d.with_columns(tu=tu,vous=vous,you=you,many=many,polite=polite,names=names,fam=fam,talk=talk)
d=d.filter(~(c('tu')&c('vous')), c('fam')|c('talk')).unique(['en','fr']).collect(engine='streaming')
print(d.shape, d.select(pl.col(pl.Boolean).sum()))
d=d.unique('en',keep='any',maintain_order=False).unique('fr',keep='any') 
print('one each',len(d))
# spoken to family: tu for one person, vous only for several or strangers
ok=~c('vous')|c('many')|c('polite')
d=d.with_columns(ef=ok, any_you=c('tu')|c('vous'))
a=d.filter(c('ef')&c('tu')&~c('polite')&~c('many')); b=d.filter(c('ef')&c('vous')); e=d.filter(c('ef')&~c('tu')&~c('vous')&~c('you')&c('fam')); f=d.filter(c('ef')&~c('tu')&~c('vous')&~c('you')&~c('fam')); g=d.filter(~c('ef'))
print({k:len(v) for k,v in dict(tu=a,many=b,fam=e,rest=f,stranger=g).items()})
S=lambda x,n:x.sample(min(n,len(x)),seed=1)
o=pl.concat([S(a.filter(c('fam')),80000),S(a.filter(~c('fam')),70000),S(b,30000),S(e,80000),S(f,40000),S(g,50000)]).select('en','fr','ef','fam','tu','vous').unique(['en','fr']).sample(fraction=1,shuffle=True,seed=3)
o.write_parquet('cand.parquet'); print(len(o)); print(*o.sample(30,seed=5).select('en','fr').rows(),sep='\n')
