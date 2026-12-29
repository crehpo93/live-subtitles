// The files fetched for "the other way" must be the very files the models load,
// or switching would still download. Checks ways.js against parakeet.js and docs/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { TRANSLATORS, LISTENERS, sizeOf, sizeToGet } from '../docs/ways.js';
import { EVERY_WAY, asWay, languages, wayBack, savedFlag } from '../docs/pairs.js';
import { TRANSLATE } from '../docs/translate.js';

const read = (file) => readFileSync(new URL(`../docs/${file}`, import.meta.url), 'utf8');
const quoted = (text, name) => text.match(new RegExp(`const ${name} = '([^']+)'`))[1];
const parakeet = read('parakeet.js');
const size = (file) => statSync(new URL(`../docs/${file}`, import.meta.url)).size;

test('every way has its words, its models and a button', () => {
  for (const way of EVERY_WAY) {
    const { from, to } = languages(way);
    assert.ok(TRANSLATORS[way] && TRANSLATE[way] && LISTENERS[from] && LISTENERS[to], way);
    assert.ok(EVERY_WAY.includes(wayBack(way)), way);
    assert.equal(read('index.html').split(`data-way="${way}"`).length - 1, 3, way);
  }
});

test('phones that have the app keep their choice and their downloads', () => {
  assert.equal(asWay('es-en'), 'es-en');
  assert.equal(asWay(''), 'en-es');
  assert.equal(asWay('xx-yy'), 'en-es');
  assert.equal(savedFlag('en-es', true), 'app-saved');
  assert.equal(savedFlag('es-en', true), 'app-saved-es');
  assert.equal(savedFlag('en-es', false), 'translator-saved');
  assert.equal(savedFlag('es-en', false), 'translator-saved-es');
  assert.equal(new Set(EVERY_WAY.map((w) => savedFlag(w, true))).size, EVERY_WAY.length);
});

test('each listener is the one the listener loads', () => {
  const english = quoted(parakeet, 'MODEL');
  for (const url of LISTENERS.en.files) {
    assert.ok(url.startsWith(`https://huggingface.co/${english}/resolve/main/`), url);
    assert.ok(parakeet.includes(`part('${url.split('/').pop().replace(/\.onnx$/, '')}')`), url);
  }
  assert.deepEqual(LISTENERS.es.files, [`${quoted(parakeet, 'SPANISH')}/model.onnx`]);
  const french = [...parakeet.matchAll(/nextToTheApp\(FRENCH, '(\w+)'/g)].map((m) => `${quoted(parakeet, 'FRENCH')}/${m[1]}.onnx`);
  assert.deepEqual(LISTENERS.fr.files, french);
  assert.equal(french.length, 2);
});

test('files kept with the app are there, and the sizes are about right', () => {
  for (const [name, { files, size: said }] of Object.entries({ ...TRANSLATORS, ...LISTENERS })) {
    if (files.some((f) => f.startsWith('http'))) continue;
    const bytes = files.reduce((sum, f) => sum + size(f), 0);
    assert.ok(Math.abs(bytes - said) < 1e6, `${name}: ${bytes}`);
  }
});

test('the Spanish listener is not counted again for the second pair', () => {
  const all = sizeToGet(['fr-es', 'es-fr'], [], true);
  assert.equal(all, sizeOf('fr-es', true) + sizeOf('es-fr', true));
  assert.equal(all - sizeToGet(['fr-es', 'es-fr'], ['es-en'], true), LISTENERS.es.size);
  assert.equal(sizeToGet(['fr-es', 'es-fr'], ['en-es', 'es-en'], false), sizeOf('fr-es', false) + sizeOf('es-fr', false));
});
