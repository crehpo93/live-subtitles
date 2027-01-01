// eval.mjs lang group mode(taught|self) lane lanes
import {readFileSync,openSync,readSync,readdirSync,writeFileSync} from 'node:fs';
import {LISTEN} from '/home/user/live-subtitles/docs/parakeet.js';import * as K from '/home/user/live-subtitles/docs/learned.js';import {ncalls} from './shim2.mjs';import {Tensor} from './shim2.mjs';
const [lang,group,mode,lane='0',lanes='1']=process.argv.slice(2);const D='/home/user/lab/data/';const pre={en:'sdm',fr:'fr-',es:'es.'}[lang];
const run=await LISTEN[lang](()=>{},lang==='en'?'es':'en');const usual=K.usualness((await import(`/home/user/live-subtitles/docs/usual-${lang}.js`)).default),split=K.splitter(run.texts);
let rs=[];for(const f of readdirSync(D)){if(!f.startsWith(pre)||!f.endsWith('.greedy'))continue;const fd=openSync(D+f.replace('.greedy','.enc'),'r');for(const r of JSON.parse(readFileSync(D+f)))if(r.m.startsWith(group)){r.enc=()=>{const b=Buffer.alloc(r.W*r.T*4);readSync(fd,b,0,b.length,r.off);return new Float32Array(b.buffer,b.byteOffset,r.W*r.T)};rs.push(r);}}
rs.sort((a,b)=>a.m.slice(0,7)<b.m.slice(0,7)?-1:a.m.slice(0,7)>b.m.slice(0,7)?1:a.t-b.t);if(mode==='taught')rs=rs.filter((_,i)=>i%lanes==lane);
const fill=/^(uh|um|mm|hmm|mmm|ah|oh|euh|hum|hm|bah|ben)$/;const norm=(s)=>(s.toLowerCase().normalize('NFC').replace(/’/g,"'").replace(lang==='en'?/[^\p{L}\p{N}' ]/gu:/[^\p{L}\p{N} ]/gu,' ').split(/\s+/)).filter(w=>w&&!fill.test(w));
const errs=(a,b)=>{let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(q[j-1]+1,p[j]+1,p[j-1]+(a[i-1]!==b[j-1]));p=q;}return p[b.length];};
const mem=new K.Learned();if(mode==='taught')for(const w of JSON.parse(readFileSync('/home/user/lab/taught.json'))[process.env.WORDS||group]){const [x,as]=w.split('=');mem.add(x,as?{word:as}:null);}
let refs=0,base=0,after=0,good=0,bad=0,same=0,secs=0,extra=0,ms=0;const signs=[],log=[];
for(const r of rs){const e=r.enc();globalThis.CACHED=()=>{if(lang==='es')return{logprobs:{dims:[1,r.T,r.W],data:e}};const d=new Float32Array(e.length);for(let t=0;t<r.T;t++)for(let w=0;w<r.W;w++)d[w*r.T+t]=e[t*r.W+w];const o={dims:[1,r.W,r.T],data:d};return{outputs:o,encoded:o};};
 await run(new Float32Array(1600));const words=K.wordsOf(run.trace.pieces,lang);secs+=r.n/16000;if(!words.length)continue;
 const c0=ncalls.n,t0=performance.now(),s=[];const changes=await K.recheck(words,mem.known(),{language:lang,usual,split,fit:run.trace.fit,signs:s,patience:1e9});ms+=performance.now()-t0;extra+=ncalls.n-c0;
 const ref=norm(r.text),was=K.rewrite(words,[]),b0=errs(ref,norm(was)),now=K.rewrite(words,changes),b1=errs(ref,norm(now));refs+=ref.length;base+=b0;after+=b1;
 for(const x of s)signs.push({...x,id:r.id,d:errs(ref,norm(K.rewrite(words,[{...x}])))-b0});
 for(const x of changes){const d=errs(ref,norm(K.rewrite(words,[x])))-b0;if(d<0)good++;else if(d>0)bad++;else same++;log.push([d,x.points.toFixed(1),words.slice(x.i,x.i+x.n).map(w=>w.text).join(' ')+' -> '+x.word,'|',r.text.slice(0,70)].join(' '));}
 mem.notice(lang,K.namesIn(words,usual));}
writeFileSync(`/home/user/lab/ev-${mode}-${lang}-${group}-${lane}.json`,JSON.stringify({refs,base,after,signs}));
console.log(lang,group,mode,JSON.stringify({refs,base,after,good,bad,same,secs:Math.round(secs),extraPerSec:+(extra/secs).toFixed(1),ms:Math.round(ms)}));
console.log('offers:',mem.offers(lang).slice(0,12).map(w=>w.word+' '+w.times).join(', '));
for(const l of log.slice(0,+process.env.V||0))console.log('  ',l);
