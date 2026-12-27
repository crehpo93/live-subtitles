// French as people say it at home, made plain for the translators, and what they
// answer made to sound spoken. The place to fix a French phrase that goes wrong.
import { tidySpanish } from './spanish.js';

// A heard line made to look like written French: a capital and a closing mark.
export function tidyFrench(text) {
  let t = text.trim().replace(/\s+/g, ' ').replace(/’/g, "'");
  if (!t) return '';
  t = t[0].toUpperCase() + t.slice(1);
  return /[.?!…]$/.test(t) ? t : `${t.replace(/[,;:]$/, '')}.`;
}

// One heard line of French -> Spanish. `translate` turns one sentence into Spanish.
export async function fromFrench(french, translate) {
  return translate(tidyFrench(french));
}

// One heard line of Spanish -> French.
export async function toFrench(spanish, translate) {
  return translate(tidySpanish(spanish));
}
