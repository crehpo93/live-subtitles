// what the app would send to the translator for a line; the line itself if it would be sent in pieces
import { TRANSLATE } from '../../../docs/translate.js';
import { readFileSync, writeFileSync } from 'node:fs';
const [way, a, b] = process.argv.slice(2); let out = [], n = 0;
for (const l of JSON.parse(readFileSync(a, 'utf8'))) { const got = []; try { await TRANSLATE[way](l, async (s) => { got.push(s); return 'x'; }); } catch { n++; } out.push(got.length === 1 ? got[0] : l); }
writeFileSync(b, JSON.stringify(out)); console.log(way, out.length, 'failed', n);
