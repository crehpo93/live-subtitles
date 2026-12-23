// node dev/language-check/words.mjs : counts the words in open Spanish texts and
// writes docs/spanish-words.js. Only texts are read, no recordings.
import { writeFileSync } from 'node:fs';

const SRV = 'https://datasets-server.huggingface.co';
const pages = (n, step) => Array.from({ length: n }, (_, i) => i * step);
const JOBS = [
  ['facebook/multilingual_librispeech', 'spanish', 'dev', 'transcript', pages(24, 100)],
  ['facebook/multilingual_librispeech', 'spanish', '9_hours', 'transcript', pages(20, 100)],
  ['facebook/multilingual_librispeech', 'spanish', 'train', 'transcript', pages(90, 2400)],
  ['PolyAI/minds14', 'es-ES', 'train', 'transcription', [100, 300, 400]],
].flatMap(([set, config, split, field, offsets]) => offsets.map((offset) => ({ set, config, split, field, offset })));
const LEAST = 4; // times a word must appear, and letters it must have
// Everyday words that books and bank calls may lack.
const EVERYDAY = `algo alguien algún alguna ahora allí antes aquí aunque ayer bien bueno buenos buenas cada casa casi claro como cómo contigo conmigo cosa cosas creo cuando cuándo cuánto cual cuál decir desde después días dice dicen dicho digo donde dónde durante ella ellas ellos entonces entre eran eres esos esas esta está estaba estaban están estamos estar estás este esto estos estas estoy fueron fuera gracias gente había habla hablar hace hacer haces hago hasta hecho hemos hola hombre hora luego mañana mejor menos mientras mismo momento mucha muchas mucho muchos mujer nada nadie noche nosotros nuestra nuestro nunca otra otras otro otros para pasa pasado pero poco porque pues puede pueden puedes puedo quien quién quiere quieres quiero sabe saber sabes según sido siempre sobre solo sólo somos también tampoco tanto tengo tenemos tener tenía tiempo tiene tienen tienes toda todas todavía todo todos trabajo tres unos unas usted vale vamos verdad veces vida vosotros`.split(' ');

const times = new Map();
async function read({ set, config, split, field, offset }) {
  const url = `${SRV}/rows?dataset=${encodeURIComponent(set)}&config=${config}&split=${split}&offset=${offset}&length=100`;
  for (let t = 0; t < 4; t++) {
    try {
      const { rows } = await (await fetch(url, { signal: AbortSignal.timeout(30000) })).json();
      if (rows) {
        for (const { row } of rows) for (const w of row[field].toLowerCase().match(/\p{L}+/gu) || []) times.set(w, (times.get(w) || 0) + 1);
        return;
      }
    } catch { /* try again */ }
    await new Promise((r) => setTimeout(r, 2000 * (t + 1)));
  }
  console.log('gave up on', url);
}
await Promise.all(Array.from({ length: 6 }, async () => { while (JOBS.length) await read(JOBS.shift()); }));

const words = new Set(EVERYDAY);
for (const [w, n] of times) if (n >= LEAST && w.length >= 4) words.add(w);
writeFileSync(new URL('../../docs/spanish-words.js', import.meta.url), `// Common Spanish words of four letters or more, to tell real Spanish from the
// made-up words the Spanish listener writes when it hears English. Counted in the
// texts of Multilingual LibriSpeech and MINDS-14 (both CC BY 4.0); see language-check.md.
export default '${[...words].sort().join(' ')}';
`);
console.log(words.size, 'words');
