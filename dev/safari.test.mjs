// Older iPhones (Safari before 16.4) cannot read some newer JavaScript. One such
// line in a file stops the whole file loading, so the app would not start there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const files = readdirSync(new URL('../docs/', import.meta.url)).filter((f) => f.endsWith('.js'));

test('no lookbehind in regular expressions', () => {
  for (const f of files) {
    const text = readFileSync(new URL(`../docs/${f}`, import.meta.url), 'utf8');
    assert.ok(!/\(\?<[!=]/.test(text), `${f} uses lookbehind`);
  }
});
