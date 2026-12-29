// French as people say it at home, made plain for the translators, and what they
// answer made to sound spoken. The place to fix a French phrase that goes wrong.
// The translators are opus-mt-fr-es and opus-mt-es-fr: they learnt from written
// French, keep only one of two short sentences, and write Latin American Spanish.
// No lookbehind in these expressions: Safari before 16.4 cannot read it.
import { tidySpanish, plainSpanish, frases, joinShort } from './spanish.js';
import { likeSpain, VERBS, FORMS } from './spain.js';

const L = '\\p{L}';
// A whole word: \b does not understand accents.
const word = (source) => new RegExp(`(^|[^${L}])(?:${source})(?![${L}])`, 'giu');
const capital = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const like = (model, w) => (/^\p{Lu}/u.test(model) ? capital(w) : w);
// Swaps whole words for others, keeping a capital. $1, $2… are the groups.
export const swap = (rules) => rules.map(([from, to]) => [word(from), to]);
export function change(text, rules) {
  let t = text;
  for (const [find, to] of rules) {
    t = t.replace(find, (all, gap, ...rest) => {
      const said = all.slice(gap.length);
      return gap + like(said, to.replace(/\$(\d)/g, (_, n) => rest[n - 1] ?? ''));
    });
  }
  return t;
}

// ---------- What the listener wrote ----------

const SMALL = "le|la|les|un|une|des|du|de|je|tu|il|elle|on|ils|elles|c'est|ça|et|ou|mais|donc|par|pour|dans|avec|que|qui|si|en|à|au|aux|ce|cette|mon|ma|mes|ton|ta|tes|son|sa|ses|pas|parce|quand|il y a|j'ai|qu'il|qu'on|d'un|d'une";
const HESITATION = /(^|[\s,.])(?:euh+|heu+|hum+|hmm+)(?![\p{L}])[,.…?]*/giu;
const ASKS = /^(?:(?:et|mais|alors|bon|dis|du coup),? )?(?:est-ce qu|qu'est-ce|qui est-ce|où (?:est|sont|es|vas|va|tu|vous|on|as|j')|pourquoi (?!pas\.)|comment (?:tu|vous|ça|on|va|vas|est|s')|combien (?:de|ça|tu|vous|il|on|coûte)|quand est-ce|quelle? (?:heure|âge|est|jour)|à quelle heure|c'est (?:quoi|qui|où|quand|combien)(?![\p{L}]))|(?:^|[^\p{L}])(?:t'es où|tu es où|tu vas où|(?:fais|fait|faites|veux|voulez|manges?|dis|dit) quoi(?: (?:ce soir|demain|ce week-end|aujourd'hui|là))?|à quelle heure|hein|pas vrai|n'est-ce pas)\.$/iu;

// A heard line made to look like written French: no "euh", a capital and a closing mark.
export function tidyFrench(text) {
  let t = text.trim().replace(/[\s\u00a0\u202f]+/g, ' ').replace(/’/g, "'");
  t = t.replace(HESITATION, (m, gap) => (gap === '.' ? '.' : ' ')).replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').replace(/^[\s,.]+/, '').trim();
  // Said twice while thinking: "les les films". "Nous nous" and "vous vous" are right.
  t = t.replace(new RegExp(`(^|[^${L}'])(${SMALL})(?: \\2)+(?![${L}'])`, 'giu'), '$1$2');
  // A capital in the middle, left by an "euh" the listener took for an ending.
  t = t.replace(new RegExp(`([${L},]) (${SMALL})(?![${L}'])`, 'giu'), (m, before, w) => (/^\p{Lu}/u.test(w) ? `${before} ${w.charAt(0).toLowerCase()}${w.slice(1)}` : m));
  if (!t) return '';
  t = t.replace(/(^|[.?!…] +)(\p{Ll})/gu, (m, gap, first) => gap + first.toUpperCase());
  if (!/[.?!…]$/.test(t)) t = `${t.replace(/[,;:]$/, '')}.`;
  return sentences(t).map((s) => (ASKS.test(s) ? s.replace(/\.$/, ' ?') : s)).join(' ');
}

export const sentences = (text) => frases(text).reduce((all, s) => {
  if (/(?:^|\s)(?:M|Mme|Mlle|St|Ste)\.$/.test(all[all.length - 1] || '')) all[all.length - 1] += ` ${s}`;
  else all.push(s);
  return all;
}, []);

// "neuf cents euros" was read as nine cents, and "novecientos" came out as another
// number: from one hundred to 999 thousand, both ways, the translators get figures.
const count = (list, step = 1, from = 0) => list.split(' ').map((w, i) => [w, from + i * step]);
const FR_NUMBERS = new Map([...count('zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize'), ...count('vingt trente quarante cinquante soixante', 10, 20), ['une', 1], ['cent', 100], ['cents', 100], ['mille', 1000]]);
const ES_NUMBERS = new Map([...count('cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'), ...count('treinta cuarenta cincuenta sesenta setenta ochenta noventa', 10, 30), ['un', 1], ['una', 1], ['cien', 100], ['ciento', 100], ...['os', 'as'].flatMap((end) => count('doscient trescient cuatrocient quinient seiscient setecient ochocient novecient', 100, 200).map(([w, n]) => [w + end, n])), ['mil', 1000]]);
function figures(text, numbers, joins, big) {
  const one = [...numbers.keys()].sort((a, b) => b.length - a.length).join('|');
  const find = new RegExp(`(^|[^${L}\\d-])((?:${one})(?:(?: ${joins} |[ -])(?:${one}))*)(?![${L}-])`, 'giu');
  return text.replace(find, (all, gap, said) => {
    if (!big.test(said)) return all;
    let total = 0; let part = 0;
    for (const w of said.toLowerCase().split(/[ -]/)) {
      const n = numbers.get(w);
      if (n === undefined) continue; // "et", "y"
      if (n === 1000) { total += (part || 1) * 1000; part = 0; }
      else if (n === 100 && numbers === FR_NUMBERS) part = (part || 1) * 100;
      else if (n === 20 && part % 100 === 4) part += 76; // quatre-vingts
      else part += n;
    }
    return `${gap}${total + part}`;
  });
}
export const frenchFigures = (t) => figures(t.replace(/quatre-vingts/gi, 'quatre-vingt'), FR_NUMBERS, 'et', /\p{L}+[ -]cents?(?![\p{L}])|(?:^|[ -])cent[ -]\p{L}|mille[ -]/iu);
export const spanishFigures = (t) => figures(t, ES_NUMBERS, 'y', /cient[oa]s|ciento |mil /iu);

// Given two halves with a comma, the translators sometimes leave one out. When the
// answer is much too short, each half is translated by itself.
export async function bothHalves(said, translate) {
  const out = await translate(said);
  const cut = said.match(/^(\S+(?: \S+)+), (\S+(?: \S+)+)$/u);
  if (!cut || cut[1].includes(',') || out.length >= said.length * 0.52) return out;
  const first = await translate(`${cut[1].replace(/^¿/, '')}.`);
  const second = await translate(capital(cut[2]));
  const joined = `${first.replace(/[.!?…\s]+$/, '')}, ${second.replace(/\p{L}/u, (c) => c.toLowerCase())}`;
  return joined.length > out.length ? joined : out;
}

// ---------- Spoken French -> plain French ----------

const VOWEL = /^[aeiouyhéèêàâîôû]/i;
const WHO = "je|tu|il|elle|on|ils|elles|ça|nous|vous";
const PRONOUN = "(?:me|te|se|le|la|les|lui|leur|y|en|nous|vous) |[mtsl]'|m'en |t'en |s'en |l'";
const HOURS = { treize: 'une heure', quatorze: 'deux heures', quinze: 'trois heures', seize: 'quatre heures', 'dix-sept': 'cinq heures', 'dix-huit': 'six heures', 'dix-neuf': 'sept heures', vingt: 'huit heures', 'vingt et une': 'neuf heures', 'vingt-et-une': 'neuf heures', 'vingt-deux': 'dix heures', 'vingt-trois': 'onze heures', 13: 'une heure', 14: 'deux heures', 15: 'trois heures', 16: 'quatre heures', 17: 'cinq heures', 18: 'six heures', 19: 'sept heures', 20: 'huit heures', 21: 'neuf heures', 22: 'dix heures', 23: 'onze heures' };
const HALVES = { trente: ' et demie', 30: ' et demie', quinze: ' et quart', 15: ' et quart' };
const LATE = /^(?:vingt|2)/i; // from eight, Spanish says "de la noche"

const SPOKEN = swap([
  // swallowed sounds
  ["j'sais|chais|ch'sais|j'sé", 'je sais'], ["j'suis|chuis|ch'suis", 'je suis'], ["j'peux", 'je peux'], ["j'veux", 'je veux'], ["j'fais", 'je fais'], ["j'vais", 'je vais'], ["j'te", 'je te'], ["j'me", 'je me'], ["j'crois", 'je crois'], ["j'pense", 'je pense'],
  ["t'es", 'tu es'], ["t'as", 'tu as'], ["t'avais", 'tu avais'], ["t'étais", 'tu étais'], ["t'aimes", 'tu aimes'], ["t'auras", 'tu auras'], ["t'aurais", 'tu aurais'], ["t'en fais pas", "ne t'en fais pas"], ["t'arrives", 'tu arrives'],
  ["p'tit", 'petit'], ["p'tite", 'petite'], ["p'têt|p't-être|ptet", 'peut-être'], ['ouais|ouaip|mouais', 'oui'], ['nan', 'non'], ['pis', 'puis'],
]);
const THERE = [
  [/(^|[.?!,…] ?|[^\p{L}' ] ?| (?:qu|et|mais|car|quand|où|donc|parce qu') ?)y'? ?(a|avait|aura|en a)(?![\p{L}'])/giu, (m, gap, v) => `${gap}${/^$|[.?!…] ?$/.test(gap) ? 'Il' : 'il'} y ${v}`],
  [/(^|[.?!,…] ?| (?:et|mais|donc|alors|après|là) )faut(?![\p{L}])/giu, (m, gap) => `${gap}${/^$|[.?!…] ?$/.test(gap) ? 'Il' : 'il'} faut`],
];
// "je sais pas" -> "je ne sais pas". Without its "ne", "y a plus de lait" was
// translated as "there is more milk".
const ne = (rest) => (VOWEL.test(rest) ? `n'${rest}` : `ne ${rest}`);
const NOT = 'pas|jamais|rien|personne|plus(?= (?:de|d\'|du|le|la|les|rien|personne|jamais|envie|besoin|faim|soif|mal|là|un|une|\\p{L}+(?:er|ir|re)(?![\\p{L}]))|[.,?!]|$)(?! d\\p{L}* [^.?!]* que )';
const MISSING = [
  [new RegExp(`(^|[^${L}])(${WHO}) (?!ne |n')((?:${PRONOUN})*)(${L}+)( (?:vraiment|même|encore|toujours|du tout))? (${NOT})(?![${L}])`, 'giu'),
    // "Ça ne nous regarde pas" has its "ne" already
    (m, gap, who, pro, verb, how = '', no, at, all) => (/(?:^|[^\p{L}])ne$/iu.test(all.slice(0, at)) ? m : `${gap}${who} ${ne(pro + verb)}${how} ${no}`)],
  [new RegExp(`(^|[^${L}])(j)'((?:en |y )?)(${L}+)( (?:vraiment|même|encore|toujours))? (${NOT})(?![${L}])`, 'giu'),
    (m, gap, j, pro, verb, how = '', no) => `${gap}${j}e ${ne(pro + verb)}${how} ${no}`],
  [new RegExp(`(^|[^${L}])(c)'(est|était) (${NOT})(?![${L}])`, 'giu'), (m, gap, c, v, no) => `${gap}${c}e n'${v} ${no}`],
  [/(^|[.?!,] ?)(t'inquiète|vous inquiétez)(?: pas)?(?![\p{L}])/giu, (m, gap, v) => `${gap}${like(v, `ne ${v.toLowerCase()} pas`)}`],
];
const DAYTIME = [
  [new RegExp(`(^|[^${L}\\d])(${Object.keys(HOURS).sort((a, b) => b.length - a.length).join('|')}) ?(?:heures?|h)(?: ?(trente|30|quinze|15))?(?! ?(?:\\d|et|dix|vingt|cinq|moins|quarante|cinquante|de route|de vol|de train|par))(?![${L}])`, 'giu'),
    (m, gap, hour, more, at, all) => (/(?:^|[^\p{L}])(?:pendant|depuis|dans|en|dure|duré|environ|les|des)$/iu.test(all.slice(0, at)) ? m : `${gap}${HOURS[hour.toLowerCase()]}${more ? HALVES[more.toLowerCase()] : ''} ${LATE.test(hour) ? 'du soir' : "de l'après-midi"}`)],
];
const IDIOMS = swap([
  // everyday sayings the translator took word for word
  ["(?:j'ai|j'avais) (?:trop |vraiment |un peu )?la flemme(?: de(?! \\p{L}+er| \\p{L}+ir| \\p{L}+re))?", "je n'ai pas envie"],
  ['quelle flemme', "je n'ai aucune envie"], ['(?:tu as|il a|elle a) la flemme', "tu n'as pas envie"],
  ['il pleut des cordes', 'il pleut énormément'],
  ['un froid de (?:canard|loup)', 'très froid'], ['(?:je suis|il est|elle est) au volant', 'je conduis'], ['(?:il|ça) caille(?: grave)?', 'il fait très froid'], ['on se (?:gèle|caille|les gèle|les caille)', 'nous avons très froid'],
  ["(faire|fais|fait|faites|faisait|fasse) (?:l'andouille|l'idiot|l'imbécile|le pitre|le clown|les andouilles|les idiots)", '$1 des bêtises'],
  ['ça fait un bail', 'ça fait longtemps'], ["ça fait un bail qu'", "ça fait longtemps qu'"], ['quoi de neuf', "qu'est-ce qu'il y a de nouveau"],
  ['(?:est|es|sont) (?:trop |vraiment |super )?relous?', 'est pénible'], ['relous?', 'pénible'], ['chelous?', 'bizarre'], ['ouf', 'fou'], ['meufs?', 'fille'],
  ['kiffe', 'adore'], ['kiffes', 'adores'], ['kiffer', 'adorer'], ['kiffé', 'adoré'],
  ['bouffe(?= [^.?!]*(?:est|était|sera|pas))', 'nourriture'], ['la bouffe', 'la nourriture'], ['bouffer', 'manger'], ['bouffé', 'mangé'], ['bouffe', 'mange'],
  ['(?:mon|ton|son) boulot', 'mon travail'], ['boulot', 'travail'], ['(?:la|une|ma) bagnole', 'la voiture'], ['fringues', 'vêtements'], ['godasses', 'chaussures'], ['bouquin', 'livre'], ['bouquins', 'livres'], ['flotte', 'eau'], ['clopes', 'cigarettes'], ['clope', 'cigarette'], ['fric|pognon|thune|thunes', 'argent'], ['balles(?= (?:la|le|pour|et|par|chacun))', 'euros'], ['gosses|mômes|marmots', 'enfants'], ['gosse|môme', 'enfant'], ['toubib', 'médecin'], ['pompes', 'chaussures'], ['pieu', 'lit'],
  ['je me suis fait avoir', "on m'a trompé"], ["(?:il|elle) s'est fait avoir", "on l'a trompé"], ["on s'est fait avoir", 'on nous a trompés'],
  ['(?:je suis|on est|il est|elle est) à la bourre', 'je suis en retard'], ['à la bourre', 'en retard'],
  ['je suis (?:crevé|crevée|claqué|claquée|naze|hs|mort de fatigue)', 'je suis épuisé'], ['(?:crevé|claqué)', 'épuisé'], ['(?:crevée|claquée)', 'épuisée'],
  ["j'ai un coup de barre", "j'ai très sommeil"], ["je (?:suis dans|suis tombé dans) les pommes|tombé dans les pommes", 'je me suis évanoui'], ["j'ai (?:la dalle|les crocs|une faim de loup)", "j'ai très faim"], ['je meurs de faim', "j'ai très faim"],
  ["j'en ai (?:marre|ras le bol|assez|plein le dos)", "j'en ai assez"],
  ['ça (?:roule|marche|baigne)(?= ?[.,!?]|$)', "d'accord"], ['ça va être juste', 'on a très peu de temps'],
  ['nickel', 'parfait'], ['tranquille(?= ?[!.]$)', 'pas de problème'],
  ['(?:au|du|le) petit(?:-| )dej|(?:au |le )petit(?:-| )déj', 'le petit-déjeuner'], ["l'apéro", "l'apéritif"], ["(?:à |a )?tout à l'heure(?= ?[.!]|$)", 'à plus tard'], ['à toute(?: suite)?(?= ?[.!]|$)', 'à tout de suite'], ['à plus(?= ?[.!]|$)', 'à plus tard'],
  ['fais (?:de beaux rêves|dodo)', 'dors bien'], ['faites de beaux rêves', 'dormez bien'], ['faire dodo', 'dormir'], ['au dodo', 'au lit'],
  ['doudou', 'peluche'], ['mamie|mémé|mamy', 'grand-mère'], ['papi|papy|pépé', 'grand-père'], ['tonton', "l'oncle"], ['tata|tatie', 'la tante'],
  ['un pain au chocolat|une chocolatine', 'un croissant au chocolat'], ['des pains au chocolat|des chocolatines', 'des croissants au chocolat'],
  ['vas-y doucement', 'va doucement'], ['ça glisse', 'le sol est glissant'], ['bon appétit(?: (?:à tous|tout le monde|à tout le monde|les enfants))', 'bon appétit'],
  ["(il|elle) a eu (?:son|le) bac(?: avec mention(?: \\p{L}+)?)?", '$1 a réussi son baccalauréat'], ["j'ai eu mon (bac|permis|examen)", "j'ai réussi mon $1"], ['(?:il|elle|tu) a(?:s)? eu (?:son|ton) permis', 'il a réussi son permis'],
  ['(?:ça|il) (?:le )?fait(?: pas)? (?:chier|suer)', "ça m'énerve"], ["(est|es|suis) tombée? en panne", 'a eu une panne'],
  ['week(?:-| )?end', 'week-end'], ['ciné', 'cinéma'], ['resto', 'restaurant'], ['aprèm', 'après-midi'], ['appart', 'appartement'], ['frigo', 'réfrigérateur'], ['ado', 'adolescent'], ['ados', 'adolescents'], ['prof', 'professeur'],
  ["(?:ça|cela) te dit(?= de | d')", 'as-tu envie'], ["(?:ça|cela) vous dit(?= de | d')", 'avez-vous envie'], ['ça te dit', 'tu en as envie'],
  // "trop" is "very" when it is good news; the weather, money and exams
  ['(suis|est|es|sont|était|étais) trop (content|contente|contents|contentes|heureux|heureuse|fier|fière|bien|bon|bonne|beau|belle|mignon|mignonne|gentil|gentille|drôle|cool)', '$1 très $2'],
  ['(?:il fait|il faisait) (?:trop|très|super|vraiment|si|tellement) beau', 'il y a un soleil magnifique'],
  ['balles', 'euros'], ['en solde', 'en soldes'], ['(va|vont|a|ont)((?: me| te| lui| nous| vous| leur)?) (coûter|coûté) un bras', '$1$2 $3 très cher'], ['(coûte|coûtait) un bras', '$1 très cher'],
  ["(a|as|ai|avait) (encore |déjà )?raté (?:son|ton|mon|le) permis", "$1 $2échoué à l'examen du permis de conduire"],
  ['un monde fou', 'beaucoup de monde'], ['drôlement', 'beaucoup'], ['(?:tu vas|va|vas) au coin', 'tu vas être puni'],
  ['pas terrible', 'pas très bien'], ['moi, ça me va|ça me va', "je suis d'accord"], ['presque, il', 'presque, mais il'],
  ["ce n'est pas moi, c'est (\\p{L}+)(?= ?[.!]|$)", "ce n'est pas moi, c'est $1 qui l'a fait"],
  ['tu rentres quand', 'tu reviens quand'], ['(il|elle) rentre quand', '$1 revient quand'], ['quand est-ce que tu rentres', 'quand est-ce que tu reviens'],
  ['(est|était) nul', '$1 très mauvais'], ['patates', 'pommes de terre'], ['en épluchant', 'en pelant'], ['dégoûtée?', 'très déçu'],
  // little words that only fill a gap
  ['du coup(?=,| on| je| tu| il| elle)', 'alors'],
]);
const FILLERS = [
  [/^(?:(?:bah|ben|beh|bon ben|eh ben),? |(?:bon|enfin|voilà|tu vois|tu sais|en fait), )+(?=\p{L}+)/iu, ''],
  [/,? (?:quoi|tu vois|tu sais|hein)(?=\.)/giu, ''],
  [/,? (?:ben|bah),?(?= )/giu, ','],
  [/^(?:bah|ben) (oui|non)/iu, '$1'],
];

export function plainFrench(text) {
  let t = change(frenchFigures(text), SPOKEN);
  t = t.replace(/(^|[^\p{L}])(tu) tu (?=es|étais|en |arrives)/giu, "$1$2 t'"); // "tu t'es trompé" is right as it is
  for (const [find, put] of [...THERE, ...MISSING, ...DAYTIME]) t = t.replace(find, put);
  t = change(t, IDIOMS);
  for (const [find, put] of FILLERS) t = t.replace(find, put);
  // "il est pénible ton cousin" -> "ton cousin est pénible"
  t = t.replace(/^(?:il|elle|c') ?est ((?:trop |vraiment |super |très )?\p{L}+) ((?:mon|ton|son|ma|ta|sa|ce|cet|cette|notre|votre) [\p{L}-]+)(?=[,.?!]| [?!])/iu, '$2 est $1');
  t = t.replace(/(^|[^\p{L}])(j|n|d|qu)e (?=[aeiouéèêâî])/giu, "$1$2'").replace(/\s+/g, ' ').replace(/ ,/g, ',').trim();
  return capital(t);
}

// ---------- Spanish as in Spain ----------

// "J'ai cassé" came out as "rompí"; at home in Spain it is "he roto", unless
// the line says it was yesterday or longer ago, or tells a story ("il était…").
const LONG_AGO = /(?:^|[^\p{L}])(?:hier|avant-hier|dernière?s?|passée?s?(?= [.,?!]|[.,?!]|$)|il y a|quand|lorsque?|à l'époque|autrefois|pendant (?:des|la guerre)|en (?:19|20)\d\d|depuis|jour-là|fois où|né|née|mort|morte|(?:ét|av|all|voul|pouv|dev|sav|fais|dis|viv|habit)ait)(?![\p{L}])/iu;
const DONE_JUST_NOW = /(?:^|[^\p{L}])(?:(?:j'|tu |il |elle |on |nous |vous |ils |elles |qui |\p{L}+ )?(?:l'|m'|t'|s'|n'|ne |en |y )*(?:ai|as|a|avons|avez|ont|suis|es|est|sommes|êtes|sont))(?: pas| déjà| bien| tout| rien| encore| jamais| trop| enfin| vous| tu)* \p{L}+(?:é|ée|és|ées|i|ie|is|it|ite|u|ue|us|ues|ert|erte|ort)(?![\p{L}])/iu;
const PARTICIPLE = { hacer: 'hecho', ver: 'visto', decir: 'dicho', escribir: 'escrito', poner: 'puesto', volver: 'vuelto', devolver: 'devuelto', abrir: 'abierto', romper: 'roto', morir: 'muerto', cubrir: 'cubierto', descubrir: 'descubierto', resolver: 'resuelto', envolver: 'envuelto', ir: 'ido', leer: 'leído', creer: 'creído', caer: 'caído', traer: 'traído', oir: 'oído', reir: 'reído', suponer: 'supuesto', freir: 'frito' };
const PAST = new Map(); // comí -> he comido
{
  const HAVE = ['he', 'has', 'ha', 'hemos', 'habéis', 'han'];
  const add = (forms, verb) => forms.forEach((f, i) => f && !PAST.has(f) && PAST.set(f, `${HAVE[i]} ${PARTICIPLE[verb] || verb.replace(/ar$/, 'ado').replace(/[ei]r$/, 'ido')}`));
  const ODD = { hacer: 'hic hizo', poner: 'pus', poder: 'pud', querer: 'quis', venir: 'vin', tener: 'tuv', estar: 'estuv', saber: 'sup', andar: 'anduv', suponer: 'supus' };
  for (const [verb, stem] of Object.entries(ODD)) { const [s, third] = stem.split(' '); add([`${s}e`, `${s}iste`, third || `${s}o`, `${s}imos`, `${s}isteis`, `${s}ieron`], verb); }
  for (const verb of ['decir', 'traer', 'conducir', 'traducir']) { const s = { decir: 'dij', traer: 'traj', conducir: 'conduj', traducir: 'traduj' }[verb]; add([`${s}e`, `${s}iste`, `${s}o`, `${s}imos`, `${s}isteis`, `${s}eron`], verb); }
  for (const verb of ['leer', 'creer', 'caer', 'oir']) { const s = verb.slice(0, -2); add([`${s}í`, `${s}íste`, `${s}yó`, `${s}ímos`, `${s}ísteis`, `${s}yeron`], verb); }
  add(['di', 'diste', 'dio', 'dimos', 'disteis', 'dieron'], 'dar');
  add(['vi', 'viste', 'vio', 'vimos', 'visteis', 'vieron'], 'ver');
  for (const v of [...VERBS, 'aprobar', 'aparcar', 'averiar', 'caducar', 'atropellar', 'robar', 'timar', 'engañar', 'suspender', 'nacer', 'acostumbrar', 'recuperar', 'resbalar', 'tropezar', 'anular', 'cancelar', 'adorar', 'divorciar', 'mudar', 'jubilar', 'contratar', 'despedir', 'adelantar', 'retrasar', 'pinchar', 'chocar', 'quemar', 'manchar', 'estropear']) {
    const verb = v.normalize('NFC'); const s = verb.slice(0, -2);
    if (/ar$/.test(verb)) add([`${s.replace(/c$/, 'qu').replace(/g$/, 'gu').replace(/z$/, 'c')}é`, `${s}aste`, `${s}ó`, `${s}amos`, `${s}asteis`, `${s}aron`], verb);
    else if (/[aeo]$/.test(s) || s.length < 2) continue;
    else { const weak = /ir$/.test(verb) ? s.replace(/e(?=[^aeiou]*$)/, 'i').replace(/o(?=[^aeiou]*$)/, 'u') : s; add([`${s}í`, `${s}iste`, `${weak}ió`, `${s}imos`, `${s}isteis`, `${weak}ieron`], verb); }
  }
  PAST.delete('di'); // also "say!"
}
const THING = /^(?:el|un|del|al|este|ese|mi|tu|su|buen|de|más|poco|mucho)$/; // "el vino" is wine
export function justNow(spanish, french, line = french) {
  if (LONG_AGO.test(line) || !DONE_JUST_NOW.test(french)) return spanish;
  const we = /(?:^|[^\p{L}])(?:on|nous)(?![\p{L}])/iu.test(french);
  let before = '';
  return spanish.replace(/\p{L}+/gu, (w) => {
    const low = w.toLowerCase(); const last = before; before = low;
    if (THING.test(last)) return w;
    if (low === 'viste' && !/(?:^|[^\p{L}])(?:tu|t')/iu.test(french)) return w; // "se viste"
    if (/^fu(?:i|iste|e|imos|eron)$/.test(low)) {
      const have = { fui: 'he', fuiste: 'has', fue: 'ha', fuimos: 'hemos', fueron: 'han' }[low];
      if (/(?:^|[^\p{L}])(?:allée?s?|partie?s?)(?![\p{L}])/iu.test(french)) return like(w, `${have} ido`);
      return /été/i.test(french) ? like(w, `${have} sido`) : w;
    }
    if (/(?:a|i|í)mos$/.test(low) && !we) return w; // "cenamos" may be the present
    return PAST.has(low) ? like(w, PAST.get(low)) : w;
  });
}

// "¿Han terminado sus deberes, niños?" -> "¿Habéis terminado vuestros deberes, niños?"
const GROUP = /(?:^|[^\p{L}])(?:les (?:enfants|gars|filles|garçons|amis|copains|loulous|chéris)|mes (?:chéris|enfants|amis|amours)|tout le monde|vous (?:deux|trois|tous|toutes|autres))(?![\p{L}])/iu;
const TO_YOU = /(?:^|[^\p{L}-])(?:vous|vos|votre|(?!(?:assez|chez|nez|rez)(?![\p{L}])|rendez-vous)\p{L}{2,}ez)(?![\p{L}])/iu;
const FORMAL = /(?:^|[^\p{L}])(?:monsieur|madame|mademoiselle|messieurs|mesdames|docteur|maître)(?![\p{L}])/iu;
const OTHERS = /(?:^|[^\p{L}])(?:ils|elles)(?![\p{L}])/iu;
const YOU_ALL = new Map([['son', 'sois'], ['han', 'habéis'], ['ustedes', 'vosotros'], ['les', 'os'], ['se', 'os'], ['fueron', 'fuisteis']]);
for (const [one, many] of FORMS) if (/s$/.test(one)) YOU_ALL.set(one.replace(/s$/, 'n'), many);
const ORDER = new Map('vengan:venid coman:comed miren:mirad esperen:esperad escuchen:escuchad oigan:oíd vayan:id hagan:haced pongan:poned dejen:dejad cierren:cerrad abran:abrid apaguen:apagad enciendan:encended duerman:dormid salgan:salid tengan:tened digan:decid tomen:tomad cojan:coged corran:corred entren:entrad pasen:pasad disfruten:disfrutad ayuden:ayudad paren:parad beban:bebed jueguen:jugad recojan:recoged bajen:bajad suban:subid terminen:terminad prueben:probad traigan:traed sigan:seguid vuelvan:volved siéntense:sentaos cállense:callaos levántense:levantaos vístanse:vestíos lávense:lavaos quédense:quedaos dense:daos apúrense:daos,prisa apúrate:daos,prisa cuídense:cuidaos acuéstense:acostaos prepárense:preparaos cálmense:calmaos lávanse:lavaos díganme:decidme déjenme:dejadme ayúdenme:ayudadme escúchenme:escuchadme síganme:seguidme'.split(' ').map((p) => p.split(':').map((w) => w.replace(',', ' '))));
for (const [one, many] of [...ORDER]) if (/nse$/.test(one)) ORDER.set(one.replace(/nse$/, 'se'), many);
const SHE = /(?:a|as|ción|ciones|dad|dades|manos?|llaves?|madres?|clases?|noches?|tardes?)$/i;
export function toYouAll(spanish, french) {
  if (FORMAL.test(french) || OTHERS.test(french) || !(TO_YOU.test(french) || GROUP.test(french))) return spanish;
  if (!GROUP.test(french) && !/(?:ustedes|(?:^|[^\p{L}])les(?![\p{L}])|(?:^|[¿¡.,] ?)\p{L}+n(?:se|me|nos)?(?![\p{L}]))/iu.test(spanish)) return spanish;
  if (GROUP.test(french) && !TO_YOU.test(french)) return spanish; // "les enfants dorment": about them
  let start = true; let before = '';
  // "On vous attend": "los esperamos"
  if (/(?:^|[^\p{L}])(?:je|on|nous) (?:ne )?vous /iu.test(french)) spanish = spanish.replace(/^(?:los|las|les) (?=\p{L}+(?:mos|o)(?![\p{L}]))/iu, 'Os ');
  return spanish.replace(/(\p{L}+)|([^\p{L}\s]+)/gu, (all, w, mark) => {
    if (mark) { start = true; return all; }
    const low = w.toLowerCase(); const last = before; const first = start; before = low; start = /^(?:y|o|pero)$/.test(low);
    if (first && ORDER.has(low)) return like(w, ORDER.get(low));
    if (/^(?:los|las|unos|unas|sus|mis|tus|que)$/.test(last) && low !== 'han' && last !== 'que') return w;
    if (YOU_ALL.has(low)) return like(w, YOU_ALL.get(low));
    if (/(?:a|ie)ron$/.test(low)) return w.replace(/aron$/, 'asteis').replace(/ieron$/, 'isteis');
    if (/rán$/.test(low)) return w.replace(/án$/, 'éis');
    return w;
  }).replace(/(^|[^\p{L}])(sus?) (\p{L}+)/giu, (_, gap, his, noun) => `${gap}${like(his, 'vuestr')}${SHE.test(noun) ? 'a' : 'o'}${/s$/i.test(his) ? 's' : ''} ${noun}`);
}

// "Vous venez ?" to the family is "¿venís?", but the translator takes it for one
// stranger. Told who it is for ("Vous venez, les enfants ?") it gets it right, and
// the word is taken off again. Strangers keep their "usted".
const POLITE = /(?:^|[^\p{L}])(?:monsieur|madame|mademoiselle|messieurs|mesdames|docteur|maître|(?:pouvez|pourriez|avez|auriez|êtes|voulez|voudriez|savez|sauriez|connaissez|désirez|souhaitez|seriez|puis-je|allez|faites|avez)-vous(?!-)|pourriez|auriez|voudriez|veuillez|désirez|souhait\p{L}+|je voudrais|j'aimerais|ma carte|mon compte|je vous (?:appelle|contacte|remercie|prie|écoute|écris)|votre (?:application|banque|carte|compte|service|commande|rendez-vous|dossier|adresse|nom|numéro|ordonnance|agence|site|magasin|entreprise|société)|excusez-moi|enchantée?)(?![\p{L}])/iu;
const CALLED = /, (?:niños|niñas|chicos|chicas|hijos|muchachos)(?=[\s.!?…,]*$|,)/iu;
export async function toFamily(french, translate) {
  if (!TO_YOU.test(french) || GROUP.test(french) || POLITE.test(french) || /(?:^|[^\p{L}])(?:garçons|ils|elles)(?![\p{L}])/iu.test(french)) return null;
  const out = await translate(french.replace(/\s*([.!?…]*)$/, (m, end) => `, les enfants${end === '?' ? ' ?' : end}`));
  // Not taken off cleanly: better the plain sentence than a stray "niños".
  if (!CALLED.test(out)) return null;
  const plain = out.replace(CALLED, '');
  return /(?:^|[^\p{L}])(?:niños|niñas|chicos|hijos)(?![\p{L}])/iu.test(plain) ? null : plain;
}

// In a family, "ma belle-mère" is nearly always the mother-in-law.
const IN_LAWS = swap([['madrastra', 'suegra'], ['padrastro', 'suegro'], ['hermanastra', 'cuñada'], ['hermanastro', 'cuñado']]);

// Latin American or bookish words that spain.js leaves alone.
const IN_SPAIN = swap([
  ['las compras', 'la compra'], ['apúrate', 'date prisa'], ['apúrense', 'daos prisa'], ['toma tu (paraguas|abrigo|chaqueta|bolso|mochila)', 'coge el $1'], ['tu mochila', 'la mochila'],
  ['estaciona', 'aparca'], ['estacionando', 'aparcando'], ['estómago(?=[.,!?]| mamá)', 'tripa'], ['me duele el tripa', 'me duele la tripa'],
  ['por noche', 'la noche'], ['el control remoto', 'el mando'], ['croissants', 'cruasanes'], ['croissant', 'cruasán'], ['te extraño', 'te echo de menos'], ['la extraño', 'la echo de menos'], ['lo extraño', 'lo echo de menos'], ['un pastel de', 'una tarta de'], ['(?:el|este) pastel de', 'la tarta de'], ['pasteles de (?=manzana|limón|fresa)', 'tartas de'],
  ['la abuela y el abuelo', 'los abuelos'], ['jodido', 'fastidiado'], ['enojad(o|a)', 'enfadad$1'],
  ['lentes|anteojos', 'gafas'], ['se enfermó', 'se puso malo'], ['se ha enfermado', 'se ha puesto malo'], ['guarda (tu|la) (habitación|cuarto)', 'recoge $1 $2'], ['jugando fútbol', 'jugando al fútbol'], ['jugar fútbol', 'jugar al fútbol'],
  ['examen de (?:la |su )?(?:licencia|permiso) de conducir', 'examen de conducir'], ['licencia de conducir', 'carnet de conducir'], ['resto de (mi|tu|su) cuenta', 'saldo de $1 cuenta'],
  ['(ha costado|costó|cuesta|costaría) un brazo', '$1 un ojo de la cara'],
]);
const FIXES = [
  [/(^|[^\p{L}])(?:me|te|nos|os|se) (he|has|hemos|habéis|han|ha) perdido (el (?:tren|bus|autobús|avión|metro|vuelo|barco))/giu, (m, gap, have, what) => `${gap}${like(m.slice(gap.length), have.toLowerCase())} perdido ${what}`],
  [/(^|[^\p{L}])he estado (\p{L}+) (?:por|durante) (\p{L}+ (?:días?|semanas?|meses|años?|horas?))/giu, (m, gap, how, time) => `${gap}${like(m.trim(), 'llevo')} ${time} ${how}`],
];

// The translators sometimes write marks as a web page's code does: "l &apos ; avènement".
export const readable = (t) => t.replace(/ ?& ?apos ?; ?/g, "'").replace(/& ?quot ?;/g, '"').replace(/& ?amp ?;/g, '&');

const NOBODY = { text: '', plural: false, before: '', greeted: '', after: '' };

// One heard line of French -> Spanish. `translate` turns one sentence into Spanish.
export async function fromFrench(french, translate) {
  const line = tidyFrench(french);
  const spanish = [];
  // One sentence at a time: given two, the translator often leaves one out.
  for (const said of joinShort(sentences(line))) {
    const plain = plainFrench(said);
    if (!/[\p{L}\d]/u.test(plain)) continue;
    const family = POLITE.test(line) ? null : await toFamily(plain, translate);
    let out = readable(family ?? await bothHalves(plain, translate));
    out = justNow(out, plain, line);
    out = toYouAll(out, family === null ? plain : `${plain} les enfants`);
    if (/(?:^|[^\p{L}])(?:ma|ta|sa|votre) carte(?![\p{L}])/iu.test(plain)) out = out.replace(/(mi|tu|su) mapa(?![\p{L}])/giu, '$1 tarjeta');
    if (/(?:belle|beau)-(?:mère|père|sœur|soeur|frère)/iu.test(plain)) out = change(out, IN_LAWS);
    out = likeSpain(change(out, IN_SPAIN), NOBODY);
    for (const [find, put] of FIXES) out = out.replace(find, put);
    spanish.push(out);
  }
  return spanish.join(' ').trim();
}

// ---------- Spanish -> French ----------

// spanish.js has made words from Spain and Aragón plain already. These are for French.
const BEFORE_FRENCH = swap([
  ['(estoy|está|estás|estaba|estamos|están) (?:muy |un poco )?constipad(o|a|os|as)', '$1 acatarrad$2'], ['constipado', 'catarro'],
  ['una caña', 'una cerveza'], ['cañas', 'cervezas'], ['un pincho', 'una tapa'],
  ['me he quedado sin', 'ya no tengo'], ['nos hemos quedado sin', 'ya no tenemos'], ['se ha quedado sin', 'ya no tiene'],
  ['hemos quedado', 'tenemos una cita'], ['he quedado', 'tengo una cita'], ['quedamos(?= a| en| mañana| el)', 'nos vemos'],
  ['(cumple|cumplo|cumples) (\\p{L}+|\\d+) años', 'va a cumplir $2 años'],
  ['madre mía', 'Dios mío'], ['(\\d+|\\p{L}+) euros con (cincuenta|veinte|diez|treinta|cuarenta|ochenta|noventa)', '$1 euros $2'],
  ['me apetece(?=\\s+\\p{L}+(?:ar|er|ir)(?![\\p{L}]))', 'tengo ganas de'], ['te apetece', 'quieres'], ['os apetece', 'queréis'],
  ['estoy harto del', 'estoy harto de mi'], ['venga(?=,)', 'vamos'], ['me da pereza', 'no tengo ganas de'], 
  ['el atasco', 'el tráfico'], ['un atasco', 'mucho tráfico'], ['al pueblo', 'a la aldea'], ['en el pueblo', 'en la aldea'], ['(se ha|te has|se han) enfadado (?:conmigo)', 'está enfadado conmigo'],
  ['patatas bravas', 'patatas picantes'],
  // sayings from Spain that came out word for word, or as the opposite
  ['qué chollo', 'qué barato'], ['un chollo', 'una ganga'], ['(?:vaya,? )?qué faena', 'qué mala suerte'], ['(?:menuda|vaya) faena', 'qué mala suerte'], ['anda,? es verdad', 'ah, es verdad'],
  ['(mi \\p{L}+) me tiene hart(o|a)', 'estoy hart$2 de $1'], ['se ha ido la luz|hay un apagón', 'no hay electricidad'], ['ha saltado el diferencial|han saltado los plomos', 'se ha cortado la electricidad'],
  ['(un frío|un calor) que (?:te mueres|pela|no veas|flipas)', '$1 terrible'], ['me estoy asando|me aso', 'tengo mucho calor'], ['me estoy (?:helando|congelando)', 'tengo mucho frío'],
  ['(he|has|ha|han) suspendido (?!el partido|la reunión|el viaje|el vuelo|la clase)', '$1 fallado '], ['que se aguanten?', 'es su problema'],
  ['me cobras?', 'puedo pagar'], ['de maravilla', 'muy bien'], ['eres un sol', 'eres un amor'], ['donde comen dos,? comen tres', 'hay suficiente para todos'], ['qué va(?=[,.])', 'no, para nada'],
  ['me ha salido por', 'me ha costado'], ['me ha salido (carísimo|muy caro|barato|gratis)', 'me ha costado $1'], ['que te mejores(?: pronto)?', 'espero que te recuperes pronto'], ['que (?:descanses|duermas bien)', 'descansa bien'],
  ['una manzanilla|una tila', 'una infusión de hierbas'], ['fatal(?=,|\\.$)', 'muy mal'], ['se ha vuelto a (?:estropear|romper)', 'está averiada otra vez'], ['se me ha caído', 'he dejado caer'], ['a ver si nos vemos', 'espero que nos veamos'], ['no me dan cita', 'no tengo cita'], ['(?:bueno,? )?a la próxima será', 'la próxima vez irá mejor'], ['en la cabeza(?=\\.$)', 'sobre la cabeza'],
  ['(me|te|se) (quedé|quedaste|quedó|he quedado|has quedado|ha quedado) frit(?:o|a)', '$1 $2 dormido'], ['a ver,? cuenta(?=[.!]?$)', 'venga, cuéntame'], ['(?:os|te) (?:vais|vas) a chupar los dedos', 'os va a encantar'], ['por los codos', 'demasiado'],
  ['yo que tú,?', 'en tu lugar,'], ['cuezo', 'cocino'], ['madrugamos', 'nos levantamos temprano'], ['madrugar', 'levantarse temprano'], ['andando, que está', 'a pie, está'], ['(subir|llevar|traer|hacer) la compra', '$1 las compras'], ['(?:ya )?estoy llen(?:o|a)', 'ya no tengo hambre'],
  ['no me da tiempo a', 'no tengo tiempo de'], ['luego refresca', 'luego hace frío'],
]);
// "por favor" to someone called "tú" is "s'il te plaît".
const toYou = (french, spanish) => (/s'il vous plaît/i.test(french) && !/(?:^|[^\p{L}])(?:vous(?! plaît)|votre|vos|monsieur|madame|\p{L}{2,}ez)(?![\p{L}])/iu.test(french) && (/(?:^|[^\p{L}])porfa(?![\p{L}])/iu.test(spanish) || /(?:^|[^\p{L}])(?:tu|te|toi|ton|ta|tes)(?![\p{L}])|(?:^|[^\p{L}])t'/iu.test(french)) ? french.replace(/(s'il) vous (plaît)/gi, '$1 te $2') : french);
const AFTER_FRENCH = swap([
  ['bonjour,? bonjour', 'bonjour'], ['bonjour,? bonne journée', 'bonjour'], ['bonsoir,? bonsoir', 'bonsoir'], // "Hola, buenos días"
  ['ok|okay', "d'accord"], ["c'est bon(?=\\.$)", "c'est pas grave"],
  ['téléphone portable|téléphone cellulaire|cellulaire', 'portable'], ['dîner(?= à midi)', 'déjeuner'],
]);
const CLOCK = /(^|[^\p{L}\d])((?:a |de )?las?) (\d{1,2}):(\d\d)(?!\d)/giu;
// French writes a space before these marks; one that does not break the line.
export const spaced = (t) => t.replace(/\s*([?!;:»])/g, (m, mark, at, all) => (/\d/.test(all[at - 1] || '') && mark === ':' ? mark : `\u00a0${mark}`)).replace(/\u00a0([?!])\u00a0(?=[?!])/g, '\u00a0$1').replace(/«\s*/g, '«\u00a0');

export async function toFrench(spanish, translate) {
  const french = [];
  for (const part of joinShort(frases(plainSpanish(tidySpanish(spanish).replace(/hacemos de cena/giu, 'cenamos'))))) {
    const said = change(spanishFigures(tidySpanish(part)), BEFORE_FRENCH).replace(/ de Mi /g, ' de mi ').replace(CLOCK, (m, gap, the, h, min) => `${gap}${the} ${h}${min === '00' ? '' : `:${min}`}`).replace(/¿+/g, '¿');
    french.push(spaced(toYou(change(readable(await bothHalves(said, translate)), AFTER_FRENCH), spanish)));
  }
  return french.join(' ').trim();
}
