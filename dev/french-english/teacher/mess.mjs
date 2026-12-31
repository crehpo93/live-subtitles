// what the listener wrote in real recordings, cut into lines as the app does -> into the queue for the big model
import {readFileSync as R,writeFileSync as W,existsSync} from 'node:fs';
import {tidyFrench,sentences} from '../../../docs/french.js'; import {sentences as es} from '../../../docs/slang.js'; import {tidy} from '../../../docs/segmenter.js'; import {joinShort} from '../../../docs/spanish.js';
for (const [w,f,way] of [['fr','les','fr-en'],['en','ami','en-fr']]) {
  const old=new Set(JSON.parse(R(`src-${w}.json`))), seen=new Set(old), out=[];
  for (const l of R(`hr/${f}.jsonl`,'utf8').split('\n').filter(Boolean)) { const h=JSON.parse(l)[1]; for (const s of w==='fr'?joinShort(sentences(tidyFrench(h))):es(tidy(h))) { const n=s.split(' ').length; if(n>=3&&n<=24&&!seen.has(s)){seen.add(s);out.push(s)} } }
  const src=JSON.parse(R(`src-${w}.json`)), done=existsSync(`teach/${way}.jsonl`)?R(`teach/${way}.jsonl`,'utf8').split('\n').length-1:0, from=done+Number(process.argv[2]||0);
  const rest=src.slice(from), mix=[]; let k=0; for (let i=0;i<rest.length;i++){ if(i%5<2&&k<out.length) mix.push(out[k++]); mix.push(rest[i]); }
  W(`src-${w}.json`,JSON.stringify([...src.slice(0,from),...mix])); W(`mess-${w}.json`,JSON.stringify(out)); console.log(w,out.length,'from',from,out.slice(0,8));
}
