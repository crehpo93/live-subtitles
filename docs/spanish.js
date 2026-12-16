// Spanish as it is spoken in Spain, and in Aragón, made plain for the
// Spanish-to-English translator, which learnt from written Spanish.
// No lookbehind in these expressions: Safari before 16.4 cannot read it.

const L = '\\p{L}';
// A whole word: \b does not understand accents.
const word = (source, flags = 'giu') => new RegExp(`(^|[^${L}])(?:${source})(?![${L}])`, flags);

// Spoken numbers, times and prices become digits: the translator gets those right
// ("las tres menos cuarto" came out as "quarter past three").
const UNITS = ['cero', 'una|uno|un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno|veintiuna|veintiún', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const TENS = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const HUNDREDS = { cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900 };
const UNIT = UNITS.join('|');
const BELOW_100 = `(?:(?:${Object.keys(TENS).join('|')})(?: y (?:${UNITS.slice(1, 10).join('|')}))?|${UNIT})`;
const NUMBER = `(?:(?:${Object.keys(HUNDREDS).join('|')})(?: ${BELOW_100})?|${BELOW_100})`;
function toNumber(words) {
  let n = 0;
  for (const w of words.toLowerCase().split(' ')) {
    if (w === 'y') continue;
    if (w in HUNDREDS) n += HUNDREDS[w];
    else if (w in TENS) n += TENS[w];
    else n += UNITS.findIndex((u) => u.split('|').includes(w));
  }
  return n;
}
const MINUTES = { cuarto: 15, media: 30 };
const minutesOf = (w) => (w.toLowerCase() in MINUTES ? MINUTES[w.toLowerCase()] : toNumber(w));
const clock = (h, m) => `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}`;

const RULES = [
  [word(`(la|las) (${UNITS.slice(1, 13).join('|')}) (y|menos) (cuarto|media|${BELOW_100})`), (m, gap, the, hour, how, mins) => {
    const h = toNumber(hour); const n = minutesOf(mins);
    if (n >= 60 || (how.toLowerCase() === 'menos' && n > 30)) return m;
    const time = how.toLowerCase() === 'y' ? clock(h, n) : clock(h - 1, 60 - n);
    return gap + (/^1:/.test(time) ? the.replace(/s$/i, '') : the.replace(/^(l)a$/i, '$1as')) + ' ' + time;
  }],
  [/(^|[^\p{L}])(es|son) (la|las) (\d+:\d\d)/giu, (m, gap, verb, the, time) => `${gap}${/^1:/.test(time) ? (verb[0] === 'S' || verb[0] === 'E' ? 'Es' : 'es') + ' la' : (verb[0] === 'S' || verb[0] === 'E' ? 'Son' : 'son') + ' las'} ${time}`],
  [word(`(la|las) (${UNITS.slice(1, 13).join('|')}) en punto`), (m, gap, the, hour) => `${gap}${the} ${clock(toNumber(hour), 0)}`],
  [word(`(?:sobre |hacia |a eso de )?(la|las) (${UNITS.slice(1, 13).join('|')}|\\d+:\\d\\d) y pico`), (m, gap, the, hour) => `${gap}poco después de ${the} ${/:/.test(hour) ? hour : clock(toNumber(hour), 0)}`],
  [word(`(${NUMBER}) euros con (${BELOW_100})(?: céntimos)?`), (m, gap, euros, cents) => `${gap}${toNumber(euros)},${String(toNumber(cents)).padStart(2, '0')} euros`],
  [word(`(?:estamos a|hace) (menos )?(${NUMBER}) grados`), (m, gap, below, n) => `${gap}hace ${below ? '-' : ''}${toNumber(n)} grados`],
  [word('(?:un )?pastón'), (m, gap) => `${gap}mucho dinero`],
  [word('(?:un )?dineral'), (m, gap) => `${gap}mucho dinero`],
  [word('en un periquete'), (m, gap) => `${gap}en un momento`],
  [word('(primero|segundo|tercero|cuarto|quinto|sexto|séptimo|octavo|noveno|décimo) (izquierda|derecha)'), (m, gap, floor, side) => `${gap}${floor.replace(/^(prim|terc)ero$/i, '$1er')} piso, puerta ${side}`],
  [/¿(qu[eé] (?:corte|morro|marrón|fuerte|rabia|guay|pena|asco|susto|vergüenza|bonito|chulo)[^?]*)\?/giu, '¡$1!'],
  // how the listener tends to mishear them
  [word('un cierto que (te mueres|no veas)'), (m, gap, end) => `${gap}un cierzo que ${end}`],
  [word('yall?(a|o)s?'), (m, gap) => gap + m.slice(gap.length).replace(/ll?/i, 'y')],
  [word('kewai|kew[aá]i|que wai|qu[eé] wai|k guy|qu[eé] gg+uay'), (m, gap) => `${gap}qué guay`],
  [word('quemaj(o|a|os|as)'), (m, gap, end) => `${gap}qué maj${end}`],
  [word('aspillad(o|a)'), (m, gap, end) => `${gap}has pillad${end}`],
  [word('esto(?:y)? ya (?:en |hasta |hasta en )?las narices'), (m, gap) => `${gap}estoy hasta las narices`],
  [word('(?:d?es)[bv]ari+[sz]+(a|o|as|an|ar|ó|ando|ado|arse|arte)'), (m, gap, end) => `${gap}esbariz${end}`],
  [word('es [bv]a[lr]izos(o|a|os|as)'), (m, gap, end) => `${gap}esbarizos${end}`],
  [word('qu[eé] m[aá]gic(o|a) (es|está) (el|la|tu|mi|ese|esa) (crío|cría|chico|chica|nene|nena|zagal|zagala|niño|niña)'), (m, gap, end, is, who, child) => `${gap}qué majic${end} ${is} ${who} ${child}`],
  [word('chandr[ií]o+s+(?= montado)'), (m, gap) => `${gap}chandrío has`],
  [word('(el|la|los|las|mi|tu|su) (?:a[gq]u?e?l|agüel)(o|a|os|as)'), (m, gap, the, end) => `${gap}${the} abuel${end}`],
  [word('esto(?:y)? (?:in )?fatit(o|a)'), (m, gap, end) => `${gap}estoy hart${end}`],
  [word('no seas? (?:es)?capar[rd]?a'), (m, gap) => `${gap}no me molestes`],
  [word('en [aá]nde ha+s'), (m, gap) => `${gap}dónde has`],
  [word('qui ha'), (m, gap) => `${gap}quién ha`],
  [word('un ?m[aá]rdano'), (m, gap) => `${gap}un carnero`],
  [word('ha llamado a (tu|vuestro|vuestra) (padre|madre|hermano|hermana|abuelo|abuela|tío|tía|primo|prima|jefe|jefa|novio|novia), que'), (m, gap, your, who) => `${gap}ha llamado ${your} ${who}, que`],
  [word('pue+s{2,}|pu+e+s{2,}'), (m, gap) => `${gap}pues`],
  [word('ternas+co'), (m, gap) => `${gap}ternasco`],
  [word('bordajas'), (m, gap) => `${gap}borrajas`],
  [word('egea'), (m, gap) => `${gap}Ejea`],
  [word('calatayu'), (m, gap) => `${gap}Calatayud`],
  [word('teruela'), (m, gap) => `${gap}Teruel`],
  [word('plalaza'), (m, gap) => `${gap}plaza`],
  [word('eskiar'), (m, gap) => `${gap}esquiar`],
  [word('hay (?:jta|ta|hota|jo) en la plaza'), (m, gap) => `${gap}hay jota en la plaza`],
  [word('postrea'), (m, gap) => `${gap}postre hay`],
  [word('traete'), (m, gap) => `${gap}tráete`],
  [word('(?:el |y )?soplaf[uo]e?rte'), (m, gap) => `${gap}hoy sopla fuerte`],
  // Aragonese words
  [word('ternasco'), (m, gap) => `${gap}cordero asado`],
  [word('patatas a lo pobre'), (m, gap) => `${gap}patatas fritas con cebolla y pimiento`],
  [word('(?:la |las )?borrajas?'), (m, gap) => `${gap}${/las|s$/i.test(m) ? 'las acelgas' : 'la acelga'}`], // the translator knows chard; turned back into borage below
  [word('un (frío|calor|follón|lío|ruido|hambre|sueño) que no veas'), (m, gap, what) => `${gap}muchísim${/hambre/i.test(what) ? 'a' : 'o'} ${what}`],
  [word('(?:un )?adoquín del pilar'), (m, gap) => `${gap}un caramelo grande del Pilar`],
  [word('por el tubo'), (m, gap) => `${gap}por la zona del Tubo`],
  [word('hay jota'), (m, gap) => `${gap}hay baile de jota`],
  [/(^|[.?!] +)((?:el|la|los|las) [^.?!,]{2,40}?) le (encanta|encantan|gusta|gustan|chifla|chiflan) a (tu|mi|su|vuestro|vuestra|nuestro|nuestra) (padre|madre|abuelo|abuela|hermano|hermana|tío|tía|hijo|hija|marido|mujer)(?=[.?!,]|$)/giu, (m, gap, what, verb, whose, who) => `${gap}${gap ? 'A' : 'A'} ${whose.toLowerCase()} ${who.toLowerCase()} le ${verb.toLowerCase()} ${what.charAt(0).toLowerCase()}${what.slice(1)}`],
  [word('un día de perros'), (m, gap) => `${gap}un día horrible`],
  [word('(está|estaba) chispeando'), (m, gap, v) => `${gap}${v} lloviendo un poco`],
  [word('(mañana |hoy |el \\p{L}+ )?dan (lluvia|tormenta|tormentas|nieve|sol|frío|calor|viento|agua)'), (m, gap, when, what) => `${gap}${when || ''}dicen que habrá ${what}`],
  [word('echa (un poco (?:más )?de|más) sal (?:a|en)'), (m, gap, how) => `${gap}pon ${how} sal a`],
  [word('(el|un) cocido'), (m, gap, the) => `${gap}${the} guiso`],
  [word('(tiene|tienen) que estar al fuego'), (m, gap, v) => `${gap}${v} que cocer`],
  [word('(?:portado|porta|portan|portó|portaron|portáis|portas) fatal'), (m, gap) => gap + m.slice(gap.length).replace(/ fatal/i, ' muy mal')],
  [/(\p{L}) y a la cama(?=[.!]|$)/giu, '$1 y vete a la cama'],
  [word('te lo (paso|mando|envío) por bizum'), (m, gap) => `${gap}te mando el dinero por Bizum`],
  [word('pagar la comunidad'), (m, gap) => `${gap}pagar los gastos de la comunidad de vecinos`],
  [word('(ha|han) tocado el gordo'), (m, gap, v) => `${gap}${v} tocado el primer premio de la lotería`],
  [word('(?:la )?cabalgata de (?:los )?reyes(?: magos)?'), (m, gap) => `${gap}el desfile de los Reyes Magos`],
  [word('(?:los |unos )?polvorones(?: y (?:los )?mantecados)?|(?:los |unos )?mantecados'), (m, gap) => `${gap}dulces de Navidad`],
  [word('feliz salida(?: y (?:feliz )?entrada)?(?: de año)?'), (m, gap) => `${gap}${/^F/.test(m.slice(gap.length)) ? 'Feliz' : 'feliz'} Año Nuevo`],
  [word('qu[eé] mayor (?:estás|está|estáis|te has hecho|se ha hecho|os habéis hecho)'), (m, gap) => `${gap}cuánto has crecido`],
  [word('(el|la|los|las) (vecin[oa]s?) del (primero|segundo|tercero|cuarto|quinto|sexto|séptimo|octavo|noveno|bajo|ático)'), (m, gap, the, who, floor) => `${gap}${the} ${who} del ${floor.toLowerCase() === 'bajo' ? 'bajo' : floor.toLowerCase() === 'ático' ? 'ático' : floor.replace(/^(prim|terc)ero$/i, '$1er') + ' piso'}`],
  [word('igual (se |me |te |nos |os )?(viene|vienen|venimos|vengo|voy|vamos|va|van|llueve|nieva|llega|llegan|llego|salimos|sale|salen|puedo|puede|pueden|podemos)'), (m, gap, self, verb) => `${gap}a lo mejor ${self || ''}${verb}`],
  // how teenagers talk
  [word('(es|fue|está siendo) muy fuerte'), (m, gap, v) => `${gap}${v} increíble`],
  [word('(un|una) crack'), (m, gap, a) => `${gap}${a} genio`],
  [word('no me renta'), (m, gap) => `${gap}no vale la pena`],
  [word('qu[eé] cringe(?: lo que)?'), (m, gap) => `${gap}da mucha vergüenza lo que`],
  [word('(?:muy )?rayad(?:ísim)?(o|a|os|as)'), (m, gap, end) => `${gap}muy nervios${end}`],
  [/(^|[.?!] +)literal, /giu, (m, gap) => gap],
  [word('me da palo'), (m, gap) => `${gap}me da vergüenza`],
  [word('(?:es )?puro postureo'), (m, gap) => `${gap}es solo para aparentar`],
  [word('(?:lo|la) (petó|petamos|petaron|petaste|peta|petan)'), (m, gap, v) => gap + ({ 'petó': 'tuvo', petamos: 'tuvimos', petaron: 'tuvieron', petaste: 'tuviste', peta: 'tiene', petan: 'tienen' })[v.toLowerCase()] + ' muchísimo éxito'],
  [word('(?:me|te|le|nos) (?:ha|han) dejado en visto'), (m, gap) => `${gap}ha leído mi mensaje y no me ha contestado`],
  [word('(?:está|es) (?:to |muy |súper )?guap(o|a) (el|la) (móvil|coche|casa|vestido|abrigo|piso|bolso|reloj|ordenador|tele|cocina)( nuev[oa])?'), (m, gap, end, the, thing, fresh = '') => `${gap}${the} ${thing}${fresh} es muy bonit${end}`],
  [word('(?:me|nos) tiene(?:n)? frit(?:o|a|os|as)'), (m, gap) => `${gap}me tiene harto`],
  [word('a dormir(?:,)? todo el mundo|todo el mundo a dormir'), (m, gap) => `${gap}todos a la cama`],
  // the listener stretched these words; the translator then dropped half the sentence
  [word('falta+a?l+n'), (m, gap) => `${gap}faltan`],
  [word('(el|la) (tren|autobús|bus|avión|metro|vuelo|ave) seila'), (m, gap, the, what) => `${gap}${the} ${what} sale`],
  // "la Pili", "el Juan": in Aragón people put an article before a name
  [word('(?:la|el) (Pili|Mari|Maripili|Maite|Conchi|Loli|Merche|Puri|Encarna|Carmen|Pilar|Rosa|Lola|Charo|Nati|Feli|Juani|Toñi|Begoña|Marisa|Elena|Ana|Laura|Lucía|Marta|Paula|Sara|Raquel|Isabel|Teresa|Montse|Pepe|Paco|Manolo|Juan|Jose|José|Luis|Antonio|Javi|Javier|Fernando|Jesús|Chema|Josemari|Pedro|Pablo|Miguel|Carlos|Álvaro|David|Sergio|Jorge|Alberto|Rafa|Toni|Quique|Nacho|Santi|Mariano|Joaquín|Agustín)'), (m, gap, name, at, all) => (/^el pilar$/i.test(m.slice(gap.length)) || /^ [A-ZÁÉÍÓÚ]/.test(all.slice(at + m.length)) || !/^[A-ZÁÉÍÓÚ]/.test(name) ? m : gap + name)],
  [word('(un|el) cortado'), (m, gap, a) => `${gap}${a} café con un poco de leche`],
  [word('(?:deja|déjalo|tranquil[oa])(?:,)? que (?:invito|pago) yo'), (m, gap) => `${gap}Déjalo, pago yo`],
  [word(`(son|es|cuesta|cuestan|vale|valen|serán|sería|serían) (${NUMBER}) con (${BELOW_100})(?= *[.,;?!]|$)`), (m, gap, verb, euros, cents) => `${gap}${verb} ${toNumber(euros)},${String(toNumber(cents)).padStart(2, '0')} euros`],
  [/^¿?[LD]iga[.?]?$/i, '¿Diga?'],
  [word('(quieres|queréis|quiere|hace falta) que (lleve|llevemos|llevamos) (algo|vino|pan|postre|la tarta|el postre|bebida|agua|cerveza)'), (m, gap, want, take, what) => `${gap}${want} que ${/^lleve$/i.test(take) ? 'traiga' : 'traigamos'} ${what}`],
  // accents the listener leaves out
  [/(^|[.?!] +|, |\bque )si,/gu, (m, gap) => `${gap}${gap && !/[.?!] +$/.test(gap) ? 'sí' : 'Sí'},`],
  [/(^|[.?!] +)Si,/gu, '$1Sí,'],
  [word('hacia (un |mucho |muchísimo |bastante |tanto |demasiado |poco )?(calor|frío|viento|sol|bueno|malo|buen tiempo|mal tiempo|fresco|bochorno)'), (m, gap, much = '', what) => `${gap}hacía ${much}${what}`],
  [/(^|[.?!] +)¡?hay que ver lo que (ha|han|has|habéis) (crecido|cambiado|engordado|adelgazado|envejecido)( [^.?!]*)?[.!]?/giu, (m, gap, has, done, rest = '') => `${gap}¡Cuánto ${has} ${done}${rest}!`],
  [word('con lo que le (costaba|cuesta|costó)'), (m, gap, v) => `${gap}con lo difícil que le ${({ costaba: 'resultaba', cuesta: 'resulta', 'costó': 'resultó' })[v.toLowerCase()]}`],
  // more Aragonese
  [word('(me|te|le|nos|os|les) (peta|petan|petaba)'), (m, gap, who, v) => `${gap}${who} ${({ peta: 'apetece', petan: 'apetecen', petaba: 'apetecía' })[v.toLowerCase()]}`],
  [word('(está|estaba|empieza a|ha empezado a) bolisque(ando|ar)'), (m, gap) => `${gap}está lloviendo un poco`],
  [word('bolisquea'), (m, gap) => `${gap}llueve un poco`],
  [word('jaut(o|a|os|as)'), (m, gap, end) => `${gap}sos${end}`],
  [word('(?:una|la|un) (?:a?l)?lifara'), (m, gap) => `${gap}una comida con amigos`],
  [word('(?:me|te|se|nos) (?:(?:he|has|ha|hemos|habéis|han) )?esbafad[oa]s?'), (m, gap) => `${gap}me he quedado sin aliento`],
  [word('(ese|este|el|un) mocete'), (m, gap, the) => `${gap}${the} chico`],
  [word('mocetes'), (m, gap) => `${gap}chicos`],
  [word('qu[eé] cacho de'), (m, gap) => `${gap}menuda`],
  [word('esgarram\\p{L}*'), (m, gap) => `${gap}descuidado`],
  [word('qu[eé] royo tiene el pelo'), (m, gap) => `${gap}qué pelo tan rojo tiene`],
  [word('(?:está |estaba )?(?:todo )?hecho un batiburrillo'), (m, gap) => `${gap}está todo muy desordenado`],
  [word('que tira (?:para|pa) atrás'), (m, gap) => `${gap}que no se puede aguantar`],
  [word('no hay quien le haga cambiar'), (m, gap) => `${gap}nadie le hace cambiar de idea`],
  [word('el chiquer?'), (m, gap) => `${gap}el niño`],
  [word('(apaga|apagad) la luz,? que se gasta'), (m, gap, v) => `${gap}${v} la luz, que gastamos mucha electricidad`],
  [word('(tiende|tended|tender) la ropa'), (m, gap, v) => `${gap}${({ tiende: 'cuelga', tended: 'colgad', tender: 'colgar' })[v.toLowerCase()]} la ropa para que se seque`],
  [/(qu[eé])(qu[eé])(?![\p{L}])/giu, (m, a, b) => b],
  [word('(qu[eé]) ciert?o?er'), (m, gap, what) => `${gap}${what} cierzo`],
  [/([^,\s]) que (hoy|ahora) (te|os|me|le|nos) toca/giu, '$1, que $2 $3 toca'],
  [word('chale sal'), (m, gap) => `${gap}échale sal`],
  [word('(friega|fregad|fregar) los platos'), (m, gap, v) => `${gap}${({ friega: 'lava', fregad: 'lavad', fregar: 'lavar' })[v.toLowerCase()]} los platos`],
  [word('a ver a los tíos'), (m, gap) => `${gap}a ver a nuestros tíos`],
  [word('majic(o|a|os|as)'), (m, gap, end) => `${gap}simpátic${end}`],
  [word('chandrío'), (m, gap) => `${gap}lío`],
  [word('rasmia'), (m, gap) => `${gap}energía`],
  [word('a escape'), (m, gap) => `${gap}rápido`],
  [/(^|[.?!¡¿] *)ves (a por|a escape|a la|al|con|rápido|corriendo|para)(?![\p{L}])/giu, (m, gap, rest) => `${gap}${/^V/.test(m.slice(gap.length)) ? 'Ve' : 've'} ${rest}`],
  [word('(nos|me|te|se|os) esmelic\\p{L}* de risa'), (m, gap, who) => gap + ({ nos: 'nos reímos muchísimo', me: 'me reí muchísimo', te: 'te reíste muchísimo', se: 'se rieron muchísimo', os: 'os reísteis muchísimo' })[who.toLowerCase()]],
  [word('ababol(es)?'), (m, gap, s) => `${gap}amapola${s ? 's' : ''}`],
  [word('agüel(o|a|os|as)'), (m, gap, end) => `${gap}abuel${end}`],
  [word('fart(?:it)?(o|a|os|as)'), (m, gap, end) => `${gap}hart${end}`],
  [word('garrampa(s)?'), (m, gap, s) => `${gap}calambre${s ? 's' : ''}`],
  [word('no seas caparra'), (m, gap) => `${gap}no me molestes`],
  [word('caparra(s)?'), (m, gap, s) => `${gap}pesad${s ? 'os' : 'o'}`],
  [word('chaf(o|as|a|amos|áis|an|ar|ado|ada|ados|adas|é|aste|ó|aron|ando)'), (m, gap, end) => `${gap}aplast${end}`],
  [word('en [aá]nde'), (m, gap) => `${gap}dónde`],
  [word('malacatón|malacatones'), (m, gap) => `${gap}${/es$/i.test(m) ? 'melocotones' : 'melocotón'}`],
  [word('falordia(s)?'), (m, gap, s) => `${gap}mentira${s ? 's' : ''}`],
  [word('esbarizos(o|a|os|as)'), (m, gap, end) => `${gap}resbaladiz${end}`],
  [word('(os habéis|te has|se ha|nos hemos|me he|se han) acordado de(?= \\p{L}+(?:ar|er|ir)(?:la|lo|las|los|le|les|se)?(?![\\p{L}]))'), (m, gap, who) => gap + ({ 'os habéis': 'habéis', 'te has': 'has', 'se ha': 'ha', 'nos hemos': 'hemos', 'me he': 'he', 'se han': 'han' })[who.toLowerCase()] + ' recordado'],
  [word('ambulatorio'), (m, gap) => `${gap}centro de salud`],
  [word('tengo cita'), (m, gap) => `${gap}tengo una cita`],
  [/, que (le|la|me|nos|les) (llames|llaméis|llamen|llame)/giu, ', quiere que $1 $2'],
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
  [word('(?:un poco |algo |muy )?pachuch(o|a|os|as)'), (m, gap, end) => `${gap}un poco enferm${end}`],
  [/(^|[.?!] *)venga, (?=hasta|adiós|nos vemos|chao|chau|un beso|un abrazo)/giu, (m, gap) => `${gap}${gap ? 'Bueno' : 'bueno'}, `],
  [word('qu[eé] morro (tienes|tiene|tenéis|tienen)'), (m, gap, v) => gap + 'qué descarad' + ({ tienes: 'o eres', tiene: 'o es', 'tenéis': 'os sois', tienen: 'os son' })[v.toLowerCase()]],
  [word('(?:tiene|tienes|tenéis|tienen|tengo) (?:un )?morro'), (m, gap) => gap + m.slice(gap.length).replace(/ (?:un )?morro/i, ' mucha cara')],
  [word('no me (rayes|raye|rayéis)'), (m, gap) => gap + 'déjame tranquilo'],
  [word('(estás|está|estáis|están|estoy) como una cabra'), (m, gap, v) => gap + v + ' loc' + (/is$|án$/.test(v) ? 'os' : 'o')],
  [word('(nos|me|se|te|os) (pusimos|puse|pusieron|pusiste|pusisteis|puso|ponemos|pongo|pone|ponen) las botas'), (m, gap) => gap + 'comimos muchísimo'],
  [word('(me|se|nos|te|os) (he|ha|hemos|han|has|habéis|quedé|quedó|quedamos) (?:quedad[oa]s? )?a cuadros'), (m, gap, who, v) => gap + who + ' ' + v + (/^qued/i.test(v) ? '' : ' quedado') + ' muy sorprendido'],
  [word('(muy )?mala leche'), (m, gap) => gap + 'muy mal carácter'],
  [word('qu[eé] marrón'), (m, gap) => gap + 'qué problema'],
  [word('un marrón'), (m, gap) => gap + 'un problema'],
  [word('(me|te|le|nos|os|les) (ha|han|he|has|hemos|habéis) echado (?:una |la )?bronca'), (m, gap, who, v) => gap + who + ' ' + v + ' regañado'],
  [word('(me|te|le|nos|os|les) (echó|echaron|echa|echan) (?:una |la )?bronca'), (m, gap, who, v) => gap + who + ' ' + ({ 'echó': 'regañó', echaron: 'regañaron', echa: 'regaña', echan: 'regañan' })[v.toLowerCase()]],
  [word('(?:te|os|se) (?:has|habéis|ha|han) pasado (?:tres pueblos|mucho|muchísimo|un poco) con (la sal|el azúcar|la pimienta|el picante|el aceite|el vinagre)'), (m, gap, what) => gap + 'has echado demasiad' + (/^la/i.test(what) ? 'a ' : 'o ') + what.split(' ')[1]],
  [word('(pasado|pasas|pasa|pases|pasó) tres pueblos'), (m, gap, v) => gap + v + ' de la raya'],
  [word('(limpiar|limpio|limpia|limpiamos|limpiado) los cristales'), (m, gap, v) => gap + v + ' las ventanas'],
  [word('en el quinto pino'), (m, gap) => gap + 'muy lejos'],
  [word('dar la lata'), (m, gap) => gap + 'molestar'],
  [word('(?:dando|da|dan|das) la lata'), (m, gap) => gap + m.slice(gap.length).replace(/ la lata/i, '').replace(/^dando/i, 'molestando').replace(/^das/i, 'molestas').replace(/^dan/i, 'molestan').replace(/^da/i, 'molesta')],
  [word('(tiraron|tiramos|tiró|tiré|tirar|tiran|tira) la casa por la ventana'), (m, gap, v) => gap + ({ tiraron: 'gastaron', tiramos: 'gastamos', 'tiró': 'gastó', 'tiré': 'gasté', tirar: 'gastar', tiran: 'gastan', tira: 'gasta' })[v.toLowerCase()] + ' muchísimo dinero'],
  [word('(me|te|le|nos|os|les) (cae|caen) (?:fatal|gordo|como una patada)'), (m, gap, who, v) => gap + 'no ' + who + ' gusta' + (v.toLowerCase() === 'caen' ? 'n' : '') + ' nada'],
  [word('(me|te|le|nos|os|les) (cae|caen) (?:genial|muy bien|de maravilla)'), (m, gap, who, v) => gap + who + ' gusta' + (v.toLowerCase() === 'caen' ? 'n' : '') + ' mucho'],
  [word('qu[eé] corte (me|nos|le|te) (dio|da|dieron)'), (m, gap, who, v) => gap + who + ' ' + v + ' mucha vergüenza'],
  [word('qu[eé] corte'), (m, gap) => gap + 'qué vergüenza'],
  [word('garbeo'), (m, gap) => gap + 'paseo'],
  [word('(hacemos|hago|hacen|hacéis|haces|hace|haremos|hicimos) puente'), (m, gap) => gap + 'tenemos un fin de semana largo'],
  [/(^|[.?!¡¿] *)¡?qu[eé] fuerte(?![\p{L}])/giu, (m, gap) => gap + '¡Es increíble'],
  [word('limpieza general'), (m, gap) => gap + 'limpieza a fondo de la casa'],
  [word('toca (limpiar|limpieza|hacer|ir|planchar|cocinar|fregar)'), (m, gap, what) => gap + 'hay que ' + (what.toLowerCase() === 'limpieza' ? 'hacer limpieza' : what)],
  [word('se me ha pegado el arroz'), (m, gap) => gap + 'el arroz se ha pegado a la cazuela'],
  [word('(pagamos|pagáis|pagan|pagar|pago) a medias'), (m, gap, v) => gap + v + ' la mitad cada uno'],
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
  // [English, better English, only when the Spanish says this]
  [/\b(?:bread ?)?crumbs\b/gi, 'migas', /\bmigas\b/i],
  [/\b(have|having|had|has) lunch\b/gi, '$1 a mid-morning snack', /almorz|almuerz/i],
  [/\bpick up (your|the|my|his|her) (room|bedroom)\b/gi, (m, who, room) => `${m[0] === 'P' ? 'Tidy' : 'tidy'} ${who} ${room}`],
  [/\ba little more (\w+) than\b/gi, 'more $1 than'],
  [/ in the middle of the morning\b/gi, '', /almorz|almuerz/i],
  [/^Watch (?:it |out )?carefully\b/, 'Be careful', /con cuidado/i],
  [/^You remembered\b/, 'Did you remember', /^¿/],
  [/^You remember\b/, 'Did you remember', /^¿/],
  [/^You come\b/, 'Are you coming', /^¿vienes/i],
  [/^You (want|have|know|like|need|think|see|understand|fancy|mind)\b/, 'Do you $1', /^¿/],
  [/^Kiss everyone\b/, 'Love to everyone', /un beso/i],
  [/\bthe table in the entrance\b/g, 'the hall table'],
  [/\bHang up your clothes to dry\b/g, 'Hang the washing out', /cuelga la ropa para que se seque/i],
  [/\bI don't hear anything\b/g, "I can't hear anything", /no oigo/i],
  [/\bthe heat's going away\b/g, "the heat's getting out"],
  [/\b(so |very |too )?dull\b/g, '$1bland', /\bsos[oa]s?\b/i],
  [/\bpour salt on it\b/g, 'add some salt', /échale sal/i],
  [/\bin town\b/g, 'in the village', /en el pueblo/i],
  [/\b(?:that )?cannot be endured\b/g, "that's unbearable"],
  [/\bI'm out of (?:mobile|phone|cell phone) battery\b/g, 'My phone has run out of battery'],
  [/\buntil (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|tomorrow|later|then)\b/g, 'see you $1', /(?:^|, )(?:pues )?hasta (?:el |mañana|luego|entonces)/i],
  [/,? a (?:big )?kiss\.$/, ', love.', /un beso\.?$/i],
  [/\ba toast with (?:a )?tomato\b/gi, 'toast with tomato'],
  [/^Let it go, I'll pay\b/, "Leave it, I'll pay", /pago yo/i],
  // a family app: the translator's rude words are not what was said
  [/\bscared the (?:shit|hell|crap) out of (me|us|him|her|them)\b/gi, 'gave $1 such a fright'],
  [/\bthe (?:shit|hell|crap) out of\b/gi, 'a lot'],
  [/\bpissed off\b/gi, 'annoyed'],
  [/\bpissed\b/gi, 'annoyed', /mosque|cabread|enfadad/i],
  [/^It cuts (?:a lot|out)\b/, 'You keep cutting out', /se corta/i],
  [/\b(the|his|her|my|your|our) bride\b/gi, '$1 girlfriend', /^(?!.*\bboda\b).*\bnovia\b/i],
  [/\b(the|his|her|my|your|our) (?:groom|bridegroom)\b/gi, '$1 boyfriend', /^(?!.*\bboda\b).*\bnovio\b/i],
  [/\b(?:You're|You are) (?:a|my) sun\b/g, "You're a sweetheart", /un sol\b/i],
  [/^You've got me sick of (\w+ing)\b/, "I'm sick of you $1 so much", /me tienes hart/i],
  [/\bwith the bells\b/gi, 'with the twelve chimes', /campanadas/i],
  [/\b(?:he|she|it) (has )?won the first lottery prize\b/gi, 'the top Christmas lottery prize was won', /primer premio de la lotería/i],
  [/\b(?:a |the )?roscon(?: of Reyes)?\b/gi, (m) => (/^(a|the) /i.test(m) ? m.split(' ')[0] + ' ' : '') + 'Three Kings cake', /rosc[oó]n/i],
  [/\b(t|T)he Magi\b/g, '$1he Three Kings'],
  [/\bpays the\b/g, 'pays for the', /paga el|paga la/i],
  [/\bChristmas candy\b/gi, 'Christmas sweets'],
  [/\bhas snot\b/gi, 'has a runny nose', /mocos/i],
  [/\bWash your teeth\b/g, 'Brush your teeth'], [/\bwash your teeth\b/g, 'brush your teeth'],
  [/\b(traffic )?jam\b/gi, (m, traffic) => (traffic ? m : 'traffic jam'), /atasco/i],
  [/\bWe don't go\b/, "We're not going", /al final no/i],
  [/\bhighway\b/gi, (m) => (m[0] === 'H' ? 'M' : 'm') + 'otorway'],
  [/^(?:A|The) tire has been punctured\b/, "We've got a flat tyre", /pinchad/i],
  [/\btires?\b/gi, (m) => (m[0] === 'T' ? 'T' : 't') + 'yre' + (/s$/.test(m) ? 's' : '')],
  [/\bpass the ITV\b/g, 'take the car for its MOT'],
  [/\b(no |any )?coverage\b/gi, (m, before) => (before || '') + 'signal', /cobertura/i],
  [/\bfor Bizum\b/g, 'by Bizum'],
  [/\bthe movies\b/gi, 'the cinema'],
  [/\bthe nougats?\b/gi, 'the turrón', /turr[oó]n/i],
  [/\bthe neighborhood community\b/gi, 'the building', /comunidad/i],
  [/\bneighbou?rhood\b/gi, 'neighbourhood'],
  [/\b(n|N)eighbor(s?)\b/g, '$1eighbour$2'],
  [/\bcolor\b/gi, (m) => (m[0] === 'C' ? 'C' : 'c') + 'olour'],
  [/\bfavorite\b/gi, (m) => (m[0] === 'F' ? 'F' : 'f') + 'avourite'],
  [/\b(?:swiss )?chards?\b/gi, 'borage', /acelga/i],
  [/\b(?:the )?Ebro (?:shore|bank)\b/gi, 'the banks of the Ebro'],
  [/\bblowing (?:loudly|loud|strong)\b/gi, 'blowing hard'],
  [/\b(a|an|one|another) ((?:\w+ ){0,2})candy\b/gi, '$1 $2sweet'],
  [/\bgiants and (?:the )?(?:headstrongs?|stubborn|bigheads?|big heads?|heads)\b/gi, 'giants and big-heads', /cabezudos/i],
  [/\bjack(?: dance| dancing)?\b/gi, 'jota dancing', /jota/i],
  [/\b(?:the )?tube(?: area)?\b/gi, 'El Tubo', /Tubo/],
  [/\b(our|my|your|the) uncles\b/gi, '$1 aunt and uncle', /\btíos\b/i],
  [/^.+$/, 'Good, very good.', /^bien, muy bien[.!]?$/i],
  // The family reads British English
  [/\bcookies?\b/gi, (m) => (m[0] === 'C' ? 'B' : 'b') + 'iscuit' + (/s$/i.test(m) ? 's' : '')],
  [/\b(take|took|taking|takes) out the trash\b/gi, '$1 the rubbish out'],
  [/\btrash\b/gi, 'rubbish'],
  [/\bcell ?phones?\b/gi, (m) => (m[0] === 'C' ? 'M' : 'm') + 'obile' + (/s$/i.test(m) ? 's' : '')],
  [/\bhealth center\b/gi, 'health centre'],
  [/\bcenter\b/g, 'centre'],
  [/\bmom\b/g, 'mum'], [/\bMom\b/g, 'Mum'],
  [/\bapartment\b/gi, (m) => (m[0] === 'A' ? 'F' : 'f') + 'lat'],
  [/\bfaucet\b/gi, 'tap'],
  [/\bsidewalk\b/gi, 'pavement'],
  [/\bvacation\b/gi, 'holiday'],
  [/\bcandy\b/gi, 'sweets'],
  [/\bfries\b/gi, 'chips'],
  [/\bgas station\b/gi, 'petrol station'],
  [/\bparking lot\b/gi, 'car park'],
  [/\belevator\b/gi, 'lift'],
  [/\bgarbage\b/gi, 'rubbish'],
  [/\bstore\b(?! (?:it|them|this|that))/g, 'shop'],
  [/\bstores\b/g, 'shops'],
  [/\bno shit\b/gi, (m) => (m[0] === 'N' ? "You don't say" : "you don't say")],
  [/\b(going|go|went|come|coming|came) to (?:the )?town\b/gi, '$1 to the village'],
  [/^pick up the table\b/i, 'Clear the table'],
  [/\bthe yaya\b/gi, 'Grandma'],
];

export function likeEnglish(english, spanish = '') {
  let t = english.trim();
  for (const [find, put, when] of AFTER) if (!when || when.test(spanish)) t = t.replace(find, put);
  if (/^¿[^.!]*\?$/.test(spanish.trim())) t = t.replace(/\.$/, '?'); // a question stays a question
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
const ASKING = new RegExp('^(?:(?:y |pero )?(?:d[oó]nde|quién(?:es)?|quien(?:es)? (?:quiere|es|era|viene|ha|sabe|tiene|va|está|fue|me|te|le|os|nos)|cuánd[oa]|cuánt[oa]s?|qu[eé] tal|c[oó]mo (?:est[aá]s|est[aá]is|est[aá]|va|te va|os va|dices|se dice|se llama|te llamas)|has (?:visto|pillado|comido|o[ií]do|recordado|probado)|hab[eé]is (?:visto|comido|recordado)|(?:t[uú] )?sabes (?:si|d[oó]nde|qu[eé]|lo que)|me (?:pasas|echas|oyes|dejas|ayudas)|te (?:vienes|apetece|importa)|os apetece|en serio|y t[uú] qu[eé]))(?![\\p{L}])', 'iu');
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
// A question gets both its marks: "qué hago?" -> "¿qué hago?", "lo sabes?" -> "lo sabes?" with a tag kept apart.
const TAG = /^(.*\p{L}.*?),? (sabes|no|verdad|vale|eh|entiendes|me explico|sí|ves|vale o no)\?$/iu;
function bothMarks(sentence) {
  let f = sentence.replace(/¿\s+/g, '¿').replace(/\s*¿\?\s*/g, ' ').trim();
  if (/¿/.test(f) && !/\?/.test(f)) return f.replace(/[.,;:]?$/, '?');
  // "así practicamos un poco, no." is a question; "Bueno, vale." and "Bueno, no." are not
  if (/(\S+ ){2,}\S+, (no|verdad)\.$/i.test(f) && !/¿/.test(f)) return f.replace(/, (no|verdad)\.$/i, ', ¿$1?');
  if (!/\?$/.test(f) || /¿/.test(f)) return f;
  const tag = TAG.exec(f);
  if (tag && tag[1].split(' ').length > 1) return `${tag[1]}, ¿${tag[2]}?`;
  const comma = f.lastIndexOf(', ');
  return comma > 0 ? `${f.slice(0, comma + 2)}¿${f.slice(comma + 2)}` : `¿${f}`;
}

// The listener sometimes writes a letter twice ("poddemos", "puess", "obbviamente").
// Spanish never doubles these, but a few borrowed words do.
const DOUBLED = new Set(['pizza', 'pizzas', 'pizzería', 'jazz', 'happy', 'staff', 'fitness', 'puzzle', 'puzzles', 'hobby', 'lobby', 'ferry', 'mozzarella', 'cappuccino', 'espresso', 'paddle', 'grill', 'muffin', 'muffins', 'toffee', 'coffee', 'cottage', 'boss', 'express', 'stress', 'messenger', 'tuppers', 'tupper', 'hippie', 'hippy', 'buffet', 'gossip', 'kiss', 'miss', 'bluff', 'rally', 'sheriff', 'shopping', 'aaron', 'isaac', 'app', 'apps', 'whatsapp', 'whatsapps', 'jurassic', 'twitter', 'messi', 'nutella', 'gaming', 'kpop', 'pokémon']);
const undouble = (t) => t.replace(/(^|[^\p{L}])(\p{Ll}+)(?![\p{L}])/gu, (m, gap, w) => {
  if (DOUBLED.has(w) || !/([bdfgjkmpqstvxzaiuáéíóú])\1|nn$/u.test(w)) return m;
  return gap + w.replace(/([bdfgjkmpqstvxzaiuáéíóú])\1+/gu, '$1').replace(/nn$/u, 'n');
});

export function tidySpanish(text) {
  let t = undouble(text.trim().replace(/\s+/g, ' '));
  if (!t) return '';
  t = t.replace(/(^|[.?!¿¡] *)Haas(?![\p{L}])/gu, '$1Has');
  // A sentence cannot end on "de", "en" or "la": the listener broke it ("cerca de. HUESCA.")
  t = t.replace(/(^|[^\p{L}])(de|del|a|al|en|la|el|los|las|un|una|que|con|por|para|mi|tu|su)\. (\p{L}+)/giu, (m, gap, small, next) => `${gap}${small} ${/^\p{Lu}{3,}$/u.test(next) ? next[0] + next.slice(1).toLowerCase() : next}`);
  t = t.replace(/(^|[.?!…] +)([¿¡"«]*)(\p{Ll})/gu, (m, gap, marks, first) => gap + marks + first.toUpperCase());
  if (!/[.?!…]$/.test(t)) t = t.replace(/[,;:]$/, '') + (/¿[^.?!…]*$/.test(t) ? '?' : /¡[^.?!…]*$/.test(t) ? '!' : '.');
  // In noise the listener sometimes writes a breath as one made-up word in capitals ("CIPÓN.")
  return frases(t).map(bothMarks).filter((f) => !/^[¿¡]?(\p{Lu}{3,}\p{L}*|\p{L})[.?!,]?$/u.test(f)).map(asking).join(' ');
}
