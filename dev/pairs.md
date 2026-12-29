# Adding a pair of languages

A way of translating is written `from-to`: `en-es`, `es-en`, `fr-es`, `es-fr`,
`fr-en`, `en-fr`. `docs/pairs.js`
lists them. Everything else looks a way, or the language listened to, up in a table:

| What | Where | Key |
| --- | --- | --- |
| Translator folder, files and size | `TRANSLATORS` in `docs/ways.js` | way |
| Listener files and size | `LISTENERS` in `docs/ways.js` | language listened to |
| Function that loads the listener | `LISTEN` in `docs/parakeet.js`, called with `(progress, other)` | language listened to |
| Fixing the words before and after translating | `TRANSLATE` in `docs/translate.js`, called with `(text, translate)` | way |
| Telling the two languages apart | `docs/language-check.js`, used in `docs/parakeet.js` | way: `fr-es` is the French listener leaving out Spanish |
| Instructions for Gemini and Claude | `docs/cloud.js`, given `from` and `to` | language |

The workers are loaded with `{ type: 'load', from, to }`.
A listener without a language check leaves nothing out.

GitHub Pages allows a site of about 1 GB. With three pairs `docs/` is 876 MB, and a pair adds
about 220 MB of translators, so a fourth needs its models kept somewhere else.
