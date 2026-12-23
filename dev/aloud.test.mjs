// Which of the phone's voices reads a subtitle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestVoice } from '../docs/aloud.js';

const voice = (lang, more) => ({ lang, ...more });

test('Spain and Britain come first, then the same language, then none', () => {
  assert.equal(bestVoice([voice('es-MX', { default: true }), voice('es-ES')], 'es').lang, 'es-ES');
  assert.equal(bestVoice([voice('en-US'), voice('en_GB')], 'en').lang, 'en_GB');
  assert.equal(bestVoice([voice('es-MX')], 'es').lang, 'es-MX');
  assert.equal(bestVoice([voice('fr-FR')], 'es'), null);
});
