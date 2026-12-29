import polars as pl, re
def side(lang, n):
    d = pl.concat([pl.scan_parquet(f'd/en-{lang}_train-0000{i}-of-0000{n}.parquet') for i in range(n)])
    c = pl.col
    d = d.filter(c('english').str.count_matches(' ').is_between(3, 24) & c('non_english').str.count_matches(' ').is_between(2, 28)
      & ~c('english').str.contains(r'^[-–"\[(♪#]|[♪#{}\\<>|@]|\bwww|\. \. |[A-Z]{4,}')
      & ~c('non_english').str.contains(r'^[-–"\[(♪#]|[♪#{}\\<>|@]|\bwww|\p{Lu}{4,}|^\p{Ll}'))
    d = d.with_columns(k=c('english').str.to_lowercase().str.replace_all(r"[^\p{L}\p{N}'?]+", ' ').str.strip_chars().hash()).select('k', 'english', c('non_english').alias(lang))
    d = d.unique(['k', lang])
    return d.filter(pl.len().over('k') <= 3).collect(engine='streaming')
es = side('es', 3); print(es.shape, flush=True)
fr = side('fr', 2); print(fr.shape, flush=True)
j = es.join(fr.drop('english'), on='k'); print(j.shape)
j.write_parquet('j.parquet'); print(j.sample(12, seed=1).select('fr','es').rows())
