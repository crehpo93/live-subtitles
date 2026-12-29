// what the app would send to the translator for each line (or the line itself if in pieces); with "after", answers made British
import { readFileSync, writeFileSync } from 'node:fs';
import { TRANSLATE } from '../../docs/translate.js';
import { likeBritish } from '../../docs/french-english.js';
const [way, a, b] = process.argv.slice(2); const out = []; let n = 0;
for (const l of JSON.parse(readFileSync(a, 'utf8'))) {
  if (way === 'after') { out.push(likeBritish(l[0], l[1])); continue; }
  const got = []; try { await TRANSLATE[way](l, async (s) => { got.push(s); return 'x'.repeat(s.length); }); } catch { n++; }
  out.push(got.length === 1 ? got[0] : l);
}
writeFileSync(b, JSON.stringify(out)); console.log(way, out.length, 'failed', n);
