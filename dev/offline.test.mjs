// The app opens without internet from the copy sw.js keeps. A file missing from
// its list would only be noticed on a phone with no connection.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const docs = new URL('../docs/', import.meta.url);
const listed = [...readFileSync(new URL('sw.js', docs), 'utf8').match(/const FILES = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

test('every file of the app is kept, and nothing that does not exist', () => {
  const files = readdirSync(docs).filter((f) => /\.(js|webmanifest|png)$/.test(f) && f !== 'sw.js');
  assert.deepEqual(listed.filter((f) => f !== './').sort(), files.sort());
});

test('the library that runs the models is kept, and every file asks for the same one', () => {
  const read = (f) => readFileSync(new URL(f, docs), 'utf8');
  const kept = new RegExp(read('sw.js').match(/hostname === 'cdn\.jsdelivr\.net' && \/(.+)\/\.test/)[1]);
  const urls = ['app.js', 'worker.js', 'ears.js', 'parakeet.js'].map((f) => read(f).match(/https:\/\/cdn\.jsdelivr\.net[^']+/)[0]);
  assert.equal(new Set(urls).size, 1, urls.join(' '));
  assert.match(new URL(urls[0]).pathname, kept);
  assert.match('/npm/onnxruntime-web@1.31.0-dev.2/dist/ort-wasm-simd-threaded.asyncify.mjs', kept);
  assert.doesNotMatch('/npm/onnxruntime-web@1.31.0-dev.2/dist/ort-wasm-simd-threaded.asyncify.wasm', kept);
});
