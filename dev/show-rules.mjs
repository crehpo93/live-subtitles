import {plainEnglish} from '../docs/slang.js';
import * as p from './phrases.mjs';
for (const k of ['first','fresh','literal']) { console.log('== '+k); for (const t of p[k]) { const r=plainEnglish(t); if (k==='literal' ? r!==t : true) console.log(t+'  ->  '+(r===t?'(same)':r)); } }
