// The ways the app can translate, each written "from-to". Every pair has Spanish
// on one side. The way chosen is kept on the phone as `direction`, and everything
// that depends on the languages asks for it by this name.
export const EVERY_WAY = ['en-es', 'es-en', 'fr-es', 'es-fr'];
const FIRST = 'en-es';

// A way that this version knows; anything else becomes the first one.
export const asWay = (way) => (EVERY_WAY.includes(way) ? way : FIRST);

export function languages(way) {
  const [from, to] = way.split('-');
  return { from, to };
}

export const wayBack = (way) => way.split('-').reverse().join('-');

// What a phone sets when it has downloaded a way. English and Spanish keep the
// names they had before there were pairs, so nobody has to download again.
export function savedFlag(way, ownEars) {
  const end = { 'en-es': '', 'es-en': '-es' }[way] ?? `-${way}`;
  return (ownEars ? 'app-saved' : 'translator-saved') + end;
}
