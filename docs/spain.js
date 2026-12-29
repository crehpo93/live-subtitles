// Makes the translator's Spanish sound like Spain, and a little like Aragón.
//
// 1. Speaking to several people. The translator says "ustedes", which in Spain is
//    only formal. Asked about one person it reliably says "tú", so plural English
//    ("you guys") is translated as one "you" and then turned into "vosotros" here.
// 2. "I went this morning" is "he ido esta mañana" in Spain, not "fui".
// 3. Words: zumo, not jugo; gambas, not camarones.
// 4. Aragón: the -ico ending and a few everyday words. See ARAGON below.

// ---------- English, before translation ----------

const CALLS = {
  guys: 'chicos', boys: 'chicos', girls: 'chicas', kids: 'niños', children: 'niños', folks: 'amigos',
  everyone: 'todos', everybody: 'todos', ladies: 'señoras', gentlemen: 'señores', 'ladies and gentlemen': 'señoras y señores',
};
const CALL = Object.keys(CALLS).sort((a, b) => b.length - a.length).join('|');
const PLURAL_YOU = /\b(you)(?:(?: two| three| four| all| both)(?! (?:of (?:the|my|his|her|our|their|them)|the|day|night|week|right|about|over|alone|morning|years?|days?|hours?|weeks?|months?|times?|minutes?|more|\w+s)\b)| guys| lot| kids| boys| girls| folks)\b/gi;
const EACH_OF_YOU = /\b(?:all|both|the two|two|some|any|none) of you(?: guys| two| all)?\b/gi;
const START_CALL = new RegExp(`^((?:hey|hi|hello|okay|ok|well|so|alright|right|come on|listen|look|sorry|thanks|thank you|bye|goodbye|good morning|good night|goodnight|welcome),? )?(${CALL})(?:,|(?=[.!?]?$)| (?=(?:are|do|did|have|can|could|will|would|what|where|when|how|why|who|let's|come|go|sit|put|stop|wait|look|listen|be|don't|please|hurry|get|take|wash|eat|say)\\b)) ?`, 'i');
const END_CALL = new RegExp(`(^|[\\w']+)(,? )(${CALL})([.!?]*)$`, 'i');
const NOT_A_CALL = /^(?:the|these|those|two|three|four|my|your|his|her|our|their|other|nice|some|good|bad|of|with|for|and|all|young|many|several|few|to|from|by|like|love|about|no|any|more|most|little|small|big|old|new|have|had|has|see|saw|know|knew|need|want|tell|told|ask|asked|invite|invited|is|are|was|were|almost|not|than|as|on|at|in|call|called|help|meet|met|thank)$/i;

// { text: what to translate, plural: several people are spoken to,
//   before, greeted, after: how they are called, and where that goes }
export function readSpeech(english, pluralSoFar = false) {
  let text = english;
  let plural = pluralSoFar;
  let before = '';
  let greeted = '';
  let after = '';
  text = text.replace(START_CALL, (_, hello = '', who) => {
    plural = true;
    if (hello) greeted = CALLS[who.toLowerCase()];
    else before = CALLS[who.toLowerCase()];
    return hello.replace(/,? $/, ', ');
  }).replace(/, *(?=[.!?]?$)/, '');
  text = text.replace(END_CALL, (all, word, gap, who, end) => {
    if (!word || (NOT_A_CALL.test(word) && !gap.includes(',')) || /^you$/i.test(word)) return all;
    plural = true;
    after ||= CALLS[who.toLowerCase()];
    return word + end;
  });
  text = text.replace(EACH_OF_YOU, () => { plural = true; return 'you'; });
  text = text.replace(PLURAL_YOU, (_, you) => { plural = true; return you; }).replace(/,? you([.!]?)$/i, (all, end, at) => (/^(?:come|go|sit|stop|wait|look|listen|be|hurry|get|shut|calm|eat)\b/i.test(text) && plural && !pluralSoFar ? end : all));
  const named = text !== english; // "you guys", not just "you" again
  text = text.trim();
  if (!/\w/.test(text)) text = '';
  return { text: recentPast(text.charAt(0).toUpperCase() + text.slice(1)), plural, named, before, greeted, after };
}

const PARTICIPLES = {};
for (const pair of `went:gone ate:eaten saw:seen did:done got:got had:had made:made took:taken came:come gave:given told:told said:said
 bought:bought found:found lost:lost left:left slept:slept woke:woken drank:drunk drove:driven ran:run wrote:written read:read heard:heard
 spoke:spoken met:met broke:broken fell:fallen forgot:forgotten paid:paid sent:sent brought:brought thought:thought felt:felt put:put
 cut:cut sold:sold won:won wore:worn began:begun started:started finished:finished called:called cooked:cooked cleaned:cleaned worked:worked
 walked:walked talked:talked watched:watched played:played visited:visited washed:washed arrived:arrived missed:missed tried:tried
 asked:asked opened:opened closed:closed studied:studied stayed:stayed helped:helped rained:rained learned:learned received:received`.split(/\s+/)) {
  const [past, participle] = pair.split(':');
  PARTICIPLES[past] = participle;
}
const PAST = new RegExp(`\\b(I|you|we|they|he|she|it|(?:my|your|his|her|our|the) \\w+|grandma|grandpa|mom|mum|dad) (${Object.keys(PARTICIPLES).join('|')})\\b(?! to\\b(?= (?:be|go|do)\\b))`, 'gi');

function recentPast(text) {
  if (!/\b(?:today|this (?:morning|afternoon|week|month|year)|tonight|this evening)\b/i.test(text) || /\b(?:when|while|if|yesterday|last|ago)\b/i.test(text)) return text;
  return text
    .replace(/\bdid (you|he|she|they|we|I) (\w+)\b/gi, (all, who, verb) => {
      const past = Object.entries(BASES).find(([, base]) => base === verb.toLowerCase())?.[0] || (PARTICIPLES[verb + 'ed'] && verb + 'ed');
      return past ? `${/^(?:he|she)$/i.test(who) ? 'has' : 'have'} ${who} ${PARTICIPLES[past]}` : all;
    })
    .replace(PAST, (_, who, past) => `${who} ${/^(?:I|you|we|they)$|(?:[^s]s|children|people|men|women)$/i.test(who) ? 'have' : 'has'} ${PARTICIPLES[past.toLowerCase()]}`)
    .replace(/^h/, 'H');
}
const BASES = {
  went: 'go', ate: 'eat', saw: 'see', did: 'do', got: 'get', had: 'have', made: 'make', took: 'take', came: 'come', gave: 'give', told: 'tell',
  said: 'say', bought: 'buy', found: 'find', lost: 'lose', left: 'leave', slept: 'sleep', drank: 'drink', drove: 'drive', ran: 'run',
  heard: 'hear', spoke: 'speak', met: 'meet', paid: 'pay', sent: 'send', brought: 'bring', wore: 'wear', won: 'win', sold: 'sell',
};

// "Have you eaten yet?" comes back as "¿Ya comiste?"; in Spain it is "¿Ya has comido?".
const DONE = { hiciste: 'hecho', viste: 'visto', dijiste: 'dicho', escribiste: 'escrito', pusiste: 'puesto', volviste: 'vuelto', abriste: 'abierto', rompiste: 'roto', trajiste: 'traído', fuiste: 'ido', leíste: 'leído', oíste: 'oído', estuviste: 'estado', tuviste: 'tenido', pudiste: 'podido', viniste: 'venido', diste: 'dado', dormiste: 'dormido', resolviste: 'resuelto', cubriste: 'cubierto', descubriste: 'descubierto' };
function haveDone(spanish, english) {
  if (!/\bhave you\b/i.test(english)) return spanish;
  return spanish.replace(/\p{L}+/gu, (word) => {
    const w = word.toLowerCase();
    if (!/[aií]ste$/.test(w) || /^(?:triste|chiste|existe|este)$/.test(w)) return word;
    return like(word, `has ${DONE[w] || w.replace(/aste$/, 'ado').replace(/iste$/, 'ido')}`);
  });
}

// ---------- tú -> vosotros ----------

const AR = `hablar llamar mirar tomar trabajar necesitar llevar dejar llegar pasar quedar esperar buscar entrar escuchar ayudar comprar preparar
 terminar acabar usar tratar ganar pagar cenar desayunar cocinar lavar limpiar bailar cantar nadar duchar viajar visitar preguntar contestar
 estudiar enseñar olvidar cambiar descansar levantar quitar parar tirar cortar bañar callar calmar relajar preocupar quejar
 casar enfadar gritar intentar gustar importar molestar echar sacar tocar apagar bajar guardar cuidar disfrutar invitar regresar
 reservar revisar planear sonar:ue arreglar aparcar mandar enviar firmar ahorrar gastar girar doblar caminar andar descargar cargar
 marchar asustar equivocar imaginar odiar amar desear soportar aguantar considerar evitar mejorar montar saltar ocupar presentar practicar
 felicitar alegrar enterar fijar animar apuntar abrazar besar alquilar charlar cruzar dibujar pintar entregar explicar faltar
 fumar grabar lograr madurar notar observar participar pegar probar:ue contar:ue encontrar:ue recordar:ue acordar:ue costar:ue mostrar:ue
 volar:ue acostar:ue almorzar:ue soñar:ue jugar:ue pensar:ie cerrar:ie empezar:ie comenzar:ie sentar:ie despertar:ie calentar:ie
 recomendar:ie negar:ie fregar:ie regar:ie merendar:ie confesar:ie apretar:ie tentar:ie atravesar:ie`;
const ER = `comer beber correr leer creer deber vender aprender comprender meter romper prometer responder coger proteger esconder parecer conocer
 merecer agradecer ofrecer aparecer crecer toser temer barrer recoger escoger saber ver poner traer hacer caer caber valer suponer
 poder:ue volver:ue mover:ue doler:ue devolver:ue resolver:ue llover:ue morder:ue envolver:ue querer:ie perder:ie entender:ie encender:ie
 tener:ie defender:ie atender:ie tender:ie`;
const IR = `vivir abrir escribir subir recibir decidir descubrir compartir permitir sufrir discutir asistir existir insistir cubrir partir salir
 conducir traducir unir añadir aburrir interrumpir dormir:ue morir:ue sentir:ie mentir:ie preferir:ie divertir:ie sugerir:ie convertir:ie
 arrepentir:ie referir:ie hervir:ie venir:ie pedir:i servir:i vestir:i repetir:i seguir:i conseguir:i elegir:i despedir:i medir:i decir:i
 reír:i freír:i corregir:i perseguir:i`;

const strip = (s) => s.replace(/[áéíóú]/g, (c) => 'aeiou'['áéíóú'.indexOf(c)]);
export const VERBS = new Set();   // infinitives, without accents
export const FORMS = new Map();   // tú form -> vosotros form
const ORDERS = new Map();  // tú command, without accents -> vosotros command

function bend(stem, change) {
  if (!change) return stem;
  const from = { ie: /e(?=[^aeiou]*$)/, ue: /[ou](?=[^aeiou]*$)/, i: /e(?=[^aeiou]*$)/ }[change];
  return stem.replace(from, change);
}

for (const [list, ending] of [[AR, 'ar'], [ER, 'er'], [IR, 'ir']]) {
  for (const entry of list.trim().split(/\s+/)) {
    const [name, change] = entry.split(':');
    const verb = strip(name);
    const stem = verb.slice(0, -2);
    VERBS.add(verb);
    const bent = verb === 'jugar' ? 'jueg' : bend(stem, change);
    const put = (a, b) => { if (!FORMS.has(a)) FORMS.set(a, b); };
    if (ending === 'ar') {
      const soft = (s) => s.replace(/c$/, 'qu').replace(/g$/, 'gu').replace(/z$/, 'c');
      put(bent + 'as', stem + 'áis');
      put(soft(bent) + 'es', soft(stem) + 'éis');
      put(stem + 'abas', stem + 'abais');
      put(stem + 'aras', stem + 'arais');
      ORDERS.set(bent + 'a', stem + 'ad');
    } else {
      const soft = (s) => (/[aeiour]c$/.test(s) ? s.replace(/c$/, 'zc') : s.replace(/gu$/, 'g').replace(/g$/, (g, at, all) => (/gu$/.test(stem) ? 'g' : 'j')));
      put(bent + 'es', stem + (ending === 'er' ? 'éis' : 'ís'));
      const weak = ending === 'ir' && change ? stem.replace(/o(?=[^aeiou]*$)/, 'u').replace(/e(?=[^aeiou]*$)/, 'i') : stem;
      put(soft(bent) + 'as', soft(weak) + 'áis');
      put(stem + 'ías', stem + 'íais');
      ORDERS.set(bent + 'e', stem + (ending === 'er' ? 'ed' : 'id'));
    }
    put(verb + 'ías', verb + 'íais');
  }
}

for (const pair of `eres:sois estás:estáis has:habéis vas:vais das:dais ves:veis tienes:tenéis vienes:venís haces:hacéis dices:decís oyes:oís
 sigues:seguís consigues:conseguís eliges:elegís ríes:reís hueles:oléis vistes:vestís
 seas:seáis estés:estéis hayas:hayáis vayas:vayáis des:deis tengas:tengáis vengas:vengáis hagas:hagáis digas:digáis pongas:pongáis salgas:salgáis
 traigas:traigáis oigas:oigáis sepas:sepáis veas:veáis caigas:caigáis valgas:valgáis quepas:quepáis supongas:supongáis juegues:juguéis
 elijas:elijáis rías:riáis conduzcas:conduzcáis
 eras:erais ibas:ibais veías:veíais estabas:estabais dabas:dabais habías:habíais fueras:fuerais hubieras:hubierais estuvieras:estuvierais
 podrías:podríais querrías:querríais tendrías:tendríais vendrías:vendríais harías:haríais dirías:diríais pondrías:pondríais saldrías:saldríais
 sabrías:sabríais habrías:habríais serías:seríais estarías:estaríais irías:iríais darías:daríais verías:veríais`.split(/\s+/)) {
  const [one, many] = pair.split(':');
  FORMS.set(one, many);
}
for (const pair of `ven:venid ten:tened haz:haced di:decid pon:poned sal:salid se:sed ve:id oye:oid da:dad espera:esperad anda:andad rie:reid`.split(/\s+/)) {
  const [one, many] = pair.split(':');
  ORDERS.set(one, many);
}
for (const v of 'ir dar ver ser estar haber oir oler'.split(' ')) VERBS.add(v);

const DETERMINER = /^(?:el|la|los|las|un|una|unos|unas|mis|mi|tus|tu|sus|su|nuestras|nuestros|estas|esas|aquellas|muchas|pocas|algunas|todas|otras|dos|tres|cuatro|cinco|diez|de|con|sin|más|cuántas|varias|buenas)$/;
// Nouns that look like a tú verb (casas, viajes). They are verbs only after words like these.
const ALSO_NOUNS = /^(?:casas|compras|cenas|ayudas|dudas|notas|pruebas|cuentas|marcas|reservas|visitas|partes|cortes|toques|bailes|viajes|pases|cruces|cargas|firmas|faltas|marchas|preguntas|esperas|cierres|charlas|meriendas|tiras|pintas|quejas|bajas|montes|cantes|saltes|trates|jugadas|paradas|copias|lavas|regalas|gritas|sales|duchas|vueltas|pegas|besas|paras|entradas|tapas|monta|planes|caminas)$/;
const BEFORE_VERB = /^(?:|si|que|qué|cuando|cuándo|no|me|te|se|nos|lo|donde|dónde|adónde|cómo|como|tú|ya|siempre|nunca|también|mientras|aunque|y|porque|quién|cuánto|le|les)$/;
const NOT_PAST = /^(?:triste|chiste|existe|insiste|resiste|consiste|asiste|persiste|desgaste|contraste|alpiste|este|oeste|viste)$/;
const NOT_FUTURE = /^(?:atrás|detrás|demás|compás)$/;
const HER = /^(?:mano|foto|moto|radio|madre|noche|clase|llave|gente|parte|calle|leche|carne|nariz|piel|voz|mujer|suerte|muerte|sangre|tarde|fiebre|red|salud|serie|base|frase|mente|fe|paz|cruz|luz|flor|labor|sal|cárcel|imagen|hambre)s?$|(?:a|as|ción|ciones|sión|siones|dad|dades|tad|tades|tud|ces)$/;
const HIS = /^(?:día|problema|mapa|tema|programa|sistema|idioma|clima|planeta|sofá|papá|pijama|poema|drama|equipaje|peces|jueces)s?$/;
const STAY = /^(?:bien|mal|aquí|ahí|allí|en|de|a|con|sin|como|para|por|un|una|unos|unas|el|la|los|las|mi|mis|su|sus|que|lo|casa|fuera|cerca|lejos|arriba|abajo|dentro|todo|toda|nada|nunca|siempre|ya|ahora|todavía|quién|donde|cuando|entre|hasta|desde|vosotros|nuestra|nuestro|y|o|pero|si|no|menos|ni|contra|bajo|sobre|de|delante|detrás|hoy|mañana|haciendo|\w+(?:ndo|mente))$/;
const ENGLISH_ORDER = /^(?:please,? |just |so |and |now |okay,? |ok,? |well,? |hey,? |come on,? )*(?!(?:i|you|he|she|it|we|they|that|this|these|those|there|here|what|where|who|whose|which|how|why|when|is|are|am|was|were|does|did|can|could|will|would|should|may|might|must|has|had|the|a|an|my|your|his|her|our|their|if|because|nobody|no|yes|someone|everyone|everything|something|not|too|very|in|on|at|for|with|of|from|it's|i'm|he's|she's|that's|we're|they're|there's|what's|where's|who's|how's|i'll|we'll|i've|we've|let's)\b)(?!(?:do|have) (?:you|we|they|i)\b)[a-z]/i;

const like = (model, word) => (/^\p{Lu}/u.test(model) ? word.charAt(0).toUpperCase() + word.slice(1) : word);

// A command with pronouns stuck to it: llámame -> llamadme, siéntate -> sentaos.
function order(word) {
  const plain = strip(word);
  if (plain === 'vete') return 'idos';
  for (const [, verb, who = '', what = ''] of [plain.match(/^(.+?)(me|te|nos)(lo|la|los|las|le|les)?$/) || [], plain.match(/^(.+?)()(lo|la|los|las|le|les)$/) || []]) {
    const many = ORDERS.get(verb);
    if (!many) continue;
    if (who !== 'te') return accent(many, who + what);
    const base = many.slice(0, -1).replace(/i$/, 'í');
    return what ? accentLast(base) + 'os' + what : base + 'os';
  }
  return null;
}
// decid + me + lo needs a written accent: decídmelo. One pronoun does not: decidme.
const accentLast = (s) => s.replace(/([aeiou])([^aeiou]*)$/, (_, v, end) => 'áéíóú'['aeiou'.indexOf(v)] + end);
const accent = (many, pronouns) => (/^(?:me|nos)(?:lo|la|le)s?$/.test(pronouns) ? accentLast(many) : many) + pronouns;

function toVosotros(spanish, english) {
  const isOrder = ENGLISH_ORDER.test(english);
  let previous = '';
  let clauseStart = true;
  let describing = 0; // words since "sois" or "estáis"
  return spanish.replace(/(\p{L}+)|([^\p{L}\s]+)/gu, (all, word, mark) => {
    if (mark) { clauseStart = true; describing = 0; return all; }
    const w = word.toLowerCase();
    const before = previous;
    const starts = clauseStart;
    previous = w;
    clauseStart = /^(?:y|e|o|favor|pero)$/.test(w);
    const out = (() => {
      if (describing) {
        describing = /^(?:muy|tan|un|poco|ya|todavía|casi|realmente|más|bastante|demasiado|todos|lo|no)$/.test(w) && describing < 4 ? describing + 1 : 0;
        if (!describing && !STAY.test(w)) {
          if (/[^aeiou]a$/.test(w)) return w.replace(/a$/, 'os');
          if (/[oe]$/.test(w)) return w + 's';
          if (/z$/.test(w)) return w.replace(/z$/, 'ces');
          if (/[^aeiou]?[aeiou]l$/.test(w)) return w + 'es';
        }
      }
      if (w === 'te') return 'os';
      if (w === 'tú' || w === 'ti') return 'vosotros';
      if (w === 'contigo') return 'con vosotros';
      if (/^tuy[oa]s?$/.test(w)) return w.replace('tuy', 'vuestr');
      if (DETERMINER.test(before) && !/^(?:de|con|sin|más|la|lo|las|los)$/.test(before)) return null;
      if (/^(?:las|los|la)$/.test(before) && /^(?:\w*[ao]s)$/.test(w) && !FORMS.has(w)) return null;
      if (starts && isOrder && ORDERS.has(strip(w)) && !/[áéíóú]/.test(w.replace(/^sé$/, 'se'))) return ORDERS.get(strip(w)).replace(/^oid$/, 'oíd').replace(/^reid$/, 'reíd');
      if (ALSO_NOUNS.test(w) && !starts && !BEFORE_VERB.test(before)) return null;
      if (FORMS.has(w)) return FORMS.get(w);
      if (/(?:[ai])ste$/.test(w) && !NOT_PAST.test(w)) return w + 'is';
      if (/rás$/.test(w) && !NOT_FUTURE.test(w)) return w.replace(/ás$/, 'éis');
      if (/(?:ier|jer|yer)as$/.test(w) && !/^mujeras$/.test(w)) return w.replace(/as$/, 'ais');
      const joined = w.match(/^(.*(?:[aeiáéí]r|ndo))te(l[oa]s?)?$/);
      if (joined && (/ndo$/.test(joined[1]) || VERBS.has(strip(joined[1])))) return `${joined[1]}os${joined[2] || ''}`;
      if (/(?:me|te|nos|l[oae]s?)$/.test(w) && (starts ? isOrder || /[áéíóú]/.test(w) : /[áéíóú]/.test(w))) return order(w);
      return null;
    })();
    if (/^(?:sois|estáis|seáis|estéis|erais|estabais|fuisteis|seréis|estaréis|parecéis|quedáis)$/.test(out || '') || (out === 'veis' && before === 'te')) describing = 1;
    return out === null ? all : like(word, out);
  }).replace(/\b(tus?) (\p{L}+)/giu, (_, tu, noun) => {
    const her = !HIS.test(noun.toLowerCase()) && HER.test(noun.toLowerCase());
    return `${like(tu, 'vuestr')}${her ? 'a' : 'o'}${/s$/i.test(tu) ? 's' : ''} ${noun}`;
  });
}

// ---------- Words ----------

const FEMININE = { el: 'la', los: 'las', un: 'una', unos: 'unas', este: 'esta', ese: 'esa', estos: 'estas', esos: 'esas', del: 'de la', al: 'a la', algún: 'alguna', ningún: 'ninguna' };
const MASCULINE = Object.fromEntries(Object.entries(FEMININE).map(([m, f]) => [f, m]));
const regender = (word, to) => {
  const w = word.toLowerCase();
  if (to === 'f') return like(word, FEMININE[w] || (/^(?:much|poc|nuev|otr|tod|pequeñ|buen|mal|mism|vuestr|nuestr|car|frí|roj|fresc|bonit|ric|cocid|frit|negr|blanc|rot)os?$/.test(w) ? w.replace(/o(s?)$/, 'a$1') : w));
  return like(word, MASCULINE[w] || (/^(?:much|poc|nuev|otr|tod|pequeñ|buen|mal|mism|vuestr|nuestr|car|frí|roj|fresc|bonit|ric|madur|rot)as?$/.test(w) ? w.replace(/a(s?)$/, 'o$1') : w));
};

// [Latin American word, word in Spain, new gender if it changes, only when the English has this]
const WORDS = [
  ['tu tarea', 'tus deberes', '', /homework/i], ['la tarea(?! (?:es|está|era|fue))', 'los deberes', '', /homework/i], ['mi tarea', 'mis deberes', '', /homework/i],
  ['su tarea', 'sus deberes', '', /homework/i], ['tareas', 'deberes', 'm', /homework/i],
  ['clima', 'tiempo', '', /\bweather\b/i], ['lastimando', 'haciendo daño'], ['lastimaste', 'hiciste daño'], ['lastimé', 'hice daño'],
  ['hazme saber', 'dime'], ['grosero', 'maleducado'], ['grosera', 'maleducada'],
  ['exhausto', 'agotado'], ['exhausta', 'agotada'], ['exhaustos', 'agotados'], ['exhaustas', 'agotadas'],
  ['disfruta de tu comida', 'que aproveche'], ['disfruten de su comida', 'que aproveche'], ['disfrute de su comida', 'que aproveche'],
  ['pagar la mitad', 'pagar a medias', '', /each pay half/i],
  ['jugo', 'zumo'], ['durazno', 'melocotón'], ['duraznos', 'melocotones'], ['suéter', 'jersey'], ['suéteres', 'jerséis'],
  ['camarón', 'gamba', 'f'], ['camarones', 'gambas', 'f'], ['frijoles', 'judías', 'f'], ['frijol', 'judía', 'f'],
  ['apartamento', 'piso'], ['apartamentos', 'pisos'], ['departamento', 'piso', '', /apartment|flat/i],
  ['auto', 'coche'], ['autos', 'coches'], ['carro', 'coche', '', /\bcar\b/i], ['carros', 'coches', '', /\bcars\b/i],
  ['computadora', 'ordenador', 'm'], ['computadoras', 'ordenadores', 'm'], ['celular', 'móvil'], ['celulares', 'móviles'],
  ['lentes', 'gafas', 'f', /glasses/i], ['anteojos', 'gafas', 'f'], ['vasos', 'gafas', 'f', /\b(?:my|your|his|her|reading|sun)[ -]?glasses|glasses (?:on my|to (?:read|see))|wear/i],
  ['papa', 'patata', '', /potato/i], ['papas', 'patatas', '', /potato|fries|chips/i], ['banana', 'plátano', 'm'], ['bananas', 'plátanos', 'm'],
  ['maní', 'cacahuete'], ['torta', 'tarta'], ['refrigerador', 'frigorífico'], ['cobija', 'manta'], ['plomero', 'fontanero'],
  ['alberca', 'piscina'], ['elevador', 'ascensor'], ['jeans', 'vaqueros'], ['playera', 'camiseta'], ['boleto', 'billete'], ['boletos', 'billetes'],
  ['billetes', 'entradas', 'f', /ticket.*(?:show|concert|movie|game|match|play|museum|theat)|(?:show|concert|movie|game|match|museum|theat).*ticket/i],
  ['mesero', 'camarero'], ['mesera', 'camarera'], ['popote', 'pajita', 'f'], ['aretes', 'pendientes'], ['recámara', 'dormitorio', 'm'],
  ['renta', 'alquiler', 'm', /\brent\b/i], ['video', 'vídeo'], ['videos', 'vídeos'], ['estacionamiento', 'aparcamiento'], ['medias', 'calcetines', 'm', /socks/i],
  ['calcetas', 'calcetines', 'm'], ['gasolinería', 'gasolinera'], ['acá', 'aquí'], ['ahorita', 'ahora mismo'], ['lindo', 'bonito'], ['linda', 'bonita', '', /^(?!.*\blinda\b)/i],
  ['lindos', 'bonitos'], ['lindas', 'bonitas'], ['enojado', 'enfadado'], ['enojada', 'enfadada'], ['enojados', 'enfadados'], ['enojadas', 'enfadadas'],
  ['enojes', 'enfades'], ['enoja', 'enfada'], ['enojar', 'enfadar'], ['enojó', 'enfadó'], ['platicar', 'hablar'], ['manejar', 'conducir', '', /driv/i],
  ['manejando', 'conduciendo', '', /driv/i], ['manejo', 'conduzco', '', /driv/i], ['manejas', 'conduces', '', /driv/i], ['maneja', 'conduce', '', /driv/i],
  ['manejé', 'conduje', '', /dr[io]v/i], ['manejó', 'condujo', '', /dr[io]v/i], ['estacionar', 'aparcar'], ['estaciona', 'aparca'], ['estacioné', 'aparqué'],
  ['estacionaste', 'aparcaste'], ['estacionas', 'aparcas'], ['estacionó', 'aparcó'], ['estacionado', 'aparcado'], ['estaciono', 'aparco'],
  ['rentar', 'alquilar'], ['rentamos', 'alquilamos'], ['renté', 'alquilé'], ['apúrate', 'date prisa'], ['apurarse', 'darse prisa'], ['apurarnos', 'darnos prisa'],
  ['extraño', 'echo de menos', '', /\bmiss\b/i], ['extrañas', 'echas de menos', '', /\bmiss/i], ['extraña', 'echa de menos', '', /\bmiss/i],
  ['extrañé', 'eché de menos', '', /\bmiss/i], ['extrañamos', 'echamos de menos', '', /\bmiss/i], ['extrañar', 'echar de menos', '', /\bmiss/i],
  ['extrañaré', 'echaré de menos', '', /\bmiss/i], ['extrañado', 'echado de menos', '', /\bmiss/i],
  ['una patada de penalti', 'un penalti', 'm'], ['patada de penalti', 'penalti', 'm'],
  ['te ves bien', 'tienes buena cara', '', /\blook (?:well|good|great)\b/i],
  ['es una oferta', 'está de oferta', '', /\bon offer\b/i], ['la punta de mi lengua', 'la punta de la lengua'],
  ['a salvo a casa', 'bien a casa'],
  ['patata cocida', 'patata asada', '', /\b(?:baked|jacket) potato/i], ['patatas cocidas', 'patatas asadas', '', /\b(?:baked|jacket) potato/i],
  ['recolectores de basura', 'basureros'], ['hombres de la basura', 'basureros'],
  ['teníamos', 'comimos', '', /\bhad (?:fish|chips|pizza|a curry|a takeaway|burgers?|sandwiches|a barbecue|a picnic)\b/i], ['tuvimos', 'comimos', '', /\bhad (?:fish|chips|pizza|a curry|a takeaway|burgers?|sandwiches)\b/i],
  ['dulces', 'chuches', 'f', /\bsweets\b/i],
  ['disfrutad de la comida', 'que aproveche', '', /\benjoy your meal\b/i], ['disfruta de la comida', 'que aproveche', '', /\benjoy your meal\b/i], ['un moqueo en la nariz', 'mocos'],
  ['qué gran gol', 'qué golazo'], ['falló en la inspección', 'no pasó la ITV', '', /\bvehicle inspection\b/i], ['la inspección del vehículo', 'la ITV', '', /\bvehicle inspection\b/i], ['su inspección de vehículos', 'la ITV', '', /\bvehicle inspection\b/i], ['inspección de vehículos', 'ITV', '', /\bvehicle inspection\b/i],
  ['si te comportas', 'si te portas bien', '', /\bif you behave\b/i], ['si os comportáis', 'si os portáis bien', '', /\bif you behave\b/i],
  ['un gran beso', 'un beso muy fuerte'],
  ['nada serio', 'nada grave'],
  ['Es la reunión de padres', 'Hay reunión de padres'],
  ['Tú cuelga primero', 'Cuelga tú primero'],
  ['la patada del penalti', 'el penalti'],
  ['osito de tejo', 'osito de peluche'],
  ['mi tejo', 'mi osito'],
  ['no dio el penalti', 'no pitó el penalti'],
  ['Nos están relegando', 'Vamos a descender'],
  ['Pon el balón en la tele', 'Pon el fútbol en la tele'],
  ['Son los mejores de la liga', 'Van primeros en la liga'],
  ['firmar un delantero', 'fichar a un delantero'],
  ['Acabamos de ganar en el último minuto', 'Ganamos por los pelos en el último minuto'],
  ['la papelera azul', 'el contenedor azul'],
  ['la papelera amarilla', 'el contenedor amarillo'],
  ['la papelera verde', 'el contenedor verde'],
  ['Yo termino trabajando', 'Salgo de trabajar'],
  ['termino trabajando', 'salgo de trabajar'],
  ['Cuidado, hace mucho calor', 'Cuidado, que quema'],
  ['¿Quién quiere un segundo?', '¿Quién quiere repetir?'],
  ['La señorita nos', 'La profe nos'],
  ['la mejor marca en', 'la mejor nota en'],
  ['mi permiso para el viaje escolar', 'la autorización para la excursión'],
  ['permiso para el viaje escolar', 'autorización para la excursión'],
  ['el viaje escolar', 'la excursión'],
  ['nuestros informes', 'las notas'],
  ['pasé todos mis temas', 'aprobé todas las asignaturas'],
  ['he pasado todos mis temas', 'he aprobado todas las asignaturas'],
  ['aprobado todos mis temas', 'aprobado todas las asignaturas'],
  ['está un poco húmedo', 'hace un poco de bochorno'],
  ['algunos periodos soleados', 'algunos ratos de sol'],
  ['El tiempo es agradable otra vez', 'Vuelve a hacer buen tiempo'],
  ['una actualización gratis', 'una mejora de categoría gratis'],
  ['lo traerán a la casa', 'me lo traerán a casa'],
  ['Son dos por uno', 'Hay dos por uno'],
  ['recoger algunas cosas para cenar', 'comprar algunas cosas para cenar'],
  ['Concierte una cita', 'Pide cita'],
  ['concierte una cita', 'pide cita'],
  ['la nariz bloqueada', 'la nariz tapada'],
  ['resfriado muy grave', 'catarro muy fuerte'],
  ['mosquito me ha mordido', 'mosquito me ha picado'],
  ['una operación en la rodilla', 'operarse de la rodilla'],
  ['una operación en la cadera', 'operarse de la cadera'],
  ['la sala de emergencias', 'urgencias'],
  ['sala de emergencias', 'urgencias'],
  ['para la presión arterial', 'para la tensión'],
  ['para la presión', 'para la tensión'],
  ['ha mordido un mosquito', 'ha picado un mosquito'],
  ['a los niños a la escuela', 'a los niños al colegio'],
  ['muy malo todo el día', 'muy travieso todo el día'],
  ['muy mala todo el día', 'muy traviesa todo el día'],
  ['gran beso', 'un beso muy fuerte'],
  ['la última noche del año', 'Nochevieja'], ['un poco demasiado cocidas', 'demasiado hechas'], ['un poco demasiado cocidos', 'demasiado hechos'],
  ['el almuerzo del domingo', 'la comida del domingo'], ['almuerzo del domingo', 'comida del domingo'],
  ['Siéntanse como en casa', 'Sentíos como en casa'], ['siéntanse como en casa', 'sentíos como en casa'], ['Siéntase como en casa', 'Siéntete como en casa'],
  ['al festival Pilar', 'a las fiestas del Pilar'], ['el festival Pilar', 'las fiestas del Pilar'], ['festival Pilar', 'fiestas del Pilar'],
  ['el festival de Pilar', 'las fiestas del Pilar'], ['festival de Pilar', 'fiestas del Pilar'], ['el festival del Pilar', 'las fiestas del Pilar'],
  ['ternaco', 'ternasco'], ['jamon', 'jamón'], ['turron', 'turrón'], ['albarracin', 'Albarracín'], ['monzon', 'Monzón'], ['alcaniz', 'Alcañiz'], ['ainsa', 'Aínsa'], ['verdadero Zaragoza', 'Real Zaragoza'],
  ['corte de ingles', 'Corte Inglés'], ['corte ingles', 'Corte Inglés'],
  ['tomemos una siesta', 'echemos una siesta'], ['tomar una siesta', 'echar una siesta'], ['tomo una siesta', 'echo una siesta'],
  ['el desfile de los tres reyes', 'la cabalgata de Reyes'], ['desfile de los tres reyes', 'cabalgata de Reyes'], ['desfile de los reyes magos', 'cabalgata de Reyes'],
  ['a Calanda', 'de Calanda', '', /\bfrom Calanda\b/i],
  ['ponle agua', 'pon agua', '', /\bwater on for tea\b/i],
  ['con muy buenas marcas', 'con muy buena nota'], ['con muy buenas notas', 'con muy buena nota'], ['con una gran marca', 'con muy buena nota'],
  ['examen de conducir', 'examen del carné', '', /\bdriving test\b/i],
  ['tu foto está congelada', 'se te ha congelado la imagen', '', /\bpicture has frozen\b/i], ['pareces saludable', 'tienes buena cara'],
  ['la plataforma correcta', 'el andén correcto', '', /\bplatform\b/i], ['la plataforma', 'el andén', '', /\bplatform\b/i], ['plataforma', 'andén', '', /\bplatform\b/i], ['esta el andén', 'este el andén'], ['esta es el andén', 'este es el andén'],
  ['limpia la mesa', 'recoge la mesa', '', /\bclear the table\b/i], ['limpiar la mesa', 'recoger la mesa', '', /\bclear the table\b/i],
  ['se está dentando', 'está echando los dientes', '', /\bteething\b/i],
  ['se está de dientes', 'está echando los dientes', '', /\bteething\b/i],
  ['está dentando', 'está echando los dientes', '', /\bteething\b/i],
  ['está de dientes', 'está echando los dientes', '', /\bteething\b/i],
  ['dentando', 'echando los dientes', '', /\bteething\b/i],
];

const RIDE = '(?=(?: (?:el|un|la|otro|ese|este|nuestro|mi))?(?: (?:primer|segundo|tercer|último|próximo|siguiente|mismo|otro))? (?:autobús|bus|tren|metro|taxi|tranvía|avión|vuelo)\\b)';
const TAKE = { tomar: 'coger', tomo: 'cojo', tomas: 'coges', toma: 'coge', toman: 'cogen', tomé: 'cogí', tomaste: 'cogiste', tomó: 'cogió', tomaron: 'cogieron', tomado: 'cogido', tomando: 'cogiendo', tomaré: 'cogeré', tomaremos: 'cogeremos', tome: 'coja', tomáis: 'cogéis', tomasteis: 'cogisteis', tomad: 'coged' };

// ---------- Aragón ----------
// Change or remove lines here to make the Spanish more or less Aragonese.
// [Spanish found, what to write, only when the English has this]

const SMALL = 'moment|rat|bes|perr|gat|cas|pequeñ|chiqu|regal|troc|pedac|cafec|vas|hij|herman|niñ|abrac|animal|solec|cervec|jovenc|pobrec|tont|calent|fresqu|cerqu|tempran|despac|bocad|guap|pueblec|viejec|poqu';
const ARAGON = [
  ['un poco(?! (?:más|menos|de)(?!\\p{L}))', 'un poquico', /\b(?:little|tiny|wee) bit\b/i],
  [`(${SMALL})it(o|a|os|as)`, '$1ic$2'],
  ['abuel(a|o)', 'yay$1', /\b(?:grandma|grandpa|granny|granddad|nana|gramps)\b/i],
  ['abuelit(a|o)', 'yay$1'],
  ['cubo(s?)', 'pozal$1', /\bbucket\b/i], ['pozals', 'pozales'],
  ['resbal(a|o|as|an|ar|ó|aste|ando|ado|áis|asteis|ad|arte|aros|arse)', 'esbariz$1', /\bslip/i],
  ['resbal(é|e|es|éis|en)', 'esbaric$1', /\bslip/i],
  ['goloso(s?)', 'laminero$1'], ['golosa(s?)', 'laminera$1'],
].map(([find, put, only]) => [wholeWord(find), put, only]);

// \b does not understand accents, so words are found by what surrounds them.
function wholeWord(source) { return new RegExp(`(^|[^\\p{L}])(${source})(?!\\p{L})`, 'giu'); }

const SWAPS = WORDS.map(([from, to, gender, only]) =>
  [new RegExp(`(^|[^\\p{L}])((?:\\p{L}+ ){0,2})(${from})(?!\\p{L})( \\p{L}+)?`, 'giu'), to, gender, only]);
const TAKING = new RegExp(`(^|[^\\p{L}])(${Object.keys(TAKE).join('|')}|tomamos)${RIDE}`, 'giu');

// Does this Spanish already speak to several people the way Spain does?
const SEVERAL = /(^|[^\p{L}])(?:os|vosotr[oa]s|vuestr[oa]s?|sois|vais|dais|veis|\p{L}+(?:áis|éis|ís|abais|íais|arais|erais|isteis|asteis)|(?:\p{L}{2,})(?:aos|eos|íos)|(?:ven|ten|hac|pon|sal|dec|o|s|com|beb|escrib|abr|sub)(?:id|ed|íd)(?:me|nos|lo|la|le)?|(?:mir|esper|escuch|par|call|pas|and|dej|entr|llam|ayud|tom|cuid|prob|mand)ad(?:me|nos|lo|la|le)?)(?!\p{L})/iu;
const NOT_SEVERAL = /^(?:país|anís|maíz|parís|raíz|caos|seis)$/i;
export function toSeveral(spanish) {
  if (/(^|[^\p{L}])(?:ustedes|sus)(?!\p{L})/iu.test(spanish)) return false;
  return (spanish.match(/\p{L}+/gu) || []).some((w) => !NOT_SEVERAL.test(w) && SEVERAL.test(w));
}

// `said` is what readSpeech returned for the sentence this Spanish came from.
export function likeSpain(spanish, said) {
  const english = said.text;
  let t = spanish;
  if (/^(?:okay|ok|alright|all right)\b/i.test(english)) t = t.replace(/^(?:de acuerdo|está bien|muy bien|bien|bueno|ok|okay|vale)(?=[,.!]|$)/i, 'Vale');
  for (const [find, to, gender, only] of SWAPS) {
    if (only && !only.test(english)) continue;
    t = t.replace(find, (_, gap, before, word, next = '') => {
      const match = (text) => (gender ? text.replace(/\p{L}+/gu, (w) => regender(w, gender)) : text);
      return gap + match(before) + like(word, to) + match(next);
    });
  }
  t = t.replace(TAKING, (_, gap, verb) =>
    gap + like(verb, TAKE[verb.toLowerCase()] || (/\b(?:took|taken)\b/i.test(english) ? 'cogimos' : 'cogemos')));
  t = haveDone(t, english);
  if (said.plural) t = toVosotros(t, english);
  for (const [find, put, only] of ARAGON) {
    if (!only || only.test(english)) t = t.replace(find, (_, gap, word, one, two) => gap + like(word, put.replace('$1', one).replace('$2', two)));
  }
  return callThem(t, said);
}
function callThem(t, { before, greeted, after }) {
  const name = (w) => w.charAt(0).toUpperCase() + w.slice(1);
  if (greeted) {
    const toAll = greeted === 'todos' && /^(?:hola|gracias|buenos días|buenas (?:tardes|noches)|adiós)(?!\p{L})/iu.test(t);
    const [first] = t.match(/^[^,.!?]+/) || [''];
    t = `${first}${toAll ? ' a' : ','} ${greeted}${t.slice(first.length)}`;
  }
  if (before) t = t ? `${name(before)}, ${/^[¿¡]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)}` : `${name(before)}.`;
  // ¿Venís?, chicos -> ¿Venís, chicos?
  if (after) t = t ? t.replace(/([.?!…]*)$/, (_, end) => `, ${after}${end}`) : `${name(after)}.`;
  return t;
}
