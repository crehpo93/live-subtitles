import polars as pl
c=pl.col
j=pl.read_parquet('j.parquet')
es,fr=c('es').str.to_lowercase(),c('fr').str.to_lowercase()
W=lambda s: r'(?:^|[^\p{L}])(?:'+s+r')(?:$|[^\p{L}])'
latam=W(r"ustedes|carros?|celular(?:es)?|computadoras?|acá|allá|platicar?|boletos?|manejar|maneja|manejando|manejo|estacionar|estacionamiento|mamá de|papas|jugo|enojad[oa]s?|enoj\p{L}+|apúrate|apúrense|lindo|linda|lindos|lindas|chicos? lindo|vos|sos|tenés|podés|querés|sabés|vení|mirá|dale|che|departamento|auto|autos|chequear|cheque|plática|chamaco|pendejo|güey|órale|ahorita|recién|rentar?|renta|alberca|cobija|refrigerador|elevador|saco|tomar una cerveza|parar?se de|extraño|extrañé|extrañaba|extrañas|te extrañ\p{L}+|lucen?|luces|agarr\p{L}+|bebe|padrísimo|chévere|nomás|licuado|durazno|frijoles|heladera|pollera|remera|colectivo|video|demasiado lindo|cachetes|voltea|voltear|regres\p{L}+")
harsh=W(r"hostia|hostias|joder|coño|puta|putas|puto|putos|follar|follando|follado|polla|pollas|cabr[oó]n|cabrones|gilipollas|maric[oó]n|zorra|mierda")
harshf=W(r"putain|merde|connard|connards|salope|enculé|baiser|baisé|bite|pute|putes|con|cons|foutre")
j=j.with_columns(r=c('fr').str.len_chars()/c('es').str.len_chars())
j=j.filter(c('r').is_between(.62,1.75), c('es').str.contains(r'\?')==c('fr').str.contains(r'\?'),
 ~es.str.contains(latam), ~es.str.contains(harsh), ~fr.str.contains(harshf),
 c('es').str.contains(r'[.?!…]$'), c('fr').str.contains(r'[.?!…]$'), ~c('es').str.contains(r'\?') | c('es').str.contains('¿'), ~c('es').str.contains('!') | c('es').str.contains('¡'),
 c('es').str.count_matches(r'\d')==c('fr').str.count_matches(r'\d'), ~c('fr').str.contains(r'[.?!] -|--|\.\.\.'), ~c('es').str.contains(r'[.?!] -|--|\.\.\.'))
tu=fr.str.contains(r"(?:^|[^\p{L}])(?:tu|toi|ton|ta|tes|te|t')(?:$|[^\p{L}])"); vous=fr.str.contains(W('vous|votre|vos'))
vos=es.str.contains(W(r"vosotr[oa]s|os|vuestr[oa]s?|\p{L}+[áéí]is|\p{L}+aos|\p{L}+[aei]d")); ust=es.str.contains(W('usted')); tues=es.str.contains(W(r"tú|te|ti|tu|tus|contigo|eres|has|tienes|estás|puedes|quieres|\p{L}+[aei]ste"))
j=j.with_columns(tu=tu,vous=vous,vos=vos,ust=ust,tues=tues)
j=j.filter(~(c('tu')&(c('vos')|c('ust'))), ~(c('vous')&c('tues')&~c('vos')), ~(c('vos')&~c('vous')&es.str.contains(W("vosotr[oa]s|os|vuestr[oa]s?"))), ~(c('tues')&c('vous')&~c('tu')), ~(c('tues')&~c('tu')&~c('vous')&es.str.contains(W('tú|te|contigo|tu|tus'))&False))
spain=es.str.contains(W(r"vale|móvil|coger|coge|cogido|cogí|cojo|coges|coged|tíos?|tías?|ordenador|coches?|pisos?|guay|genial|majo|curro|currar|crío|críos|chaval\p{L}*|venga|vaya|echar? de menos|aparc\p{L}+|conducir|patatas?|zumo|gafas|enfad\p{L}+|apetece|vosotr[oa]s|vuestr[oa]s?|pillar|pill\p{L}+|mola|cabread[oa]|follón|faena|chulo|chula|ha sido|habéis|coñazo|qué va|apañ\p{L}+|liad[oa]|cole|finde|deberes|marcharse|anda|deja de|mogollón")) | (es.str.contains(W(r"he|has|ha|hemos|han|habéis"))&es.str.contains(W(r"\p{L}+(?:ado|ido|cho|sto|rto)")))
q=c('fr').str.contains(r"\?")
j=j.with_columns(spain=spain, first=fr.str.contains(W(r"je|j'\p{L}*|tu|on|nous|vous|moi|toi|ça|c'est|t'\p{L}*"))|q)
print(j.shape, j['spain'].sum(), (j['spain']&j['first']).sum(), j['vos'].sum())
a=j.filter(c('spain')).unique('fr').unique('es'); b=j.filter(~c('spain')&c('first')).unique('fr').unique('es')
a=a.sample(min(len(a),260000),seed=1); b=b.sample(min(len(b),140000),seed=1)
o=pl.concat([a,b]).select('fr','es','spain','vos'); print(len(a),len(b)); o.write_parquet('cand.parquet')
for r in o.sample(25,seed=3).select('fr','es').rows(): print(r)
