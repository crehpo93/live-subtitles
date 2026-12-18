// The files fetched for "the other way" must be the very files the models load,
// or switching would still download. Checks ways.js against worker.js and parakeet.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { WAYS } from '../docs/ways.js';

const read = (file) => readFileSync(new URL(`../docs/${file}`, import.meta.url), 'utf8');
const quoted = (text, name) => text.match(new RegExp(`const ${name} = '([^']+)'`))[1];
const worker = read('worker.js');
const parakeet = read('parakeet.js');

test('each translator folder is the one the translator loads', () => {
  assert.ok(WAYS.en.translator.every((f) => f.startsWith(`${quoted(worker, 'MODEL')}/`)));
  assert.ok(WAYS.es.translator.every((f) => f.startsWith(`${quoted(worker, 'BACK')}/`)));
});

test('each listener is the one the listener loads', () => {
  const english = quoted(parakeet, 'MODEL');
  for (const url of WAYS.en.listener) {
    assert.ok(url.startsWith(`https://huggingface.co/${english}/resolve/main/`), url);
    assert.ok(parakeet.includes(`part('${url.split('/').pop().replace(/\.onnx$/, '')}')`), url);
  }
  assert.deepEqual(WAYS.es.listener, [`${quoted(parakeet, 'SPANISH')}/model.onnx`]);
});

test('files kept with the app are there, and the sizes are about right', () => {
  for (const from of ['en', 'es']) {
    let bytes = 0;
    for (const file of WAYS[from].translator) bytes += statSync(new URL(`../docs/${file}`, import.meta.url)).size;
    assert.ok(Math.abs(bytes - WAYS[from].size.translator) < 1e6, `${from} translator: ${bytes}`);
  }
  const spanish = statSync(new URL(`../docs/${WAYS.es.listener[0]}`, import.meta.url)).size;
  assert.ok(Math.abs(spanish - WAYS.es.size.listener) < 1e6);
});
