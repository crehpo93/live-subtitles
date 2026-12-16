// Spanish as it is spoken in Spain, and in Aragón, made plain for the
// Spanish-to-English translator, which learnt from written Spanish.
// No lookbehind in these expressions: Safari before 16.4 cannot read it.

const L = '\\p{L}';
// A whole word: \b does not understand accents.
const word = (source, flags = 'giu') => new RegExp(`(^|[^${L}])(?:${source})(?![${L}])`, flags);

const RULES = [
  // how the listener tends to mishear them
  [word('un cierto que (te mueres|no veas)'), (m, gap, end) => `${gap}un cierzo que ${end}`],
  [word('yall?(a|o)s?'), (m, gap) => gap + m.slice(gap.length).replace(/ll?/i, 'y')],
  [word('kewai|kew[aá]i|que wai|qu[eé] wai|k guy|qu[eé] gg+uay'), (m, gap) => `${gap}qué guay`],
  [word('quemaj(o|a|os|as)'), (m, gap, end) => `${gap}qué maj${end}`],
  [word('aspillad(o|a)'), (m, gap, end) => `${gap}has pillad${end}`],
  [word('esto(?:y)? ya (?:en |hasta |hasta en )?las narices'), (m, gap) => `${gap}estoy hasta las narices`],
  [word('(?:d?es)[bv]ari+[sz]+(a|o|as|an|ar|ó|ando|ado|arse|arte)'), (m, gap, end) => `${gap}esbariz${end}`],
  // Aragonese words
  [word('pozal(es)?'), (m, gap, s) => `${gap}cubo${s ? 's' : ''}`],
  [word('esbariz(a|o|as|an|ar|ó|aste|ando|ado|arse|arte)'), (m, gap, end) => `${gap}resbal${end}`],
  [word('esbaric(é|e|es|en)'), (m, gap, end) => `${gap}resbal${end}`],
  [word('zagal(a|es|as)?'), (m, gap, end = '') => gap + ({ '': 'chico', a: 'chica', es: 'chicos', as: 'chicas' })[end.toLowerCase()]],
  [word('poquic(o|a|os|as)'), (m, gap, end) => `${gap}poquit${end}`],
  [word('(pequeñ|bon|guap|rat|moment|ceport)ic(o|a|os|as)'), (m, gap, stem, end) => `${gap}${stem}it${end}`],
  [word('yay(a|o)s?'), (m, gap) => gap + (/yay(a|as)$/i.test(m) ? (/s$/i.test(m) ? 'abuelas' : 'abuela') : /s$/i.test(m) ? 'abuelos' : 'abuelo')],
  [word('laminer(o|a|os|as)'), (m, gap, end) => `${gap}golos${end}`],
  [word('un cierzo que (?:te mueres|no veas|tumba)'), (m, gap) => `${gap}un viento frío horrible`],
  [word('el cierzo'), (m, gap) => `${gap}el viento frío del norte`],
  [word('cierzo'), (m, gap) => `${gap}viento frío del norte`],
  [/,\s*mañ[oa]s?(?=\s*[.!?,]|\s*$)/giu, ''],
  [/^mañ[oa]s?,\s*/giu, ''],
  // Spain, spoken
  [/,\s*tí[oa]s?(?=\s*[.!?,]|\s*$)/giu, ''],
  [/([.?!])\s*tí[oa]s?\s*[.?!]/giu, '$1'],
  [/^tí[oa]s?,\s*/giu, ''],
  [word('hech[oa]s? polvo'), (m, gap) => `${gap}muy cansado`],
  [word('esto(?:y)? hasta las narices|estoy hasta el gorro|estoy hasta el moño'), (m, gap) => `${gap}estoy harto`],
  [word('un frío que pela|un frío que te mueres'), (m, gap) => `${gap}mucho frío`],
  [word('a tope de'), (m, gap) => `${gap}con mucho`],
  [word('a tope'), (m, gap) => `${gap}al máximo`],
  [word('menudo follón|vaya follón|qué follón'), (m, gap) => `${gap}qué lío`],
  [word('follón'), (m, gap) => `${gap}lío`],
  [word('es un rollo|qué rollo|vaya rollo'), (m, gap) => `${gap}${/^es/i.test(m.trim()) ? 'es muy aburrido' : 'qué aburrido'}`],
  [word('me he quedado flipando|estoy flipando|flipo'), (m, gap) => `${gap}${/estoy/i.test(m) ? 'estoy' : 'me he quedado'} muy sorprendido`],
  [word('mola(n)? mucho'), (m, gap, n) => `${gap}me gusta${n || ''} mucho`],
  [word('cómo mola|qué bien mola'), (m, gap) => `${gap}qué bien`],
  [word('espabilad(o|a|os|as)'), (m, gap, end) => `${gap}list${end}`],
  [word('maj(o|a|os|as)'), (m, gap, end) => `${gap}simpátic${end}`],
  [word('curr(o|as|a|amos|áis|an|ar|ando|é|aste|ó)'), (m, gap, end) => `${gap}trabaj${end}`],
  [word('el curro|mi curro|del curro|al curro'), (m, gap) => gap + m.slice(gap.length).replace(/curro/i, 'trabajo')],
  [word('crí(o|a|os|as)'), (m, gap, end) => `${gap}niñ${end}`],
  [word('hay que ver lo que ha crecido'), (m, gap) => `${gap}cuánto ha crecido`],
  [word('qu[eé] guay|muy guay'), (m, gap) => `${gap}${/^qu/i.test(m.slice(gap.length)) ? 'qué bien' : 'muy bien'}`],
  [word('guay'), (m, gap) => `${gap}genial`],
  [word('vale(?=[,.!?]|\\s*$)'), (m, gap) => `${gap}de acuerdo`],
  // words that only fill a gap, or show surprise
  [/(^|[.?!] +)(?:hombre|mujer),\s*/giu, '$1'],
  [word('vamos, que'), (m, gap) => `${gap}o sea, que`],
  [word('pues nada,(?! ya hablamos)'), (m, gap) => `${gap}bueno,`],
  [/¡anda!\s*si /giu, '¡Vaya! '],
  [word('jo|ostras|ostra|hala'), (m, gap) => `${gap}vaya`],
  [word('qu[eé] rabia'), (m, gap) => `${gap}qué fastidio`],
  [word('qu[eé] cansancio'), (m, gap) => `${gap}estoy agotado`],
  [word('chiquet(a|s|as)?'), (m, gap, end = '') => gap + ({ '': 'chico', a: 'chica', s: 'chicos', as: 'chicas' })[end.toLowerCase()]],
  [word('qu[eé] bien te veo'), (m, gap) => `${gap}tienes muy buen aspecto`],
  [/, que se (quema|sale|enfría|cae|rompe|derrama)/giu, ', porque se $1'],
  [word('al súper|el súper|del súper'), (m, gap) => gap + m.slice(gap.length).replace(/súper/i, 'supermercado')],
  [word('(?:deja|suelta) el (?:móvil|teléfono) y (cen|com)a'), (m, gap, v) => `${gap}deja el móvil y ponte a ${v.toLowerCase()}er`.replace('ceer', 'cenar')],
  [word('liad(?:ísim)?(o|a|os|as)'), (m, gap, end) => `${gap}muy ocupad${end}`],
  [word('no te enrolles'), (m, gap) => `${gap}no hables tanto`],
  [word('qu[eé] pereza me da'), (m, gap) => `${gap}no me apetece nada`],
  [word('la pedrea'), (m, gap) => `${gap}un premio pequeño`],
  [word('(?:echar|jugar) una partida al guiñote'), (m, gap) => `${gap}jugar a las cartas`],
  [word('hace (?:un )?bochorno'), (m, gap) => `${gap}hace un calor sofocante`],
  [word('no me toques las narices'), (m, gap) => `${gap}no me molestes`],
  [word('(?:unas|unas cuantas|un par de) cañas'), (m, gap) => `${gap}unas cervezas`],
  [word('(es|eres|son|sois) un(?:a|os|as)? chul(o|a|os|as)'), (m, gap, v, end) => `${gap}${v} muy arrogante${end.length > 1 ? 's' : ''}`],
  [word('(¿)?quedamos (para|a las|en)'), (m, gap, mark = '', rest) => `${gap}${mark}nos vemos ${rest}`],
  [word('me ha tocado la lotería'), (m, gap) => `${gap}he ganado la lotería`],
  [word('qu[eé] chul(o|a|os|as)'), (m, gap, end) => `${gap}qué bonit${end}`],
  [word('estoy que no me tengo en pie'), (m, gap) => `${gap}estoy agotado`],
  [word('(?:bueno, )?pues nada, ya hablamos'), (m, gap) => `${gap}bueno, ya hablaremos`],
  [word('me ha dado un tirón en'), (m, gap) => `${gap}me he hecho daño en`],
  [word('se (?:ha ido|fue|va) la luz'), (m, gap) => `${gap}hay un apagón`],
  [word('cen(amos|o|as|a|an|áis) fuera'), (m, gap, end) => `${gap}cen${end} en un restaurante`],
];

export function plainSpanish(text) {
  let t = text.trim();
  for (const [find, put] of RULES) t = t.replace(find, put);
  t = t.replace(/\s+([.,!?])/g, '$1').replace(/^[\s,]+/, '').replace(/\s+/g, ' ').trim();
  // a sentence that began with a word that was swapped keeps its capital
  t = t.replace(/(^|[.?!…] +)([¿¡"«]*)(\p{Ll})/gu, (m, gap, marks, first) => gap + marks + first.toUpperCase());
  return t || text.trim();
}

// Spanish questions and exclamations open with ¿ and ¡.
export function frases(text) {
  const found = [];
  let from = 0;
  for (const gap of text.matchAll(/[.?!…] +(?=[¿¡"«\p{Lu}0-9])/gu)) {
    const end = gap.index + 1;
    if (/(?:^|\s)(?:Sr|Sra|Dr|Dra|Ud|Uds|etc)\.$/.test(text.slice(from, end))) continue;
    found.push(text.slice(from, end));
    from = gap.index + gap[0].length;
  }
  found.push(text.slice(from));
  return found.map((s) => s.trim()).filter(Boolean);
}

const AFTER = [
  [/\bno shit\b/gi, (m) => (m[0] === 'N' ? "You don't say" : "you don't say")],
  [/\b(going|go|went|come|coming|came) to (?:the )?town\b/gi, '$1 to the village'],
  [/^pick up the table\b/i, 'Clear the table'],
  [/\bthe yaya\b/gi, 'Grandma'],
];

export function likeEnglish(english) {
  let t = english.trim();
  for (const [find, put] of AFTER) t = t.replace(find, put);
  // a translator stuck on one word: "Morning, morning, morning, morning."
  return t.replace(/\b(\w+)(?:[,\s]+\1\b){3,}/gi, '$1');
}

// The listener ends sentences too soon: "Un poco de pan. Por favor." A piece of
// one or two words goes back with the one before, so it is not translated alone.
export function joinShort(pieces) {
  const out = [];
  for (const piece of pieces) {
    const short = piece.replace(/[.?!…]+$/, '').trim().split(/\s+/).length <= 2 && !/^[¿¡]/.test(piece);
    const before = out[out.length - 1];
    if (short && before && /\.$/.test(before)) out[out.length - 1] = before.replace(/\.$/, ', ') + piece[0].toLowerCase() + piece.slice(1);
    else out.push(piece);
  }
  return out;
}

// The listener often leaves out the question marks. These beginnings ask.
const ASKING = new RegExp('^(?:(?:y |pero )?(?:d[oó]nde|quién(?:es)?|quien(?:es)? (?:quiere|es|era|viene|ha|sabe|tiene|va|está|fue|me|te|le|os|nos)|cuánd[oa]|cuánt[oa]s?|qu[eé] tal|c[oó]mo (?:est[aá]s|est[aá]is|est[aá]|va|te va|os va|dices|se dice|se llama|te llamas)|has (?:visto|pillado|comido|o[ií]do)|hab[eé]is (?:visto|comido)|(?:t[uú] )?sabes (?:si|d[oó]nde|qu[eé]|lo que)|me (?:pasas|echas|oyes|dejas|ayudas)|te (?:vienes|apetece|importa)|os apetece|en serio|y t[uú] qu[eé]))(?![\\p{L}])', 'iu');
const ACCENT = { donde: 'dónde', quien: 'quién', quienes: 'quiénes', cuando: 'cuándo', cuanto: 'cuánto', cuanta: 'cuánta', cuantos: 'cuántos', cuantas: 'cuántas', como: 'cómo', que: 'qué', tu: 'tú' };
const CALLING = /^((?:cariño|cielo|oye|mira|mamá|papá|abuela|abuelo|yaya|yayo|hijo|hija|tío|tía|nene|nena|chicos|chicas),\s+)(.+)$/iu;
function asking(sentence) {
  const called = CALLING.exec(sentence);
  if (called) return called[1] + asking(called[2].charAt(0).toLowerCase() + called[2].slice(1));
  if (/^[¿¡]/.test(sentence) || !/\.$/.test(sentence) || !ASKING.test(sentence)) return sentence;
  const words = sentence.slice(0, -1).split(' ');
  const opening = ASKING.exec(sentence)[0].split(' ').length;
  for (let i = 0; i < opening; i++) {
    const plain = words[i].toLowerCase();
    if (ACCENT[plain] && !(plain === 'que' && i > 0 && !/^(?:y|tal)$/i.test(words[i + 1] ?? '') && words[i - 1]?.toLowerCase() !== 'y' && i !== opening - 1)) {
      words[i] = words[i][0] === words[i][0].toUpperCase() ? ACCENT[plain][0].toUpperCase() + ACCENT[plain].slice(1) : ACCENT[plain];
    }
  }
  return '¿' + words.join(' ') + '?';
}

// A heard line made to look like written Spanish: a capital, and the marks at both ends.
export function tidySpanish(text) {
  let t = text.trim().replace(/\s+/g, ' ');
  if (!t) return '';
  t = t.replace(/(^|[.?!…] +)([¿¡"«]*)(\p{Ll})/gu, (m, gap, marks, first) => gap + marks + first.toUpperCase());
  if (!/[.?!…]$/.test(t)) t = t.replace(/[,;:]$/, '') + (/¿[^.?!…]*$/.test(t) ? '?' : /¡[^.?!…]*$/.test(t) ? '!' : '.');
  return frases(t).map(asking).join(' ');
}
