// Spanish as spoken in Spain and Aragón, made plain for the Spanish-to-English translator.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plainSpanish, frases, tidySpanish, likeEnglish, joinShort } from '../docs/spanish.js';

test('Spain and Aragón words become plain Spanish', () => {
  const cases = [
    ['Estoy hecho polvo, mañana curro temprano.', 'Estoy muy cansado, mañana trabajo temprano.'],
    ['Pásame el pozal, maño.', 'Pásame el cubo.'],
    ['Ten cuidado, que te vas a esbarizar.', 'Ten cuidado, que te vas a resbalar.'],
    ['Ese zagal es muy espabilado.', 'Ese chico es muy listo.'],
    ['Un poquico de pan, por favor.', 'Un poquito de pan, por favor.'],
    ['La yaya está echando la siesta.', 'La abuela está echando la siesta.'],
    ['Hace un cierzo que te mueres.', 'Hace un viento frío horrible.'],
    ['Estoy hasta las narices.', 'Estoy harto.'],
    ['¿Qué pasa, tío? ¿Cómo va todo?', '¿Qué pasa? ¿Cómo va todo?'],
    ['Mola mucho tu chaqueta.', 'Me gusta mucho tu chaqueta.'],
    ['Es muy majo tu novio.', 'Es muy simpático tu novio.'],
  ];
  for (const [said, plain] of cases) assert.equal(plainSpanish(said), plain, said);
});

test('ordinary Spanish is left alone', () => {
  for (const s of ['Mañana vamos a comer a casa de la abuela.', 'El tío Pedro viene a cenar.', 'Hace frío en Zaragoza.', 'Vale la pena verlo.', 'Mi tía vive en Huesca.'])
    assert.equal(plainSpanish(s), s);
});

test('Spanish sentences are told apart, and tidied', () => {
  assert.deepEqual(frases('Hola. ¿Qué tal estás? ¡Qué bien! Vale.'), ['Hola.', '¿Qué tal estás?', '¡Qué bien!', 'Vale.']);
  assert.deepEqual(frases('Habla con el Sr. García mañana.'), ['Habla con el Sr. García mañana.']);
  assert.equal(tidySpanish('¿qué hora es'), '¿Qué hora es?');
  assert.equal(tidySpanish('¡qué frío'), '¡Qué frío!');
  assert.equal(tidySpanish('vamos a casa,'), 'Vamos a casa.');
  assert.equal(likeEnglish('Pick up the table when you are done.'), 'Clear the table when you are done.');
});

test('what the listener gets wrong is put right', () => {
  assert.equal(plainSpanish('Hace un cierto que te mueres.'), 'Hace un viento frío horrible.');
  assert.equal(plainSpanish('La yalla está echando la siesta.'), 'La abuela está echando la siesta.');
  assert.equal(plainSpanish('ten cuidado, que te vas a desvariizar.'), 'Ten cuidado, que te vas a resbalar.');
  assert.equal(plainSpanish('Está desvariando otra vez.'), 'Está desvariando otra vez.');
  assert.equal(plainSpanish('¿Qué pasa? tío? ¿Cómo va todo?'), '¿Qué pasa? ¿Cómo va todo?');
  assert.deepEqual(joinShort(['Un poquito de pan.', 'Por favor.']), ['Un poquito de pan, por favor.']);
  assert.deepEqual(joinShort(['Hola.', '¿Qué tal?']), ['Hola.', '¿Qué tal?']);
  assert.equal(likeEnglish('Morning, morning, morning, morning.'), 'Morning.');
  assert.equal(likeEnglish('No, no, no.'), 'No, no, no.');
});

test('everyday Spain Spanish that the translator gets wrong', () => {
  const cases = [
    ['Estoy liadísimo esta semana.', 'Estoy muy ocupado esta semana.'],
    ['No te enrolles, que tengo prisa.', 'No hables tanto, que tengo prisa.'],
    ['Vamos a echar una partida al guiñote.', 'Vamos a jugar a las cartas.'],
    ['¿Quedamos para tomar unas cañas?', '¿Nos vemos para tomar unas cervezas?'],
    ['Se ha ido la luz.', 'Hay un apagón.'],
    ['Esta noche cenamos fuera.', 'Esta noche cenamos en un restaurante.'],
    ['Ese tío es un chulo.', 'Ese tío es muy arrogante.'],
    ['¡Qué chula es tu casa!', '¡Qué bonita es tu casa!'],
    ['Echa un vistazo al horno, que se quema la carne.', 'Echa un vistazo al horno, porque se quema la carne.'],
    ['Chiquet, qué bien te veo.', 'Chico, tienes muy buen aspecto.'],
  ];
  for (const [said, plain] of cases) assert.equal(plainSpanish(said), plain, said);
  assert.equal(likeEnglish("We're not going to town this weekend."), "We're not going to the village this weekend.");
});

test('fillers and surprise', () => {
  const cases = [
    ['Hombre, claro que sí.', 'Claro que sí.'],
    ['Mujer, no te pongas así.', 'No te pongas así.'],
    ['Vamos, que no tiene ni idea.', 'O sea, que no tiene ni idea.'],
    ['¡Anda! Si estás aquí.', '¡Vaya! Estás aquí.'],
    ['¡Ostras, se me ha olvidado!', '¡Vaya, se me ha olvidado!'],
    ['Jo, qué rabia.', 'Vaya, qué fastidio.'],
    ['Ese hombre, el de la gorra, es mi tío.', 'Ese hombre, el de la gorra, es mi tío.'],
  ];
  for (const [said, plain] of cases) assert.equal(plainSpanish(said), plain, said);
  assert.equal(likeEnglish('Really? No shit.'), "Really? You don't say.");
});

test('questions the listener wrote without marks', () => {
  const cases = [
    ['Cariño, has visto mi cartera.', 'Cariño, ¿has visto mi cartera?'],
    ['Quien quiere más tortilla.', '¿Quién quiere más tortilla?'],
    ['donde habéis dejado las llaves', '¿Dónde habéis dejado las llaves?'],
    ['en serio. No me digas.', '¿En serio? No me digas.'],
    ['Que tal el trabajo.', '¿Qué tal el trabajo?'],
    ['Oye, tú sabes dónde está mi chaqueta.', 'Oye, ¿tú sabes dónde está mi chaqueta?'],
    ['Quien la sigue la consigue.', 'Quien la sigue la consigue.'],
    ['Cuando llegues, llámame.', 'Cuando llegues, llámame.'],
    ['Como no venías, me fui.', 'Como no venías, me fui.'],
    ['Sabe si abren el domingo.', 'Sabe si abren el domingo.'],
  ];
  for (const [heard, written] of cases) assert.equal(tidySpanish(heard), written, heard);
});

test('Aragonese words from home, and British English', async () => {
  const { plainSpanish, likeEnglish } = await import('../docs/spanish.js');
  const plain = (t) => plainSpanish(t);
  assert.match(plain('El agüelo está en el huerto.'), /abuelo/);
  assert.match(plain('Me ha dado una garrampa en la pierna.'), /calambre/);
  assert.match(plain('Compra unos malacatones para el postre.'), /melocotones/);
  assert.match(plain('Ves con cuidado, que está esbarizoso.'), /^Ve con cuidado.*resbaladizo/);
  assert.match(plain('Esto es una falordia.'), /mentira/);
  assert.match(plain('Ha llamado tu hermano, que le llames.'), /quiere que le llames/);
  assert.equal(plain('Ves la tele demasiado.'), 'Ves la tele demasiado.'); // "you watch", not "go"
  assert.equal(likeEnglish('You crushed the cookies.'), 'You crushed the biscuits.');
  assert.equal(likeEnglish('I went to the store.'), 'I went to the shop.');
  assert.equal(likeEnglish('Store it in the fridge.'), 'Store it in the fridge.');
  assert.equal(likeEnglish('My mother makes good crumbs.', 'Mi madre hace buenas migas.'), 'My mother makes good migas.');
});

test('how the listener mishears Aragonese words', async () => {
  const { plainSpanish, tidySpanish } = await import('../docs/spanish.js');
  const go = (t) => tidySpanish(plainSpanish(tidySpanish(t)));
  assert.equal(go('El aquelo está en el huerto.'), 'El abuelo está en el huerto.');
  assert.equal(go('Esto fatito de tanto trabajar.'), 'Estoy harto de tanto trabajar.');
  assert.equal(go('en ande haas puesto las tijeras,'), '¿Dónde has puesto las tijeras?');
  assert.equal(go('ha llamado a tu hermano, que le llames.'), 'Ha llamado tu hermano, quiere que le llames.');
  assert.equal(go('Qué mágico es este lugar.'), 'Qué mágico es este lugar.');
  assert.equal(go('Me he acordado de ti.'), 'Me he acordado de ti.');
  assert.equal(go('os habéis acordado de sacar la basura.'), '¿Habéis recordado sacar la basura?');
});

test('everyday Spain expressions said plainly', async () => {
  const { plainSpanish } = await import('../docs/spanish.js');
  const cases = [
    ['¡Qué morro tienes!', /descarado eres/],
    ['Tu tío está como una cabra.', /está loco/],
    ['En la boda nos pusimos las botas.', /comimos muchísimo/],
    ['Me he quedado a cuadros con la noticia.', /muy sorprendido/],
    ['Mi madre me ha echado la bronca.', /me ha regañado/],
    ['Te has pasado tres pueblos con la sal.', /demasiada sal/],
    ['Su casa está en el quinto pino.', /muy lejos/],
    ['Ese chico me cae fatal.', /no me gusta nada/],
    ['Para la comunión tiraron la casa por la ventana.', /gastaron muchísimo dinero/],
    ['¡Qué corte me dio!', /me dio mucha vergüenza/i],
    ['Hoy toca limpiar los cristales.', /hay que limpiar las ventanas/],
  ];
  for (const [said, plain] of cases) assert.match(plainSpanish(said), plain);
  assert.equal(plainSpanish('Ella tiene una leche muy buena para los bebés.'), 'Ella tiene una leche muy buena para los bebés.');
  assert.equal(plainSpanish('Me cae bien tu hermano.'), 'Me cae bien tu hermano.');
});

test('a breath written as a made-up word in capitals is left out', async () => {
  const { tidySpanish } = await import('../docs/spanish.js');
  assert.equal(tidySpanish('CIPÓN. Tu tío está como una cabra.'), 'Tu tío está como una cabra.');
  assert.equal(tidySpanish('Pagamos a medias. vale. CIN.'), 'Pagamos a medias. Vale.');
  assert.equal(tidySpanish('Trabajo en la RENFE.'), 'Trabajo en la RENFE.');
  assert.equal(tidySpanish('¿Qué corte me dio?'), '¿Qué corte me dio?');
});

test('short replies on the phone', async () => {
  const { plainSpanish, likeEnglish } = await import('../docs/spanish.js');
  assert.match(plainSpanish('Pues llámale, que está un poco pachucho.'), /un poco enfermo/);
  assert.match(plainSpanish('Venga, hasta luego.'), /^Bueno, hasta luego/);
  assert.equal(plainSpanish('Venga, vamos.'), 'Venga, vamos.');
  assert.equal(likeEnglish('You come over for lunch?', '¿Vienes a comer?'), 'Are you coming over for lunch?');
  assert.equal(likeEnglish('Okay, all right.', 'Bien, muy bien.'), 'Good, very good.');
});

test('Aragonese food, places and fiestas', async () => {
  const { plainSpanish, likeEnglish } = await import('../docs/spanish.js');
  assert.match(plainSpanish('Hoy comemos ternassco con patatas a lo pobre.'), /cordero asado con patatas fritas con cebolla y pimiento/);
  assert.match(plainSpanish('En verano vamos al pueblo, a Egea.'), /Ejea/);
  assert.match(plainSpanish('En Teruel hace un frío que no veas.'), /muchísimo frío/);
  assert.equal(plainSpanish('Las borrajas con almejas le encantan a tu padre.'), 'A tu padre le encantan las acelgas con almejas.');
  assert.equal(likeEnglish('Your father loves chards with clams.', 'A tu padre le encantan las acelgas con almejas.'), 'Your father loves borage with clams.');
  assert.equal(likeEnglish('I love chard.', 'Me encanta.'), 'I love chard.');
  assert.equal(likeEnglish('Tonight there is jack dancing.', 'Esta noche hay baile de jota.'), 'Tonight there is jota dancing.');
  assert.equal(likeEnglish('Jack is here.', 'Jack está aquí.'), 'Jack is here.');
});

test('at home: weather, cooking, the car and the phone', async () => {
  const { plainSpanish, likeEnglish } = await import('../docs/spanish.js');
  assert.match(plainSpanish('Hoy hace un día de perros.'), /un día horrible/);
  assert.match(plainSpanish('Mañana dan tormenta por la tarde.'), /dicen que habrá tormenta/);
  assert.equal(plainSpanish('Me dan miedo las tormentas.'), 'Me dan miedo las tormentas.');
  assert.match(plainSpanish('Lávate los dientes y a la cama.'), /y vete a la cama/);
  assert.match(plainSpanish('Te lo paso por Bizum.'), /te mando el dinero por Bizum/i);
  assert.equal(likeEnglish("I'm late, there's a terrible jam.", 'Hay un atasco.'), "I'm late, there's a terrible traffic jam.");
  assert.equal(likeEnglish('Strawberry jam, please.', 'Mermelada de fresa.'), 'Strawberry jam, please.');
  assert.equal(likeEnglish('The tires are new.'), 'The tyres are new.');
});

test('a Spanish question gets both its marks', async () => {
  const { tidySpanish } = await import('../docs/spanish.js');
  assert.equal(tidySpanish('Qué pasa? No lo sé.'), '¿Qué pasa? No lo sé.');
  assert.equal(tidySpanish('Digo bueno, pues, qué hago?'), 'Digo bueno, pues, ¿qué hago?');
  assert.equal(tidySpanish('Te ha gustado, verdad?'), 'Te ha gustado, ¿verdad?');
  assert.equal(tidySpanish('¿ Quieres venir?'), '¿Quieres venir?');
  assert.equal(tidySpanish('¿Por qué no vienes.'), '¿Por qué no vienes?');
});

test('Christmas in Spain', async () => {
  const { plainSpanish, likeEnglish } = await import('../docs/spanish.js');
  assert.match(plainSpanish('Vamos a ver la cabalgata de Reyes.'), /el desfile de los Reyes Magos/);
  assert.match(plainSpanish('Hay polvorones y mantecados en la mesa.'), /dulces de Navidad/);
  assert.match(plainSpanish('Nos vemos el año que viene, ¡feliz salida!'), /feliz Año Nuevo/);
  assert.equal(likeEnglish('The Magi bring gifts.'), 'The Three Kings bring gifts.');
  assert.equal(likeEnglish('Buy a roscon of Reyes.', 'Compra un roscón de Reyes.'), 'Buy a Three Kings cake.');
});

test('times, prices and temperatures become digits', async () => {
  const { plainSpanish } = await import('../docs/spanish.js');
  assert.equal(plainSpanish('Son las tres menos cuarto.'), 'Son las 2:45.');
  assert.equal(plainSpanish('Es la una menos diez.'), 'Son las 12:50.');
  assert.equal(plainSpanish('Son las dos menos cuarto.'), 'Es la 1:45.');
  assert.equal(plainSpanish('El tren sale a las siete y cuarto.'), 'El tren sale a las 7:15.');
  assert.equal(plainSpanish('Cuesta veinte euros con cincuenta.'), 'Cuesta 20,50 euros.');
  assert.equal(plainSpanish('Estamos a menos tres grados.'), 'Hace -3 grados.');
  assert.equal(plainSpanish('Tengo tres y cuatro.'), 'Tengo tres y cuatro.');
  assert.equal(plainSpanish('Vivimos en el segundo derecha.'), 'Vivimos en el segundo piso, puerta derecha.');
});

test('kind words keep their meaning', async () => {
  const { plainSpanish, likeEnglish } = await import('../docs/spanish.js');
  assert.match(plainSpanish('¡Qué mayor estás!'), /cuánto has crecido/i);
  assert.equal(plainSpanish('Mi abuela es muy mayor.'), 'Mi abuela es muy mayor.');
  assert.equal(likeEnglish("You're a sun.", 'Eres un sol.'), "You're a sweetheart.");
});

test('a story told at the table', async () => {
  const { plainSpanish, tidySpanish, likeEnglish } = await import('../docs/spanish.js');
  assert.match(plainSpanish('Nos encontramos a la vecina del quinto.'), /la vecina del quinto piso/);
  assert.match(plainSpanish('En verano igual se viene unos días.'), /a lo mejor se viene/);
  assert.equal(plainSpanish('Igual que tú.'), 'Igual que tú.');
  assert.equal(tidySpanish('así practicamos un poco, no.'), 'Así practicamos un poco, ¿no?');
  assert.equal(likeEnglish('Bring the bride.', 'Tráete a la novia.'), 'Bring the girlfriend.');
  assert.equal(likeEnglish('The bride was gorgeous.', 'En la boda, la novia iba guapísima.'), 'The bride was gorgeous.');
});

test('how teenagers talk', async () => {
  const { plainSpanish } = await import('../docs/spanish.js');
  assert.match(plainSpanish('Ese chaval es un crack jugando al fútbol.'), /un genio/);
  assert.match(plainSpanish('No me renta pagar tanto.'), /no vale la pena/i);
  assert.match(plainSpanish('Me da palo decírselo.'), /me da vergüenza/i);
  assert.match(plainSpanish('Lo petó en el concierto.'), /tuvo muchísimo éxito/i);
  assert.match(plainSpanish('Está to guapo el móvil nuevo.'), /el móvil nuevo es muy bonito/i);
  assert.equal(plainSpanish('Es una traducción literal, claro.'), 'Es una traducción literal, claro.');
  assert.equal(plainSpanish('La pared está muy fuerte.'), 'La pared está muy fuerte.');
});

test('the English stays fit for the family', async () => {
  const { likeEnglish } = await import('../docs/spanish.js');
  assert.equal(likeEnglish('Oh, you scared the shit out of me.'), 'Oh, you gave me such a fright.');
  assert.equal(likeEnglish("He's pissed off because you didn't call him."), "He's annoyed because you didn't call him.");
  assert.equal(likeEnglish('It cuts a lot.', 'Se corta mucho.'), 'You keep cutting out.');
});

test('stretched words the listener wrote', async () => {
  const { plainSpanish } = await import('../docs/spanish.js');
  assert.match(plainSpanish('faltaaln dos semanas para las vacaciones.'), /faltan dos semanas/i);
  assert.match(plainSpanish('El tren seila a las siete y cuarto.'), /El tren sale a las 7:15/);
});

test('at the café', async () => {
  const { plainSpanish, tidySpanish, likeEnglish } = await import('../docs/spanish.js');
  assert.equal(plainSpanish('¿Has visto a la Pili últimamente?'), '¿Has visto a Pili últimamente?');
  assert.equal(plainSpanish('Fuimos a ver el Pilar.'), 'Fuimos a ver el Pilar.');
  assert.equal(plainSpanish('La rosa es roja.'), 'La rosa es roja.');
  assert.equal(plainSpanish('Son cuatro con veinte.'), 'Son 4,20 euros.');
  assert.equal(plainSpanish('Son dos con cinco hijos.'), 'Son dos con cinco hijos.');
  assert.match(plainSpanish('Un cortado, por favor.'), /café con un poco de leche/);
  assert.equal(tidySpanish('bueno, vale. gracias.'), 'Bueno, vale. Gracias.');
  assert.equal(tidySpanish('Bueno, no.'), 'Bueno, no.');
  assert.equal(tidySpanish('En una finca cerca de Huesca. C.'), 'En una finca cerca de Huesca.');
  assert.equal(likeEnglish("I'll have a latte and a toast with a tomato."), "I'll have a latte and toast with tomato.");
});

test('a phone call to mum', async () => {
  const { plainSpanish, likeEnglish } = await import('../docs/spanish.js');
  assert.equal(plainSpanish('Liga.'), '¿Diga?');
  assert.match(plainSpanish('La liga de fútbol.'), /liga de fútbol/);
  assert.match(plainSpanish('¿Quieres que lleve algo?'), /que traiga algo/);
  assert.equal(likeEnglish('Okay, well, until Sunday, a kiss.', 'De acuerdo, pues hasta el domingo, un beso.'), 'Okay, well, see you Sunday, love.');
  assert.equal(likeEnglish('We waited until Sunday.', 'Esperamos hasta el domingo.'), 'We waited until Sunday.');
});

test('a sentence the listener broke after a small word', async () => {
  const { tidySpanish } = await import('../docs/spanish.js');
  assert.equal(tidySpanish('En una finca cerca de. HUESCA.'), 'En una finca cerca de Huesca.');
  assert.equal(tidySpanish('Vamos a. Zaragoza.'), 'Vamos a Zaragoza.');
  assert.equal(tidySpanish('Dímelo a mí. Ya.'), 'Dímelo a mí. Ya.');
  assert.equal(tidySpanish('CIPÓN.'), '');
});

test('accents the listener leaves out', async () => {
  const { plainSpanish } = await import('../docs/spanish.js');
  assert.equal(plainSpanish('Si, el sábado.'), 'Sí, el sábado.');
  assert.equal(plainSpanish('Dijo que si, que vendría.'), 'Dijo que sí, que vendría.');
  assert.equal(plainSpanish('Si vienes, avísame.'), 'Si vienes, avísame.');
  assert.match(plainSpanish('Pero hacia un calor horrible.'), /hacía un calor/);
  assert.equal(plainSpanish('Fuimos hacia el norte.'), 'Fuimos hacia el norte.');
});

test('meanings the translator lost', async () => {
  const { plainSpanish, likeEnglish } = await import('../docs/spanish.js');
  assert.equal(plainSpanish('Hay que ver lo que ha crecido el crío.'), '¡Cuánto ha crecido el niño!');
  assert.equal(plainSpanish('Hay que ver lo que hay que hacer.'), 'Hay que ver lo que hay que hacer.');
  assert.match(plainSpanish('Con lo que le costaba el inglés.'), /con lo difícil que le resultaba/i);
  assert.equal(likeEnglish("I'm out of mobile battery."), 'My phone has run out of battery.');
});

test('letters the listener wrote twice', async () => {
  const { tidySpanish } = await import('../docs/spanish.js');
  assert.equal(tidySpanish('poddemos ir, puess claro, obbviamente.'), 'Podemos ir, pues claro, obviamente.');
  assert.equal(tidySpanish('¿Haas visto a la Pili?'), '¿Has visto a la Pili?');
  assert.equal(tidySpanish('Una pizza y jazz, leer, creer, carro, calle, acción, innovación.'), 'Una pizza y jazz, leer, creer, carro, calle, acción, innovación.');
  assert.equal(tidySpanish('Messi es un crack.'), 'Messi es un crack.');
});

test('more Aragonese', async () => {
  const { plainSpanish, likeEnglish } = await import('../docs/spanish.js');
  assert.equal(plainSpanish('No me peta nada salir.'), 'No me apetece nada salir.');
  assert.match(plainSpanish('Está bolisqueando, coge el paraguas.'), /lloviendo un poco/);
  assert.match(plainSpanish('Qué jauto está este guiso.'), /soso/);
  assert.match(plainSpanish('Vamos a hacer una lifara.'), /una comida con amigos/);
  assert.match(plainSpanish('Me he esbafado subiendo la cuesta.'), /sin aliento/);
  assert.match(plainSpanish('Está todo hecho un batiburrillo.'), /muy desordenado/);
  assert.equal(likeEnglish('This stew is so dull, pour salt on it.', 'Qué soso está este guiso, échale sal.'), 'This stew is so bland, add some salt.');
  assert.equal(likeEnglish('We met in town.', 'Nos vimos en el centro.'), 'We met in town.');
});

test('household chores', async () => {
  const { plainSpanish, likeEnglish } = await import('../docs/spanish.js');
  assert.match(plainSpanish('Apaga la luz, que se gasta.'), /gastamos mucha electricidad/);
  assert.match(plainSpanish('Tiende la ropa, que hace sol.'), /Cuelga la ropa para que se seque/);
  assert.equal(likeEnglish('Hang up your clothes to dry, it\'s sunny.', 'Cuelga la ropa para que se seque, que hace sol.'), "Hang the washing out, it's sunny.");
  assert.equal(likeEnglish("Turn down the TV, I don't hear anything.", 'Baja la tele, que no oigo nada.'), "Turn down the TV, I can't hear anything.");
});

test('mishearings from the café test', async () => {
  const { plainSpanish, tidySpanish } = await import('../docs/spanish.js');
  const p = (t) => plainSpanish(tidySpanish(t));
  assert.equal(p('QueQué jauto está este guiso. chale sal.'), 'Qué soso está este guiso. Échale sal.');
  assert.match(p('me essbafado subiendo la cuesta.'), /sin aliento/);
  assert.match(p('friega los platos que hoy te toca a ti.'), /^Lava los platos/);
  assert.equal(p('El chiquero está sucio.'), 'El chiquero está sucio.');
});

test('mishearings in louder noise', async () => {
  const { plainSpanish, tidySpanish } = await import('../docs/spanish.js');
  const p = (t) => plainSpanish(tidySpanish(t));
  assert.equal(tidySpanish('CEPIónN. Qué tormenta.'), 'Qué tormenta.');
  assert.match(p('ay, maño, que ciertoer hace hoy.'), /viento frío del norte/);
  assert.match(p('friega los platos que hoy te toca a ti.'), /platos, que hoy te toca/);
  assert.match(p('Dime lo que te toca.'), /Dime lo que te toca/);
});
