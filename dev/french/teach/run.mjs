// node run.mjs way file [modelroot folder] : prints source => translation, through the app's own code
import { pipeline, env } from '@huggingface/transformers';
import { readFileSync, writeFileSync } from 'node:fs';
const [way, file, root = new URL('../../../docs/', import.meta.url).pathname, folder, raw] = process.argv.slice(2);
const { TRANSLATE } = await import(process.env.CODE || '../../../docs/translate.js');
env.localModelPath = root; env.allowRemoteModels = false;
const dir = folder || { 'fr-es': 'translator-fr-es-2', 'es-fr': 'translator-es-fr-2' }[way];
const t = await pipeline('translation', dir, { dtype: 'q8' });
const one = async (s) => (await t(s, { max_new_tokens: 160, no_repeat_ngram_size: 6 }))[0].translation_text;
const out = [];
for (const l of readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
  const [src, ref] = l.split('|').map((x) => x.trim());
  const hyp = raw ? await one(src) : await TRANSLATE[way](src, one);
  out.push({ src, ref, hyp });
}
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(out));
else for (const { src, ref, hyp } of out) console.log(`${src}\n   ${hyp}${ref ? `\n   [${ref}]` : ''}`);
