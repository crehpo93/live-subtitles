// French and English. french.js makes spoken French plain and slang.js makes spoken
// English plain, as for Spanish; here is what only this pair needs. The place to fix
// a phrase that goes wrong between the two.
// No lookbehind in these expressions: Safari before 16.4 cannot read it.
import { tidyFrench, plainFrench, sentences, bothHalves, change, swap, readable, spaced } from './french.js';
import { plainEnglish, sentences as englishSentences } from './slang.js';
import { tidy } from './segmenter.js';
import { joinShort } from './spanish.js';

const capital = (t) => t.replace(/\p{L}/u, (c) => c.toUpperCase());
// Rules are [what to find, what to put, only when the line heard matches this].
const mend = (text, rules, heard) => rules.reduce((t, [find, put, when]) => (!when || when.test(heard) ? t.replace(find, put) : t), text);
// "colour" for "color", "Colour" for "Color".
const same = (put) => (m) => (/^\p{Lu}/u.test(m) ? capital(put) : put);
const has = (words) => new RegExp(`(?:^|[^\\p{L}])(?:${words})(?![\\p{L}])`, 'iu');

// A line that breaks off ("parce que") is sent, and shown, without a full stop: with one,
// the translator makes up an ending or drops the last words. After the first words nobody
// stops on purpose; after the others only if the listener heard no ending either.
const BREAKS_OFF = {
  fr: [/ (?:que|parce qu['e]|qu'|et|(?!mais )\p{L}+ si|de|du|à|au|aux|les|un|une|des|mon|ma|mes|ton|ta|tes|son|sa|ses|je|j'|tu|on|ils|ce|cette|ces|pour|dans|l'|d'|c'est)[.,…]*$/iu, / (?:mais|le|la|où|avec|sur|il|elle|qui|quand|comme|donc|ou)$/iu],
  en: [/ (?:because|and|the|a|an|of|my|your|our|their|I|I'm|he's|she's|than|whether)[.,…]*$/i, / (?:that|to|for|with|but|if|when|while|or|so|his|her|he|she|we|they|you|in|at|is|was)$/i],
};
export const breaksOff = (line, language) => BREAKS_OFF[language].some((end) => end.test(line.trim()));
const open = (text) => text.replace(/[\s.,…]+$/, '');

// Names stay as they were said: "Théo" came back as "Theo".
const bare = (word) => word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const NAME = /\p{Lu}[\p{Ll}\p{M}]{2,}(?!\p{L})/gu;
export function keepNames(heard, translated) {
  const names = new Map([...heard.normalize('NFC').matchAll(NAME)].filter(({ 0: name, index }) => /\P{ASCII}/u.test(name) || !/(?:^|[.?!…] *)$/.test(heard.slice(0, index))).map(([name]) => [bare(name), name]));
  return names.size ? translated.replace(NAME, (word) => names.get(bare(word)) ?? word) : translated;
}

// ---------- French -> English ----------

// Said another way in French, so that the translator understands it.
const BEFORE_ENGLISH = swap([
  ['(?:alors,? )?ça a été,? ((?:ta|ton|la|le|votre) \\p{L}+|l\'\\p{L}+)(?= [^?]*\\?| ?\\?)', 'comment était $1'],
  ['(?:alors,? )?ça a été(?= ?\\?)', "ça s'est bien passé"],
  ['(?:tu as|t\'as) pensé à(?= \\p{L}+(?:er|ir|re)(?![\\p{L}]))', "tu t'es souvenu de"], ['pense à(?= \\p{L}+(?:er|ir|re)(?![\\p{L}]))', "n'oublie pas de"],
  ['contrôle (de maths|de français|d\'anglais|d\'histoire|de géo|de physique)', 'examen $1'],
  ['(il|elle) exagère(?: quand même)?', '$1 va trop loin'], ['tu exagères', 'tu vas trop loin'],
  ['tu te rends compte(?= ?\\?)', 'tu imagines'], ['vous vous rendez compte(?= ?\\?)', 'vous imaginez'],
  ['^(?:allez,? )?(?:on passe )?à table(?= ?(?:[,.!]|$))', 'le repas est prêt'], ["mais (il|elle) n'a rien(?= ?(?:[,.!]|$))", 'mais $1 va bien'],
  ['((?:le|la|l\')\\s?(?:plombier|électricien|livreur|facteur|technicien|infirmière|médecin)) passe(?= (?:entre|vers|à|demain|ce|cet|dans|lundi|mardi|mercredi|jeudi|vendredi|samedi))', '$1 vient'],
  ['(je|il|elle|on) (?:ne |n\')?fai[st] pas la (?:tête|gueule)(?! d)', '$1 ne boude pas'], ['tu (?:ne )?fais pas la (?:tête|gueule)(?! d)', 'tu ne boudes pas'],
  ['(je|il|elle|on) fai[st] (?:encore |toujours )?la (?:tête|gueule)(?! d)', '$1 boude'], ['tu fais (?:encore |toujours )?la (?:tête|gueule)(?! d)', 'tu boudes'],
  ['(ta|la|sa|ma) maîtresse(?= (?:demain|d\'école|a dit|m\'a|lui|est|dit)| ?[,.?!]|$)', "$1 professeure"], ['^volontiers', 'avec plaisir'], ['(?:tu reprends|vous reprenez)(?= (?:du|de la|de l\'|des) [^?]*\\?)', 'encore'],
  ['du mat', 'du matin'], ['encore en panne', 'de nouveau en panne'], ['(il|elle) passe(?= (?:demain|ce soir|cet après-midi|tout à l\'heure|à la maison|nous voir)(?! (?:son|sa|ses|un|une|le|la|les) ))', '$1 vient'], ['ils passent(?= (?:demain|ce soir|nous voir))', 'ils viennent'],
  ['(?:il )?y a plus(?= de )', "il n'y a plus"], ["(\\p{L}{2,}) (as|a|avez|avons|ont) plus de(?= (?:fièvre|batterie|lait|pain|café|sucre|sel|argent|essence|place|voix)(?: ?[,.!?]| ?$))", "$1 n'$2 plus de"], ['ils annoncent (?:de la pluie|la pluie)', 'il va pleuvoir'], ['ils annoncent (?=du beau|de l\'orage|de la neige)', 'il va y avoir '],
  ['(portable|téléphone) est à plat', "$1 n'a plus de batterie"], ['^mince(?= ?[,!.])', 'oh non'], ['il fait un temps (?:pourri|de chien)(?= depuis)', 'le temps est très mauvais'], ['il fait un temps (?:pourri|de chien)', 'il fait très mauvais'],
  ["(ai|as|a) eu (\\p{L}+(?:-\\p{L}+)?|\\d+) en (maths|français|anglais|histoire|physique|géo|sport)", '$1 obtenu $2 sur vingt en $3'],
  ['(?:grave|carrément)(?= (?:bien|bon|beau|cool|sympa))', 'vraiment'], ['vachement', 'vraiment'],
  ["(?:ça|cela) me saoule|ça me gave", "ça m'énerve"], ['distributeurs?(?: (?:de billets|automatiques?))?(?! de| d\')', 'guichet automatique'], ["j'hallucine", "je n'en reviens pas"],
  ['pas de souci|pas de soucis', 'pas de problème'], ['bisous', 'je vous embrasse'],
  ['(?:un |une )?petite? dodo', 'dormir'], ['(?:trop|super)(?= (?:bien|bon|bonne|cool|beau|belle|drôle))', 'vraiment'],
]);

// The family reads British English, and the translator writes American.
const TO_BRITISH = Object.entries({
  mom: 'mum', mommy: 'mummy', moms: 'mums', gonna: 'going to', wanna: 'want to', gotta: 'have to', vacation: 'holiday', vacations: 'holidays', zucchini: 'courgette', zucchinis: 'courgettes', eggplant: 'aubergine',
  trash: 'rubbish', garbage: 'rubbish', math: 'maths', apartment: 'flat', apartments: 'flats', cookie: 'biscuit', cookies: 'biscuits', candy: 'sweets', candies: 'sweets', movie: 'film', movies: 'films',
  elevator: 'lift', sidewalk: 'pavement', 'gas station': 'petrol station', truck: 'lorry', trucks: 'lorries', soccer: 'football', sweater: 'jumper', diaper: 'nappy', diapers: 'nappies', stroller: 'pushchair',
  flashlight: 'torch', faucet: 'tap', 'cell phone': 'mobile', cellphone: 'mobile', 'parking lot': 'car park', pajamas: 'pyjamas', refrigerator: 'fridge', "ma'am": 'madam', color: 'colour', colors: 'colours', favorite: 'favourite', neighbor: 'neighbour',
  neighbors: 'neighbours', neighborhood: 'neighbourhood', honor: 'honour', flavor: 'flavour', gray: 'grey', center: 'centre', kilometers: 'kilometres', kilometer: 'kilometre', meters: 'metres', liter: 'litre', liters: 'litres',
  "driver's license": 'driving licence', "driver's licence": 'driving licence', 'driving license': 'driving licence', grandpa: 'Grandad', anymore: 'any more', dishwashing: 'washing-up', 'french fries': 'chips', drugstore: "chemist's", pharmacy: "chemist's",
}).map(([from, to]) => [new RegExp(`\\b${from}\\b(?!')`, 'gi'), same(to)]);
const AFTER_ENGLISH = [
  [/^- ?/, ''],
  [/\b(I|we|you|they|he|she) have to have to\b/g, '$1 have to'],
  [/\b(?:been getting to know each other|been meeting)\b/g, 'known each other', has('connaiss\\p{L}+')],
  [/\ban (?=flat\b)/g, 'a '], [/\b(two|three|four|five|six|seven|eight|nine|one) (?:to|-) ?(?:zero|none|nothing|nil)\b/gi, '$1 nil'], [/\ban ATM\b/g, 'a cash machine'], [/\bATM(s?)\b/g, 'cash machine$1'], [/\binoperative\b/g, 'broken'], [/\bsquash\b/g, 'courgette', has('courgettes?')],
  [/\b(?:do|doing|did) the dishes\b/gi, (m) => m.replace(/the dishes/i, 'the washing-up')],
  [/\btake (?:out )?the rubbish(?: out)?\b/gi, 'take the rubbish out'],
  [/\bgroceries\b/g, 'shopping'], [/\bgrocery shopping\b/g, 'shopping'],
  [/\b(a |any |the )?fever\b/g, (m, a) => (/any|the/.test(a) ? `${a}temperature`.replace('any', 'a') : 'a temperature'), has('fièvre')],
  [/\bchips\b/g, 'crisps', has('chips')], [/\bfries\b/g, 'chips', has('frites')],
  [/\bpants\b/g, 'trousers', has('pantalons?')], [/\bpurse\b/g, 'handbag', has('sac(?: à main)?')],
  [/\bfall\b/g, 'autumn', has('automne')], [/\bsubway\b/g, 'metro', has('métro')], [/\btires?\b/g, (m) => m.replace('ire', 'yre'), has('pneus?')],
  [/\bsick\b/g, 'ill', has('malades?')],
  [/^Poor (?:man|guy|boy|girl|woman)\b/, 'Poor thing', has('(?:le|la) pauvre')],
  [/^Bof\b/, 'Meh'], [/\b(?:Mamie|Mémé|Mamy)\b/g, 'Grandma'], [/\b(?:Papi|Papy|Pépé)\b/g, 'Grandad'],
  [/\b(\d{1,2})[h.](\d\d)\b(?! ?(?:euros|€|%))/g, '$1:$2', /\d ?h(?![\p{L}])|heures?/iu], [/\b(\d{1,2}):00\b/g, "$1 o'clock"],
  [/\bthree (o'clock )?in the morning\b/g, 'three in the morning'],
];
// Not rude unless the speaker was: "Mince !" once came out as "Damn!".
const RUDE = has("putain|merde|bordel|foutre|foutue?s?|chier|conn\\p{L}+|cons?|salope|salaud|emmerd\\p{L}+|cul|chiant\\p{L}*");
const MILDER = [
  [/^(?:damn(?: it)?|shit|crap|fuck|goddamn(?: it)?)\b/i, 'Oh no'], [/\b(?:damn|goddamn|fucking|bloody) /gi, ''],
  [/\b(?:holy )?(?:shit|crap)\b/gi, (m) => (/holy/i.test(m) ? 'wow' : 'rubbish')], [/\bscrewed up\b/gi, 'messed up'], [/\bpissed(?: off)?\b/gi, 'annoyed'], [/\bass\b/gi, 'bum'], [/\bthe hell\b/gi, 'on earth'],
];

export function likeBritish(english, french = '') {
  let t = mend(mend(english.trim(), AFTER_ENGLISH.slice(0, 1), french), TO_BRITISH, french);
  t = mend(t, AFTER_ENGLISH.slice(1), french);
  if (!RUDE.test(french)) t = mend(t, MILDER, french);
  if (/\?\s*$/.test(french)) t = t.replace(/[.!]?$/, (end, at, all) => (all.endsWith('?') ? '' : '?')); // a question stays a question
  return capital(t.replace(/\s+/g, ' ')).replace(/\b(\w+)(?:[,\s]+\1\b){3,}/gi, '$1');
}

// One heard line of French -> English.
export async function frenchToEnglish(french, translate) {
  const english = [];
  const lines = joinShort(sentences(tidyFrench(french)));
  const cut = breaksOff(french, 'fr');
  for (const [i, said] of lines.entries()) {
    let plain = plainFrench(change(said, BEFORE_ENGLISH));
    if (!/[\p{L}\d]/u.test(plain)) continue;
    const unended = cut && i === lines.length - 1;
    if (unended) plain = open(plain);
    const out = likeBritish(readable(await bothHalves(plain, translate)), said);
    english.push(keepNames(said, unended ? open(out) : out));
  }
  return english.join(' ').trim();
}

// ---------- English -> French ----------

const HOUR = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve';
// British and family English, said so that the translator understands it.
const BEFORE_FRENCH = [
  [new RegExp(`\\bhalf (?:past )?(${HOUR}|\\d{1,2})\\b(?! (?:of|hours?|years?|kilos?|euros?|pounds?))`, 'gi'), '$1 thirty'],
  [/\b(?:got |have |has |having |running )?a (?:high |bit of a |slight )?temperature\b/gi, (m) => m.replace(/temperature/i, 'fever')], [/\ba temperature\b/gi, 'a fever'],
  [/\bput(?:ting)? the kettle on\b/gi, 'make some tea'],
  [/\b(?:absolutely |completely |totally |so )?(?:knackered|shattered|cream crackered)\b/gi, 'exhausted'],
  [/\b(?:absolutely |so )?gutted\b/gi, 'very disappointed'], [/\bchuffed\b/gi, 'very happy'],
  [/\b(?:chucking|tipping|bucketing|pouring|hammering|pissing) (?:it )?down\b/gi, 'raining very hard'],
  [/\b(?:pop|popping|popped|pops) (?:round|over|in|by)\b/gi, (m) => ({ p: 'come', i: 'coming', e: 'came', s: 'comes' })[/ing/i.test(m) ? 'i' : /ed/i.test(m) ? 'e' : /ps/i.test(m) ? 's' : 'p'] + ' over'],
  [/\b(?:pop|nip) (?:to|down to|out to)\b/gi, 'go to'], [/\b(?:moan|whinge)(ing|s)?\b/gi, (m, end = '') => `complain${end}`],
  [/\b(you're|are you) (?:having a laugh|pulling my leg)\b/gi, '$1 joking'], [/\b(get|be|getting|so|very|really|is|was) cross\b/gi, '$1 angry'],
  [/\ba (?=cash ?(?:machine|point)\b)/gi, 'an '], [/\bcash ?(?:machine|point)(s?)\b/gi, 'ATM$1'], [/\b(?:dozed|nodded) off\b/gi, 'fell asleep'], [/\b(split|splitting) up with\b/gi, (m, how) => (/ing/i.test(how) ? 'breaking up with' : 'broke up with')],
  [/\b(carry|bring|get|take) (the|this) shopping in\b/gi, '$1 $2 shopping bags inside'], [/\bfair enough\b/gi, "okay, I understand"],
  [/\b(?:didn't|did not|don't) catch (?:that|what)\b/gi, "didn't hear"], [/\bhang on\b/gi, 'wait'],
  [/\bput(ting)? the bins? out\b|\btak(?:e|ing) the bins? out\b/gi, (m) => (/ing/i.test(m) ? 'taking out the trash' : 'take out the trash')], [/\bbins?\b(?! (?:day|bag))/gi, 'trash'],
  [/\b(?:an arm and a leg|a fortune)\b/gi, 'a lot of money'], [/\bdriving (?:test|licence)\b/gi, "driver's license"],
  [/\b(?:off|away) sick\b/gi, 'on sick leave'], [/\bon the side\b(?=[,.]|$)/gi, 'on the counter'],
  [new RegExp(`\\bbetween (${HOUR}) and twelve\\b(?=[,.?!]|$)`, 'gi'), "between $1 o'clock and noon"],
  [/\b((?:named|called) (?:her|him|it|the baby) [A-Z]\w+),? after (?=(?:her|his|my|our|their|your)\b)/g, '$1, like '],
  [/(\b(?:can|could|will) you (?:please )?|^|[.,!?] *)turn (?:it|that|this) down\b/gi, '$1turn the sound down'],
  [/\b(?:it|the (?:phone|line|number))('s| is| has| was)( been)? engaged\b(?! to)/gi, 'the phone line$1$2 busy'],
  [/^(come on|right|okay|ok|now),? bed\b/i, '$1, go to bed'], [/^no way(?=[.!?])/i, "I don't believe it"],
  [/\bfor ages\b/gi, 'for a long time'], [/\bages ago\b/gi, 'a long time ago'], [/\bloads of\b/gi, 'a lot of'],
  [/\b(?:do|doing|did) the hoovering\b|\bhoover(?:ing|ed)?\b/gi, (m) => (/ing$/i.test(m) && !/the/.test(m) ? 'vacuuming' : /did|ed$/i.test(m) ? 'vacuumed' : 'vacuum')],
  [/\b(?:the )?washing[- ]up\b/gi, 'the dishes'], [/\blay the table\b/gi, 'set the table'], [/\bthe loo\b/gi, 'the bathroom'],
  [/\b(is|are|'s|'re|was|were) (?:being )?(?:a )?(?:right )?naughty\b/gi, '$1 being bad'], [/\b(?:really |a bit |well )?peckish\b/gi, 'a little hungry'],
  [/\bcheers\b(?=[,.]? (?:mate|for|love)|[,.]?$)/gi, 'thanks'], [/,? (?:mate|love)(?=[.?!]*$)/gi, ''], [/\bquid\b/gi, 'pounds'], [/\bhalf[- ]term\b/gi, 'the school holidays'],
  [/\bA&E\b/g, 'the emergency room'], [/\bGP\b/g, 'doctor'], [/\bmy (?:phone|mobile)'?s? (?:is |has )?(?:died|dead)\b/gi, 'my phone has no battery left'],
  [/\b(I'm|I am|we're) (?:so |really )?(?:stuffed|full)\b/gi, (m, who) => (/^we/i.test(who) ? "we can't eat any more" : "I can't eat any more")],
  [/\bturn(?:s|ing|ed) (\w+|\d+)(?= (?:on|next|this|in|today|tomorrow|soon|last)\b|[.,?!]|$)/gi, (m, n) => (/^(?:one|two|three|four|five|six|seven|eight|nine|ten|\w+teen|\w+ty|\d+)$/i.test(n) ? `${/ed/i.test(m) ? 'had their' : 'going to be'} ${n}${/ed/i.test(m) ? ' birthday' : ' years old'}` : m)],
];
const YOU = /\b(?:you|your|yours|yourself|you'\w+)\b/i;
const MANY = /\b(?:guys|kids|children|boys|girls|everyone|everybody|folks|lads|ladies|gentlemen|yourselves|each other|one another|you (?:two|three|four|all|lot|both)|(?:all|both|two|some|any) of you)\b/i;
const POLITE = /\b(?:sir|madam|ma'am|mr|mrs|miss|ms|doctor|dr|professor|excuse me)\b/i;
const VOUS = /(?:^|[^\p{L}])(?:vous|votre|vos|\p{L}{2,}ez)(?![\p{L}])/iu;
const NOT_VOUS = /(?:^|[^\p{L}])(?:assez|chez|nez|rez|rendez-vous)(?![\p{L}])/giu;
const speaksVous = (french) => VOUS.test(french.replace(NOT_VOUS, ' ')) && !/s'il vous plaît/i.test(french);
// Sent before a line so that the translator hears a friend, and taken off again.
const FRIEND = 'My darling, ';
const FRIEND_FRENCH = /^(?:mon (?:chéri|amour|ange)|ma (?:chérie|puce))\s*[,.!]\s*/iu;

const AFTER_FRENCH = swap([
  ['fin de semaine', 'week-end'], ['courriel', 'mail'], ['grand-mère(?=,| ne| n\'| est| a | va| vient)', 'mamie'], ['grand-père(?=,| ne| n\'| est| a | va| vient)', 'papi'],
  ['puis-je', 'je peux'], ['quand (\\p{L}+)-tu(?= ?\\?)', 'tu $1 quand'], ['où (\\p{L}+)-tu(?= ?\\?)', 'tu $1 où'], ["n'est-ce pas", 'non'], ['ne pas être dérangé (?:de|pour)', 'ne pas avoir envie de'],
  ['test de conduite', 'permis'], ['permis de conduire', 'permis'], ['réfrigérateur', 'frigo'], ['téléphone (?:portable|cellulaire)', 'portable'], ['chauffer la bouilloire', "faire chauffer de l'eau"],
  ['la propriété perdue', 'les objets trouvés'], ['poser la table', 'mettre la table'], ['gémir', 'râler'], ['appartement', 'appart'], ['ok|okay', "d'accord"],
]);
const MILD_FRENCH = swap([['merde|putain', 'mince'], ['foiré', 'raté'], ['foutu', 'fichu'], ['foutue', 'fichue'], ['bordel', 'bazar'], ['conneries', 'bêtises'], ['connerie', 'bêtise']]);
// "On a plus de café" can also mean there is more of it.
const NONE_LEFT = /\b(?:no|none|not|run out|ran out|out of|\w+n't)\b/i;
const NO_MORE = swap([["on a plus(?= de | d'| rien)", "on n'a plus"], ["il y a plus(?= de | d'| rien| personne)", "il n'y a plus"], ['(je|tu|il|elle|on|ils|elles) (peux|peut|peuvent) plus', '$1 ne $2 plus']]);
const SWORE = /\b(?:fuck\w*|shit\w*|bitch\w*|bullshit|arse\w*|ass|asshole|crap|bastards?|piss\w*)\b/i;

export function plainForFrench(english) {
  // "you guys" and "kids" are kept: they are what tells vous from tu.
  return mend(plainEnglish(mend(english.replace(/’/g, "'"), BEFORE_FRENCH, english), false), BEFORE_FRENCH, english);
}

// One heard line of English -> French as a family speaks it.
export async function englishToFrench(english, translate) {
  const french = [];
  let many = MANY.test(english);
  const polite = POLITE.test(english);
  const cut = breaksOff(english, 'en');
  const parts = englishSentences(tidy(plainForFrench(english)));
  for (const [i, part] of parts.entries()) {
    const said = tidy(part.replace(/([^.])\.$/, '$1'));
    if (!/[\p{L}\d]/u.test(said)) continue;
    many ||= MANY.test(said);
    let out = await bothHalves(said, translate);
    // To one person at home it is "tu".
    if (!many && !polite && speaksVous(out)) {
      const friend = await translate(FRIEND + (/^(?:I\b|I')/.test(said) ? said : said.charAt(0).toLowerCase() + said.slice(1)));
      const rest = friend.replace(FRIEND_FRENCH, '');
      if (rest !== friend && !speaksVous(rest)) out = capital(rest);
    }
    if (!many && !polite && /(?:^|[^\p{L}])(?:tu|te|toi|ton|ta|tes)(?![\p{L}])|(?:^|[^\p{L}])t'/iu.test(out)) out = out.replace(/(s'il) vous (plaît)/gi, '$1 te $2');
    out = change(readable(out).replace(/^- ?/, ''), AFTER_FRENCH);
    if (NONE_LEFT.test(said)) out = change(out, NO_MORE);
    if (!SWORE.test(english)) out = change(out, MILD_FRENCH);
    if (/\b(?:each other|one another)\b/i.test(said)) out = out.replace(/\btu te connais\b/gi, (m) => (m[0] === 'T' ? 'Vous vous connaissez' : 'vous vous connaissez'));
    if (cut && i === parts.length - 1) out = open(out).replace(/ ça$/, (all) => (/that\W*$/i.test(said) ? ' que' : all)); // "I told him that"
    french.push(spaced(keepNames(english, out)));
  }
  return french.join(' ').trim();
}
