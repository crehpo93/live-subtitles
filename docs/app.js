import { Segmenter, tidy, joinable, joined } from './segmenter.js';
import { People, isOther, heardTalking } from './people.js';
import { Microphone } from './mic.js';
import { tidySpanish } from './spanish.js';
import { CLOUDS, EARLIER, cloudTranslate, familyCode, readFamilyCode } from './cloud.js';
import { WAYS, fetchWay } from './ways.js';
import { pack, unpack, asText } from './conversation.js';
import { Film } from './film.js';
import { Steady } from './steady.js';
import { canSpeak, speak, hush } from './aloud.js';

const $ = (id) => document.getElementById(id);
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const MAX_LINES = 200;

const store = {
  get(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private browsing */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* private browsing */ } },
};

// A family link sets up the cloud translation, with every key, so the person
// opening it has nothing to do and can switch engines. An iPhone gives the Home
// Screen app its own storage, so the setup is handed over two ways:
// - The address: the manifest has no start_url, which should make the Home
//   Screen app open the very address it was added from, link included.
// - A cookie: iPhones copy Safari's cookies into a Home Screen app when it is
//   added (iOS 17.2 and later), though not its storage. The cookie lives on a
//   path the website never serves (sw.js answers it on the phone), so it is
//   never sent anywhere. Safari keeps cookies set this way for 7 days.
const FAMILY = readFamilyCode(location.hash);
if (FAMILY) useFamilyCode(FAMILY);
function useFamilyCode({ cloud, keys }) {
  // The Home Screen app opens with the link every time: set up only once, so
  // a later choice in Settings is not undone.
  const seen = Object.entries(keys).map(([name, key]) => `${name}:${key.slice(-6)}`).sort().join(',');
  if (store.get('family-seen', '') === seen) return false;
  for (const [name, key] of Object.entries(keys)) store.set(`cloud-key-${name}`, key);
  store.set('cloud', cloud);
  store.set('family-seen', seen);
  return true;
}
const FAMILY_COOKIE = new URL('family-cookie/', location.href).pathname;
function leaveFamilyCookie(hash) {
  try { document.cookie = `family=${hash.slice(hash.indexOf('=') + 1)}; path=${FAMILY_COOKIE}; max-age=${7 * 86400}; secure; samesite=strict`; } catch { /* no cookies */ }
}
// In the Home Screen app, with nothing set up yet: look for the cookie.
async function findFamilyCookie() {
  if (!standalone || FAMILY || store.get('family-seen', '') || !navigator.serviceWorker?.controller) return;
  const cookie = await new Promise((done) => {
    const frame = document.createElement('iframe');
    const finish = (value) => { removeEventListener('message', heard); frame.remove(); done(value); };
    const heard = (e) => { if (e.origin === location.origin && e.source === frame.contentWindow) finish(String(e.data?.familyCookie || '')); };
    addEventListener('message', heard);
    setTimeout(() => finish(''), 4000);
    frame.hidden = true;
    frame.src = FAMILY_COOKIE;
    document.body.append(frame);
  });
  const code = cookie.match(/(?:^|;\s*)family=([\w-]+)/)?.[1];
  const family = code && readFamilyCode(`#family=${code}`);
  if (!family) return;
  try { document.cookie = `family=; path=${FAMILY_COOKIE}; max-age=0; secure; samesite=strict`; } catch { /* fine */ }
  if (useFamilyCode(family)) location.reload();
}
// Opened while the app was already open in Safari: only the address changes.
addEventListener('hashchange', () => {
  const family = readFamilyCode(location.hash);
  if (!family) return;
  store.remove('family-seen');
  useFamilyCode(family);
  if (!standalone) leaveFamilyCookie(location.hash);
  location.reload();
});
if (FAMILY) {
  if (standalone) history.replaceState(null, '', location.pathname + location.search);
  else {
    leaveFamilyCookie(location.hash);
    carryToHomeScreen(location.hash);
  }
}

async function carryToHomeScreen(hash) {
  try {
    const link = document.querySelector('link[rel="manifest"]');
    const base = new URL('./', location.href).href;
    const manifest = await (await fetch(link.href)).json();
    manifest.start_url = `${base}?app${hash}`;
    manifest.scope = base;
    manifest.icons = manifest.icons.map((icon) => ({ ...icon, src: new URL(icon.src, base).href }));
    link.href = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' }));
  } catch { /* the Safari copy still works */ }
}

// iPhones do not offer speech recognition to Home Screen apps, so there the
// page listens by itself. Adding ?app to the address does the same anywhere.
// Telling voices apart needs the sound too, which Safari's recognition keeps.
const MUST_LISTEN = standalone || !Recognition || new URLSearchParams(location.search).has('app');
const OWN_EARS = MUST_LISTEN || store.get('voices', '0') === '1';
let voicesOn = OWN_EARS && store.get('voices', '1') === '1';
store.remove('soniox-key'); // from when this used a paid service

// Which way to translate, chosen before starting: English to Spanish, or Spanish to English.
const FROM = store.get('direction', 'en-es') === 'es-en' ? 'es' : 'en';
const TO = FROM === 'es' ? 'en' : 'es';

// The app's own words are all in one language, chosen in Settings; at first,
// the phone's language. The subtitles follow the way of translating instead.
const UI_LANGUAGE = ['en', 'es'].includes(store.get('ui-language', '')) ? store.get('ui-language', '')
  : /^es\b/i.test(navigator.language || '') ? 'es' : 'en';
const SPANISH = UI_LANGUAGE === 'es';
const tr = (english, spanish) => (SPANISH ? spanish : english);
const PERSON = tr('Person', 'Persona');
document.documentElement.lang = UI_LANGUAGE;
if (SPANISH) {
  for (const place of document.querySelectorAll('[data-es]')) place.textContent = place.dataset.es;
  for (const place of document.querySelectorAll('[data-es-label]')) place.setAttribute('aria-label', place.dataset.esLabel);
  for (const place of document.querySelectorAll('[data-es-placeholder]')) place.placeholder = place.dataset.esPlaceholder;
  for (const place of document.querySelectorAll('[data-es-html]')) place.innerHTML = place.dataset.esHtml;
  document.getElementById('back').lastChild.textContent = 'Menú';
  document.getElementById('profiles').firstChild.textContent = 'Perfiles de voz';
  document.getElementById('read-es').after(document.getElementById('read-en')); // the reader's own language first
  document.getElementById('read-es').classList.remove('other');
  document.getElementById('read-en').classList.add('other');
}
const tidyHeard = (text) => (FROM === 'es' ? tidySpanish(text) : tidy(text));

// ---------- Status ----------

function say(text, isProblem = false) {
  $('status').textContent = text;
  $('status').classList.toggle('problem', isProblem);
  if (isProblem) showControls();
}

// ---------- Subtitle lines ----------

const lines = new Map();
let nextLine = 1;
let current = null; // the line still being spoken

// Stay on the newest line, unless the reader scrolled up to look back.
const box = $('lines');
let following = true;
// Only a finger, mouse or key can stop it following: turning the screen must not.
let touched = 0;
for (const kind of ['touchstart', 'touchmove', 'wheel', 'pointerdown', 'keydown']) {
  box.addEventListener(kind, () => { touched = Date.now(); }, { passive: true });
}
box.addEventListener('scroll', () => {
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  if (atEnd || Date.now() - touched < 1500) following = atEnd;
  $('latest').hidden = following || !lines.size;
}, { passive: true });
$('latest').onclick = () => {
  following = true;
  $('latest').hidden = true;
  box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
};

// The newest line that is shown is the bright one: the last line may be hidden,
// when it belongs to someone who is not being followed.
let newest = null;
function markNewest() {
  let last = null;
  for (const line of lines.values()) if (!line.root.hidden) last = line;
  if (last === newest) return;
  newest?.root.classList.remove('newest');
  last?.root.classList.add('newest');
  newest = last;
}
// ---------- Film style: one short subtitle at a time ----------

let filmOn = store.get('film', '0') === '1';
const film = new Film({
  hidden: (id) => !!lines.get(id)?.root.hidden,
  // About two lines of the screen, as in a film, but never tiny scraps.
  most: () => Math.max(42, Math.min(84, Math.floor((2 * $('film').clientWidth) / (size * 0.5)))),
  pair: (a, b) => {
    const [one, two] = [lines.get(a)?.person, lines.get(b)?.person];
    return voicesOn && !!one && !!two && one !== two;
  },
  show: (now) => {
    const line = now && lines.get(now.id);
    const text = !line ? '' : now.answer ? `– ${now.text}\n– ${now.answer}` : now.text;
    if ($('film-text').textContent !== text) $('film-text').textContent = text;
    $('film-text').lang = line?.to || TO;
    const who = line && !now.answer && voicesOn && line.person ? names.get(line.person) || `${PERSON} ${line.person}` : '';
    if ($('film-who').textContent !== who) $('film-who').textContent = who;
    $('film-who').style.color = who ? colourOf(line.person) : '';
  },
});
function toFilm(line, final) {
  if (filmOn) film.update(line.id, line.es.textContent, final, performance.now());
}
let filmTimer = null;
function showFilm(on) {
  filmOn = on;
  $('film-style').checked = on;
  document.body.classList.toggle('film', on);
  clearInterval(filmTimer);
  film.clear();
  if (on) filmTimer = setInterval(() => film.tick(performance.now()), 100);
  showControls();
}
// While listening, the buttons fade away, as nothing else belongs on a film's
// screen. A tap anywhere brings them back for a moment.
let controlsTimer = null;
function showControls() {
  document.body.classList.remove('quiet');
  clearTimeout(controlsTimer);
  if (filmOn && wanted) controlsTimer = setTimeout(() => document.body.classList.add('quiet'), 4000);
}
for (const kind of ['pointerdown', 'keydown']) addEventListener(kind, (e) => {
  // The first tap only shows the buttons: it must not press one nobody could see.
  if (kind === 'pointerdown' && document.body.classList.contains('quiet')) {
    const swallow = (click) => { click.stopPropagation(); click.preventDefault(); };
    addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', swallow, { capture: true }), 700); // it was a swipe
  }
  showControls();
}, { capture: true });

const toNewest = () => {
  markNewest();
  if (following && lines.size) box.scrollTop = box.scrollHeight;
};
new ResizeObserver(toNewest).observe(box); // turning the phone, or the keyboard opening

// Safari can report a page height that runs under its toolbar, which would hide
// the newest line, so use the height that is really visible.
const view = window.visualViewport;
function fitScreen() {
  if (view && Math.abs(view.scale - 1) < 0.01) document.body.style.height = `${view.height}px`;
}
view?.addEventListener('resize', fitScreen);
fitScreen();

function follow(change) {
  change();
  toNewest();
  keepSoon();
}

function newLine(from = FROM, to = TO) {
  const root = document.createElement('div');
  root.className = 'line live';
  const es = document.createElement('p');
  es.className = 'es';
  es.lang = to;
  es.onclick = () => readAloud(line);
  const en = document.createElement('p');
  en.className = 'en';
  en.lang = from;
  root.append(es, en);
  const line = { id: nextLine++, root, es, en, from, to, at: Date.now() };
  return line;
}

function addLine() {
  const line = newLine();
  lines.set(line.id, line);
  follow(() => {
    $('intro').hidden = true;
    $('lines').append(line.root);
    while (lines.size > MAX_LINES) {
      const [id, oldest] = lines.entries().next().value;
      oldest.root.remove();
      lines.delete(id);
    }
  });
  return line;
}

// ---------- The conversation, kept on this phone ----------

const KEPT = 'conversation';
function shownLines() {
  return [...lines.values()].filter((l) => l.es.textContent.trim()).map((l) => ({
    from: l.from, to: l.to, heard: l.en.textContent, shown: l.es.textContent, at: l.at, hidden: l.root.hidden,
    who: l.who ? (l.person ? names.get(l.person) || `${PERSON} ${l.person}` : l.label || '') : null, // '' is "not sure who"
  }));
}
let keepTimer = null;
function keepNow() {
  clearTimeout(keepTimer);
  keepTimer = null;
  if (!restored) return; // nothing was read yet: do not write over it
  if (lines.size) store.set(KEPT, pack(shownLines().map(({ hidden, ...line }) => line)));
  else store.remove(KEPT);
}
function keepSoon() { keepTimer ??= setTimeout(keepNow, 2000); }
addEventListener('pagehide', keepNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) keepNow(); });

// Puts back what was on screen before a reload, or before the phone closed the app.
let restored = false;
function restoreLines() {
  const saved = unpack(store.get(KEPT, '[]'));
  restored = true;
  if (!saved.length) return store.remove(KEPT);
  follow(() => {
    $('intro').hidden = true;
    for (const { from, to, heard, shown, who, at } of saved) {
      const line = newLine(from, to);
      line.root.classList.remove('live');
      line.es.textContent = shown;
      line.en.textContent = heard;
      Object.assign(line, { at, past: true });
      if (who !== null) {
        // Numbers start again each time the app opens, but names stay.
        line.person = [...names].find(([, name]) => name === who)?.[0] ?? null;
        Object.assign(line, { heard: true, told: true, label: who });
        addWho(line);
      }
      lines.set(line.id, line);
      $('lines').append(line.root);
    }
    const divider = document.createElement('p');
    divider.className = 'divider';
    const last = new Date(saved[saved.length - 1].at);
    const time = last.toLocaleTimeString(UI_LANGUAGE, { hour: '2-digit', minute: '2-digit' });
    divider.textContent = tr(`Until ${time}`, `Hasta las ${time}`);
    $('lines').append(divider);
    showNames();
  });
}

function removeLine(line) {
  film.remove(line.id, performance.now());
  line.root.remove();
  lines.delete(line.id);
}

function lineFor(english) {
  current ??= addLine();
  follow(() => { current.en.textContent = english; });
  return current;
}

function showSpeaking(text, likely = false) {
  const line = lineFor(text);
  worker?.postMessage({ type: 'translate', line: line.id, final: false, likely, text });
}

function showSpoken(text, sound = null) {
  const line = lineFor(tidyHeard(text));
  current = null;
  line.sound = sound;
  translateFinal(line, text);
  return line;
}

// A finished line: the phone translates it straight away, and the cloud, when
// switched on, sends a better one a moment later.
function translateFinal(line, text) {
  worker?.postMessage({ type: 'translate', line: line.id, final: true, text });
  askCloud(line, text);
  forgetSound(4); // the newest lines may still be joined or divided, and sent again
}

// The sound of a line is only ever in memory, and only while it may be needed.
function forgetSound(keep = 0) {
  for (const line of [...lines.values()].slice(0, keep ? -keep : undefined)) line.sound = null;
}

const segmenter = new Segmenter({ onLive: showSpeaking, onFinal: showSpoken });

// What the page heard by itself.
function showHeard(data) {
  if (data.type === 'trouble') return console.error(data.message);
  if (data.type === 'profile') return profileAnswer?.(data);
  if (data.type === 'voice') return showPerson(data);
  if (data.type === 'split') return splitLine(data);
  if (data.type === 'speaking') return showTalking(data);
  if (data.type !== 'heard') return;
  if (!data.final) {
    // Someone else has taken over: do not add their words to a chosen person's line.
    if (current?.held) return;
    showSpeaking(data.text, data.likely);
    current.heard = true;
    return showFocus();
  }
  if (data.text) {
    const line = showSpoken(data.text, soundOn() ? data.sound : null);
    Object.assign(line, { heard: true, raw: data.text, begin: data.begin, end: data.end });
    phrases.set(data.phrase, line);
    return showFocus();
  }
  if (current) removeLine(current); // it turned out to be noise
  current = null;
}

// ---------- Models that run on this device ----------

let worker = null;        // translates
let ears = null;          // listens, when the page has to do that itself
let translatorReady = false; // everything needed has loaded
const loaded = { worker: 0, ears: 0 };
const TOTAL = OWN_EARS ? (FROM === 'es' ? 195e6 : 258e6) : 113e6;
const savedFlag = (from) => (OWN_EARS ? 'app-saved' : 'translator-saved') + (from === 'es' ? '-es' : '');
const SAVED = savedFlag(FROM);
// One download brings both ways: once this way is ready, the other way's files
// come quietly, so switching later needs no second download.
const OTHER = TO; // the other way listens to the language this way shows
const OTHER_SIZE = WAYS[OTHER].size.translator + (OWN_EARS ? WAYS[OTHER].size.listener : 0);
let otherWay = null; // how far the other way has come, in percent, while it downloads
let firstTime = store.get(SAVED, '') !== '1'; // shows the welcome screen until the first download

// The round button: start and stop listening, or download before that.
function setMain(label, { on = false, disabled = false } = {}) {
  $('main-label').textContent = label;
  $('main').classList.toggle('on', on);
  showControls();
  $('main').disabled = disabled;
}

function loadTranslator() {
  if (worker) return;
  store.set('loading', '1');
  const getting = firstTime ? tr('Downloading…', 'Descargando…') : tr('Getting ready…', 'Preparando…');
  setMain(getting, { disabled: true });
  say(getting);
  // One after the other: an iPhone may not have the memory to load both at once.
  worker = loadModel('./worker.js', 'worker', () => {
    if (OWN_EARS) ears = loadModel('./ears.js', 'ears', allLoaded);
    else allLoaded();
  }, (data) => {
    if (data.type === 'translation' || data.type === 'failed') showTranslation(data);
  });
}

function loadModel(file, name, whenReady, onMessage = showHeard) {
  const model = new Worker(file, { type: 'module' });
  model.onerror = () => translatorFailed();
  model.onmessage = ({ data }) => {
    if (data.type === 'worker-ready') model.postMessage({ type: 'load', from: FROM, voices: voicesOn, names: usedNames, ignoreOther: store.get('ignore-other', '1') === '1', sound: soundOn() });
    else if (data.type === 'progress') {
      loaded[name] = data.loaded;
      showProgress();
    } else if (data.type === 'ready') whenReady();
    else if (data.type === 'load-error') translatorFailed(data.message);
    else onMessage(data);
  };
  return model;
}

function showProgress() {
  const percent = Math.min(99, Math.floor(((loaded.worker + loaded.ears) / TOTAL) * 100));
  if ($('bar').value >= percent && !$('bar').hidden) return;
  $('bar').hidden = false;
  $('bar').value = percent;
  say(`${firstTime ? tr('Downloading', 'Descargando') : tr('Getting ready', 'Preparando')}… ${percent} %`);
}

function allLoaded() {
  translatorReady = true;
  firstTime = false;
  store.remove('loading');
  store.set(SAVED, '1');
  navigator.storage?.persist?.().catch(() => {});
  $('bar').hidden = true;
  showIdle();
  getOtherWay();
}

async function getOtherWay() {
  if (store.get(savedFlag(OTHER), '') === '1' || otherWay !== null) return;
  otherWay = 0;
  try {
    await fetchWay(OTHER, {
      listener: OWN_EARS,
      base: location.href,
      progress: (fraction) => {
        const percent = Math.floor(fraction * 100);
        if (percent !== otherWay) { otherWay = percent; showReady(); }
      },
    });
    store.set(savedFlag(OTHER), '1');
  } catch (e) {
    console.warn('The other way did not download; it tries again next time.', e?.message || e);
  }
  otherWay = null;
  showReady();
}

const readyText = () => (otherWay === null ? tr('Ready', 'Listo')
  : tr(`Ready. Also downloading ${LANGUAGE[OTHER]} → ${LANGUAGE[FROM]}: ${otherWay} %`,
    `Listo. Descargando también ${LANGUAGE[OTHER]} → ${LANGUAGE[FROM]}: ${otherWay} %`));

// Waiting, with nothing more important to say.
function showReady() {
  if (translatorReady && !wanted && !menuOpen && !$('status').classList.contains('problem')) say(readyText());
}

// Can the app's site and the library's be reached? sw.js keeps no copy of itself,
// so asking for it always goes to the site.
const LIBRARY = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const answers = (url) => fetch(url, { cache: 'no-cache' }).then((r) => r.ok, () => false);
const online = async () => (await Promise.all([answers('./sw.js'), answers(LIBRARY)])).every(Boolean);

let failing = false;
async function translatorFailed(message) {
  if (message) console.error(message);
  if (translatorReady) return say(tr('The translator stopped. Close and reopen this page to continue.', 'El traductor se ha parado. Cierra y vuelve a abrir esta página para seguir.'), true);
  if (failing) return; // both models may say so
  failing = true;
  // Not the internet: maybe memory. Going back to one core is for good, and needs
  // the site for reloading, so be sure that it is not a bad connection.
  const memory = !/fetch|network|connection/i.test(message || '') && await online();
  failing = false;
  if (memory && tryOneCore()) return;
  store.remove('loading');
  worker?.terminate();
  ears?.terminate();
  worker = ears = null;
  loaded.worker = loaded.ears = $('bar').value = 0;
  $('bar').hidden = true;
  setMain(tr('Try again', 'Reintentar'));
  say(tr('The download did not finish. Check the internet connection and try again.', 'La descarga no ha terminado. Comprueba la conexión a internet y vuelve a intentarlo.'), true);
}

function showTranslation(data) {
  const line = lines.get(data.line);
  if (!line) return;
  if (data.final && line.cloud && line.cloud === line.asked) return; // the cloud's is already there
  if (data.type === 'failed') {
    if (data.final) follow(() => { line.es.textContent = line.en.textContent; line.root.classList.remove('live'); toFilm(line, true); });
    return;
  }
  // A late guess must not overwrite the settled translation.
  if (!data.final && !line.root.classList.contains('live')) return;
  follow(() => {
    delete line.es.dataset.by; // the phone's words, not the cloud's
    line.es.textContent = data.final ? data.text : (line.steady ??= new Steady()).next(data.text);
    if (data.final) line.root.classList.remove('live');
    toFilm(line, data.final);
  });
}

// ---------- Cloud translation, only when switched on ----------

let cloud = CLOUDS[store.get('cloud', 'off')] ? store.get('cloud', 'off') : 'off';
const cloudKey = (which) => store.get(`cloud-key-${which}`, '');
const cloudOn = () => cloud !== 'off' && !!cloudKey(cloud);
let cloudProblem = '';

// Sending the sound too: a switch of its own, off until someone turns it on, and
// never part of a family link. Only Gemini can hear, and only when the page does
// the listening is there any sound to send.
let soundWanted = OWN_EARS && store.get('send-sound', '0') === '1';
const canSendSound = () => cloudOn() && !!CLOUDS[cloud].hears;
const soundOn = () => soundWanted && OWN_EARS && canSendSound();
const SOUND_REST = 60e3;  // after two failures in a row, only text for this long
let soundTroubles = 0;
let soundRestUntil = 0;

function whoSaid(line) {
  if (!line.person) return 'someone';
  return names.get(line.person) || `person ${line.person}`;
}

async function askCloud(line, text) {
  if (!cloudOn()) return;
  const which = cloud;
  const ask = line.asked = (line.asked || 0) + 1;
  const earlier = [];
  for (const l of lines.values()) {
    if (l === line) break;
    if (l.past) continue; // from before the app was opened: maybe another conversation
    const said = l.en.textContent.trim();
    if (said && !l.root.classList.contains('live')) earlier.push({ who: whoSaid(l), text: said });
  }
  const sound = soundOn() && Date.now() >= soundRestUntil ? line.sound : null;
  let soundTrouble = null;
  try {
    const out = await cloudTranslate(which, cloudKey(which), {
      from: FROM, to: TO, text: tidyHeard(text), who: whoSaid(line), earlier: earlier.slice(-EARLIER),
      sound, onSoundTrouble: (e) => { soundTrouble = e; },
    });
    if (cloudProblem) {
      cloudProblem = '';
      say(wanted ? tr('Listening…', 'Escuchando…') : readyText());
    }
    if (sound) countSoundTrouble(soundTrouble);
    if (out && keyState.ok !== true) setKeyState(which, true, tr(`The ${CLOUDS[which].name} key works.`, `La clave de ${CLOUDS[which].name} funciona.`));
    if (!out || line.asked !== ask || !lines.has(line.id) || cloud !== which) return;
    line.cloud = ask;
    follow(() => {
      line.es.dataset.by = CLOUDS[which].name;
      line.es.textContent = out;
      line.root.classList.remove('live');
      toFilm(line, true);
    });
  } catch (e) {
    showCloudProblem(e, CLOUDS[which].name);
    if (e?.kind === 'key' || e?.kind === 'credit') setKeyState(which, false, (CLOUD_PROBLEM[e.kind])(CLOUDS[which].name));
  }
}

// The text got through but the sound did not. Trying it on every line would hold
// each one up, so after two in a row the sound rests for a while.
function countSoundTrouble(e) {
  if (!e) { soundTroubles = 0; return; }
  console.warn('Sound for Gemini:', e.kind, e.message);
  if (++soundTroubles < 2 || !soundOn()) return;
  soundTroubles = 0;
  soundRestUntil = Date.now() + SOUND_REST;
  cloudProblem = tr('The sound is not getting through to Google. Sending only the text for a minute.', 'El sonido no llega a Google. Durante un minuto se envía solo el texto.');
  say(cloudProblem, true);
}

const CLOUD_PROBLEM = {
  key: (name) => tr(`${name} did not accept the key.`, `${name} no ha aceptado la clave.`),
  credit: (name) => tr(`${name} credit has run out, or it is over its limit for now.`, `Se ha acabado el crédito de ${name}, o ha pasado su límite por ahora.`),
  busy: (name) => tr(`${name} is busy.`, `${name} está ocupado.`),
  slow: (name) => tr(`${name} is slow to answer.`, `${name} tarda en responder.`),
  network: (name) => tr(`${name} cannot be reached. Check the internet.`, `No se puede conectar con ${name}. Comprueba internet.`),
  other: (name) => tr(`${name} did not answer.`, `${name} no ha respondido.`),
};
function showCloudProblem(e, name) {
  console.warn('Cloud translation:', e?.kind, e?.message);
  const fix = e?.kind === 'key' ? tr(' Check the key in Settings.', ' Revisa la clave en Ajustes.') : '';
  const problem = `${(CLOUD_PROBLEM[e?.kind] || CLOUD_PROBLEM.other)(name)}${fix}${tr(' Using the on-phone translation.', ' Se usa la traducción del móvil.')}`;
  if (problem === cloudProblem) return;
  cloudProblem = problem;
  say(problem, true);
}

const CLOUD_NOTE = {
  off: tr('On phone is free and private: nothing leaves this phone. Gemini and Claude are more accurate and use your own paid key.',
    'En el móvil es gratis y privado: nada sale de este móvil. Gemini y Claude son más precisos y usan tu propia clave de pago.'),
  gemini: tr('Each finished line, and the 8 before it, is sent as text to Google. Never the sound. Google does not train on it and keeps it up to 55 days. About 5 to 9 US cents an hour, from your own credit.',
    'Cada frase terminada, y las 8 anteriores, se envía como texto a Google. Nunca el sonido. Google no entrena con ello y lo guarda hasta 55 días. Unos 5 a 9 céntimos de dólar por hora, de tu propio crédito.'),
  claude: tr('Each finished line, and the 8 before it, is sent as text to Anthropic. Never the sound. Anthropic does not train on it and keeps it 30 days. About 2 to 4 US cents an hour, from your own credit.',
    'Cada frase terminada, y las 8 anteriores, se envía como texto a Anthropic. Nunca el sonido. Anthropic no entrena con ello y lo guarda 30 días. Unos 2 a 4 céntimos de dólar por hora, de tu propio crédito.'),
};

// Instead of the Gemini note above, while the sound is sent too.
const SOUND_NOTE = tr('Each finished line is sent to Google as text and as sound, with the voices in it, plus the text of the 8 lines before it. Google does not train on it and keeps it up to 55 days. About 16 US cents an hour, from your own credit.',
  'Cada frase terminada se envía a Google como texto y como sonido, con las voces que haya, además del texto de las 8 anteriores. Google no entrena con ello y lo guarda hasta 55 días. Unos 16 céntimos de dólar por hora, de tu propio crédito.');

function showSoundSwitch() {
  $('sound-part').hidden = !canSendSound();
  $('send-sound').checked = soundOn();
  $('send-sound').disabled = !OWN_EARS;
  $('sound-note').textContent = OWN_EARS
    ? tr('Off unless you turn it on. When on, the voices of everyone the app hears go to Google, not only their words, so tell people first. Gemini can then correct words the phone misheard. Its answer takes a little longer. If the sound does not get through, only the text is sent.',
      'Desactivado si no lo activas. Al activarlo, las voces de todas las personas que oiga la app van a Google, no solo sus palabras, así que avísales antes. Así Gemini puede corregir palabras que el móvil ha oído mal. Su respuesta tarda un poco más. Si el sonido no llega, se envía solo el texto.')
    : tr('To use this, open the app from the Home Screen or turn on Names: in a Safari tab, the app does not get the sound.',
      'Para usarlo, abre la app desde la pantalla de inicio o activa Nombres: en una pestaña de Safari, la app no recibe el sonido.');
}

// The listener hands over sound only while it is wanted.
function tellSound() {
  if (!soundOn()) forgetSound();
  soundTroubles = soundRestUntil = 0;
  ears?.postMessage({ type: 'sound', on: soundOn() });
}

$('send-sound').onchange = () => {
  soundWanted = $('send-sound').checked;
  store.set('send-sound', soundWanted ? '1' : '0');
  showCloudNote();
  showCloudOn();
};

function showCloudNote() {
  $('cloud-note').textContent = (soundOn() ? SOUND_NOTE : CLOUD_NOTE[cloud]) + (cloud === 'off' ? '' : tr(' The key stays on this phone. The on-phone translation shows first, and stays if the cloud is slow or offline.', ' La clave se queda en este móvil. Primero sale la traducción del móvil, y se queda si la nube tarda o no hay conexión.'));
}

function showCloud() {
  for (const button of document.querySelectorAll('.clouds button')) {
    button.setAttribute('aria-checked', String(button.dataset.cloud === cloud));
  }
  $('key-group').hidden = cloud === 'off';
  showCloudNote();
  for (const input of document.querySelectorAll('.cloud-key-input')) {
    if (cloud === 'off' || input === document.activeElement) continue;
    input.value = cloudKey(cloud);
    input.placeholder = tr(`Paste a ${CLOUDS[cloud].name} key or family link`, `Pega una clave de ${CLOUDS[cloud].name} o un enlace familiar`);
    input.setAttribute('aria-label', tr(`${CLOUDS[cloud].name} key`, `Clave de ${CLOUDS[cloud].name}`));
  }
  $('cloud-result').hidden = true;
  showCloudOn();
  checkKey();
}

// The sign at the top, the privacy words, and the family link need a working key.
function showCloudOn() {
  $('way').textContent = `${LANGUAGE[FROM]} → ${LANGUAGE[TO]}${cloudOn() ? ` · ${CLOUDS[cloud].name}` : ''}${soundOn() ? tr(' + sound', ' + sonido') : ''}`;
  $('way').classList.toggle('long', soundOn());
  showSoundSwitch();
  tellSound();
  $('share-row').hidden = !cloudOn();
  // The first screen asks for the key only while it is missing.
  $('welcome-key-group').hidden = cloud === 'off' || (cloudOn() && document.activeElement?.closest?.('#welcome-key-group') == null);
  $('pick-note').textContent = cloud === 'off'
    ? tr('On phone is free and private. Gemini and Claude are more accurate, with your own key.', 'En el móvil es gratis y privado. Gemini y Claude son más precisos, con tu propia clave.')
    : soundOn() ? tr(`${CLOUDS[cloud].name} gets the text and the sound of each line, voices included. Change it in Settings.`, `${CLOUDS[cloud].name} recibe el texto y el sonido de cada frase, voces incluidas. Puedes cambiarlo en Ajustes.`)
    : cloudOn() ? tr(`${CLOUDS[cloud].name} translates the text of each line. Change it any time above the red button.`, `${CLOUDS[cloud].name} traduce el texto de cada frase. Puedes cambiarlo cuando quieras encima del botón rojo.`)
      : tr(`Paste your ${CLOUDS[cloud].name} key to use it.`, `Pega tu clave de ${CLOUDS[cloud].name} para usarlo.`);
  showMode();
  showKeyState();
}

// Changing engine, also while listening: the next finished line uses the new one.
function setCloud(which, fromSubtitles = false) {
  if (which !== cloud) {
    cloud = which;
    store.set('cloud', cloud);
    if (lines.size) follow(() => document.body.classList.add('comparing')); // now say who wrote each line
    cloudProblem = '';
    showCloud();
    if (wanted) say(`${tr('Listening…', 'Escuchando…')} ${cloud === 'off' ? tr('On phone', 'En el móvil') : CLOUDS[cloud].name}`);
  }
  // No key yet: from the subtitles, open Settings where it goes.
  if (fromSubtitles && cloud !== 'off' && !cloudKey(cloud)) {
    $('settings').click();
    $('cloud-key').focus();
  }
}

for (const button of document.querySelectorAll('.clouds button')) {
  button.onclick = () => setCloud(button.dataset.cloud, !!button.closest('#engines'));
}
for (const input of document.querySelectorAll('.cloud-key-input')) {
  input.oninput = () => {
    const key = input.value.trim();
    // A family link pasted here sets everything up, as opening it would have.
    const family = key.includes('#family=') && readFamilyCode(key.slice(key.indexOf('#')));
    if (family) {
      store.remove('family-seen');
      useFamilyCode(family);
      if (!standalone) leaveFamilyCookie(key.slice(key.indexOf('#')));
      input.value = '';
      input.blur();
      cloud = family.cloud;
      showCloud();
      return;
    }
    if (key) store.set(`cloud-key-${cloud}`, key);
    else store.remove(`cloud-key-${cloud}`);
    $('cloud-result').hidden = true;
    showCloudOn();
    clearTimeout(keyTimer);
    keyTimer = setTimeout(checkKey, 1200); // once the whole key is in
  };
  input.onblur = () => showCloudOn();
}

// A link that sets this up on someone else's phone, with this key and its credit.
$('cloud-share').onclick = async () => {
  if (!cloudOn()) return;
  // Every key this phone has, so the family can switch engines too.
  const keys = {};
  for (const name of Object.keys(CLOUDS)) if (cloudKey(name)) keys[name] = cloudKey(name);
  const names = Object.keys(keys).map((name) => CLOUDS[name].name).join(tr(' and ', ' y '));
  const several = Object.keys(keys).length > 1;
  const sure = confirm(tr(`This link turns on ${names} on another phone, with your ${several ? 'keys' : 'key'} and your credit. Anyone who has the link can use that credit, so send it only to family.`, `Este enlace activa ${names} en otro móvil, con ${several ? 'tus claves' : 'tu clave'} y tu crédito. Cualquiera que tenga el enlace puede usar ese crédito, así que envíalo solo a la familia.`));
  if (!sure) return;
  const url = `${new URL('./', location.href).href}?app#family=${familyCode(cloud, keys)}`;
  const result = $('cloud-result');
  result.classList.remove('problem');
  try {
    if (navigator.share) {
      await navigator.share({ title: tr('Live subtitles', 'Subtítulos en directo'), text: tr('Live subtitles. Open this link, then add it to the Home Screen.', 'Subtítulos en directo. Abre este enlace y añádelo a la pantalla de inicio.'), url });
      return;
    }
  } catch (e) {
    if (e?.name === 'AbortError') return; // they closed the share sheet
  }
  try {
    await navigator.clipboard.writeText(url);
    result.textContent = tr('Link copied. Paste it into a message to your family.', 'Enlace copiado. Pégalo en un mensaje a tu familia.');
  } catch {
    result.classList.add('problem');
    result.textContent = tr('The link could not be copied on this device.', 'No se ha podido copiar el enlace en este dispositivo.');
  }
  result.hidden = false;
};
$('cloud-check').onclick = () => {
  if (cloudOn()) return checkKey({ again: true });
  const result = $('cloud-result');
  result.hidden = false;
  result.classList.remove('problem');
  result.textContent = tr('Paste the key first.', 'Primero pega la clave.');
};

// ---------- Is the key working? ----------

// Checked by itself when the app opens, when the engine or the key changes, and
// after a long break: one tiny translation, a tiny fraction of a cent. Real
// translations keep the answer up to date too. Shown as a dot after the
// engine's name at the top, and in words on the first screen and in Settings.
const RECHECK = 30 * 60e3;
let keyState = { cloud: null, key: '', ok: null, text: '', at: 0, checking: false };
let keyChecks = 0;
let keyTimer = null;
const clock = () => new Date().toLocaleTimeString(UI_LANGUAGE, { hour: '2-digit', minute: '2-digit' });

function setKeyState(which, ok, text) {
  keyState = { cloud: which, key: cloudKey(which), ok, text: `${text} ${tr('Checked at', 'Comprobado a las')} ${clock()}.`, at: Date.now(), checking: false };
  showKeyState();
}

async function checkKey({ again = false } = {}) {
  if (!cloudOn()) return showKeyState();
  const which = cloud;
  const key = cloudKey(which);
  const known = keyState.cloud === which && keyState.key === key;
  if (!again && known && (keyState.checking || Date.now() - keyState.at < RECHECK)) return;
  const check = ++keyChecks;
  keyState = { cloud: which, key, ok: known ? keyState.ok : null, text: tr('Checking the key…', 'Comprobando la clave…'), at: Date.now(), checking: true };
  showKeyState();
  const name = CLOUDS[which].name;
  let ok = null;
  let text;
  try {
    const out = await cloudTranslate(which, key, { from: FROM, to: TO, text: FROM === 'es' ? 'hola cómo estás' : 'hi how are you', who: 'someone', earlier: [] });
    ok = !!out;
    text = out ? tr(`The ${name} key works: “${out}”`, `La clave de ${name} funciona: «${out}»`)
      : tr(`${name} answered, but not with a translation.`, `${name} ha respondido, pero no con una traducción.`);
  } catch (e) {
    // No internet, or a slow moment, says nothing about the key itself.
    ok = e?.kind === 'key' || e?.kind === 'credit' ? false : null;
    text = (CLOUD_PROBLEM[e?.kind] || CLOUD_PROBLEM.other)(name);
  }
  if (check !== keyChecks || cloudKey(which) !== key) return; // a newer check is on its way
  setKeyState(which, ok, text);
}

function showKeyState() {
  const mine = cloudOn() && keyState.cloud === cloud && keyState.key === cloudKey(cloud);
  const state = !mine ? 'unknown' : keyState.checking ? 'checking' : keyState.ok === true ? 'good' : keyState.ok === false ? 'bad' : 'unknown';
  const way = $('way');
  if (cloudOn()) way.dataset.key = state;
  else delete way.dataset.key;
  way.setAttribute('aria-label', way.textContent + (mine && keyState.text ? `. ${keyState.text}` : ''));
  for (const place of document.querySelectorAll('.key-state')) {
    place.hidden = !mine;
    place.textContent = mine ? keyState.text : '';
    place.dataset.state = state;
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkKey(); }); // after a long break

// ---------- Listening ----------

let wanted = false;   // the person wants it listening
let recogniser = null;
let quickEnds = 0;
let wakeLock = null;

async function keepAwake(on) {
  try {
    if (on && !wakeLock) {
      wakeLock = await navigator.wakeLock?.request('screen');
      wakeLock?.addEventListener('release', () => { wakeLock = null; });
    } else if (!on) await wakeLock?.release();
  } catch { /* not supported, or low power mode */ }
}

function listen() {
  const r = new Recognition();
  recogniser = r;
  r.lang = FROM === 'es' ? 'es-ES' : 'en-US';
  r.continuous = true;
  r.interimResults = true;
  r.maxAlternatives = 1;
  const startedAt = Date.now();
  let heard = false;

  r.onstart = () => { if (r === recogniser) say(tr('Listening…', 'Escuchando…')); };
  r.onresult = (e) => {
    if (r !== recogniser) return;
    heard = true;
    quickEnds = 0;
    let text = '';
    for (const result of e.results) text += ' ' + result[0].transcript;
    segmenter.update(text, e.results[e.results.length - 1].isFinal);
  };
  r.onerror = (e) => {
    if (r !== recogniser) return;
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      stop();
      say(tr('Microphone or speech recognition is blocked. Allow the microphone for this page, and turn on Dictation in Settings › General › Keyboard.', 'El micrófono o el reconocimiento de voz están bloqueados. Permite el micrófono para esta página y activa Dictado en Ajustes › General › Teclado.'), true);
    } else if (e.error === 'audio-capture') {
      stop();
      say(tr('No microphone is available. Close other apps that use it and try again.', 'No hay ningún micrófono disponible. Cierra otras apps que lo usen y vuelve a intentarlo.'), true);
    } else if (e.error === 'network') {
      say(tr('Speech recognition lost its connection. Reconnecting…', 'El reconocimiento de voz ha perdido la conexión. Reconectando…'), true);
    }
  };
  r.onend = () => {
    if (r !== recogniser) return;
    recogniser = null;
    segmenter.endSession();
    if (!wanted) return;
    // Recognition ends by itself after silence or about a minute: carry on.
    if (!heard && Date.now() - startedAt < 1500) quickEnds++;
    if (quickEnds >= 5) {
      stop();
      return say(tr('Listening keeps stopping. Tap the red button to try again.', 'La escucha se para una y otra vez. Toca el botón rojo para volver a intentarlo.'), true);
    }
    setTimeout(() => { if (wanted && !recogniser && !document.hidden) tryListen(); }, 200 + quickEnds * 500);
  };
  r.start();
}

const mic = new Microphone();
let micWatch = null;
let micRetry = null;
let micWorked = false; // it has heard something since the red button was tapped
let micTries = 0;      // how often it was started again since it last heard

function listenHere() {
  let pieces = 0;
  let lastPiece = 0;
  clearTimeout(micRetry);
  mic.start({
    onPiece(piece) {
      if (!pieces++) {
        say(tr('Listening…', 'Escuchando…'));
        micWorked = true;
      }
      if (pieces === 20) micTries = 0; // two seconds of sound: it is really back
      lastPiece = Date.now();
      if (readingAloud) return; // it would hear itself
      showLevel(piece);
      ears.postMessage({ type: 'audio', piece }, [piece]);
    },
    onLost: () => micLost('no-mic'),
  }).then(() => {
    // A call or another app can cut the sound without any warning.
    lastPiece = Date.now();
    clearInterval(micWatch);
    micWatch = setInterval(() => {
      if (!document.hidden && Date.now() - lastPiece > 3000) micLost(pieces ? 'no-mic' : 'silent');
    }, 1000);
  }, (reason) => { if (reason !== 'stopped') micLost(reason); });
}

// How loud the microphone hears the room right now, so that people can see
// whether the phone is near enough. 0 is silence, 1 is someone close by.
let level = 0;
function showLevel(piece) {
  let sum = 0;
  for (const v of new Float32Array(piece)) sum += v * v;
  const decibels = 10 * Math.log10(sum / (piece.byteLength / 4) + 1e-12);
  const now = Math.max(0, Math.min(1, (decibels + 75) / 50));
  level = now > level ? now : level * 0.8 + now * 0.2;
  $('main').style.setProperty('--level', level.toFixed(3));
}

const STOPPED = {
  blocked: tr('The microphone is blocked. Allow it for this page, then tap the red button.', 'El micrófono está bloqueado. Permítelo para esta página y toca el botón rojo.'),
  'no-mic': tr('The microphone stopped. Close other apps that use it, then tap the red button.', 'El micrófono se ha parado. Cierra otras apps que lo usen y toca el botón rojo.'),
  silent: tr('The microphone did not start. Tap the red button again.', 'El micrófono no ha arrancado. Vuelve a tocar el botón rojo.'),
};

// A call, an alarm or Siri takes the microphone for a moment. Nobody may be
// looking at the phone, so start again by itself a few times before giving up.
const MIC_WAITS = [500, 2000, 5000, 10000];
function micLost(reason) {
  if (!wanted) return;
  if (!micWorked || reason === 'blocked' || micTries >= MIC_WAITS.length) return giveUp(reason);
  stopListeningHere();
  say(tr('The microphone was interrupted. Starting again…', 'El micrófono se ha interrumpido. Volviendo a empezar…'), true);
  micRetry = setTimeout(() => { if (wanted && !document.hidden) listenHere(); }, MIC_WAITS[micTries++]);
}

function giveUp(reason) {
  stop();
  say(STOPPED[reason], true);
}

function stopListeningHere() {
  clearInterval(micWatch);
  clearTimeout(micRetry);
  mic.stop();
  level = 0;
  $('main').style.setProperty('--level', 0);
  ears?.postMessage({ type: 'finish' });
}

function tryListen() {
  if (OWN_EARS) return listenHere();
  try {
    listen();
  } catch (e) {
    recogniser = null;
    stop();
    say(tr('Listening could not start. Tap the red button to try again.', 'No se ha podido empezar a escuchar. Toca el botón rojo para volver a intentarlo.'), true);
  }
}

// ---------- Reading a subtitle out loud ----------

const ALOUD = 'read-aloud';
let readingAloud = null; // the line being read
function readAloud(line) {
  if (!canSpeak || store.get(ALOUD, '0') !== '1') return;
  if (getSelection?.()?.toString()) return; // selecting words, not tapping
  readLine(line);
}
function readLine(line) {
  const text = line.es.textContent.trim();
  const again = line === readingAloud;
  hush();
  if (again || !text) return; // a second tap stops it
  readingAloud = line;
  line.root.classList.add('reading');
  // Meanwhile do not listen, or it would translate its own voice.
  if (wanted && OWN_EARS) ears?.postMessage({ type: 'finish' });
  else if (recogniser) {
    const r = recogniser;
    recogniser = null;
    segmenter.endSession();
    try { r.abort(); } catch { /* already stopped */ }
  }
  if (wanted) say(tr('Reading aloud…', 'Leyendo en voz alta…'));
  speak(text, line.to, () => {
    line.root.classList.remove('reading');
    // The room rings for a moment after the last word.
    setTimeout(() => {
      if (readingAloud !== line) return;
      readingAloud = null;
      if (!wanted) return;
      if (OWN_EARS) { if (mic.running) say(tr('Listening…', 'Escuchando…')); }
      else if (!recogniser && !document.hidden) tryListen();
    }, 300);
  });
}

function start() {
  hush();
  wanted = true;
  quickEnds = 0;
  micWorked = false;
  micTries = 0;
  setMain(tr('Stop listening', 'Dejar de escuchar'), { on: true });
  say(tr('Starting…', 'Empezando…'));
  tryListen();
  keepAwake(true);
}

function stop() {
  wanted = false;
  const r = recogniser;
  recogniser = null;
  try { r?.abort(); } catch { /* already stopped */ }
  if (OWN_EARS) stopListeningHere();
  segmenter.endSession();
  keepAwake(false);
  showIdle();
}

function showIdle() {
  document.body.classList.toggle('setup', (firstTime && !translatorReady) || menuOpen);
  if (menuOpen && translatorReady) {
    setMain(tr('Continue', 'Continuar'));
    return say('');
  }
  if (!translatorReady) {
    setMain(firstTime ? tr('Download', 'Descargar') : tr('Try again', 'Reintentar'));
    // Both ways, unless the other one is already on this phone.
    const bytes = TOTAL + (store.get(savedFlag(OTHER), '') === '1' ? 0 : OTHER_SIZE);
    const megabytes = Math.round(bytes / 1e7) * 10;
    return say(store.get(savedFlag(OTHER), '') === '1'
      ? tr(`Downloads once, about ${megabytes} MB. Wi-Fi is best.`, `Se descarga una sola vez, unos ${megabytes} MB. Mejor con wifi.`)
      : tr(`Downloads once, about ${megabytes} MB, for both ways. Wi-Fi is best.`, `Se descarga una sola vez, unos ${megabytes} MB, para los dos sentidos. Mejor con wifi.`));
  }
  setMain(tr('Start listening', 'Empezar a escuchar'));
  say(readyText());
}

document.addEventListener('visibilitychange', () => {
  if (!wanted) return;
  if (document.hidden) {
    if (OWN_EARS) stopListeningHere();
    try { recogniser?.abort(); } catch { /* already stopped */ }
  } else {
    keepAwake(true);
    if (!recogniser && (OWN_EARS || !readingAloud)) tryListen();
  }
});

// ---------- Back to the menu, to choose the other language ----------

let menuOpen = false;
function openMenu() {
  if (wanted) stop();
  menuOpen = true;
  $('settings-sheet').close();
  document.body.classList.add('setup');
  if (translatorReady) showIdle();
  $('welcome').scrollTop = 0;
}
function closeMenu() {
  menuOpen = false;
  if (translatorReady) showIdle();
  else document.body.classList.toggle('setup', firstTime);
}
$('back').onclick = openMenu;

$('main').onclick = () => {
  if (menuOpen) closeMenu();
  else if (wanted) stop();
  else if (!translatorReady) loadTranslator();
  else start();
};

// ---------- Who is speaking ----------

const COLOURS = ['#64d2ff', '#ff9f0a', '#30d158', '#ff6482', '#da8fff', '#ffd60a', '#66d4cf', '#ff8a7a'];
const colourOf = (person) => COLOURS[(person - 1) % COLOURS.length];
const people = new People();
const phrases = new Map(); // what was heard -> its line, until the voice is known
const names = new Map();   // person's number -> name
const chosen = new Set();  // numbers of the people to follow; empty means everyone
let naming = null;         // the number of the person being named
let usedNames = [];        // offered again as one tap
try { usedNames = JSON.parse(store.get('people', '[]')).filter((n) => typeof n === 'string'); } catch { /* start empty */ }
const present = new Set(); // the people heard since the app opened: only they are offered at the top

// Named voices are kept on this phone, so they are known from the first sentence
// next time. Nothing about them leaves the phone.
const VOICES_KEY = 'voice-profiles';
const toText = (numbers) => btoa(String.fromCharCode(...new Uint8Array(Float32Array.from(numbers).buffer)));
const fromText = (text) => new Float32Array(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer);
try {
  const saved = JSON.parse(store.get(VOICES_KEY, '[]'));
  const restored = saved.map(({ name, voice, heard }, i) => ({ id: i + 1, name, voice: fromText(voice), heard }))
    .filter((p) => typeof p.name === 'string' && p.voice.length > 0);
  people.restore(restored);
  for (const { id, name } of restored) names.set(id, name);
  usedNames = [...new Set([...usedNames, ...restored.map((p) => p.name)])].slice(-12);
} catch { store.remove(VOICES_KEY); }

function saveVoices() {
  const kept = people.saved(new Set(names.keys())).map(({ id, voice, heard }) => ({ name: names.get(id), voice: toText(voice), heard }));
  if (kept.length) store.set(VOICES_KEY, JSON.stringify(kept));
  else store.remove(VOICES_KEY);
}
let saveTimer = null;
const saveVoicesSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveVoices, 3000); };
document.addEventListener('visibilitychange', () => { if (document.hidden) saveVoices(); });

// Two people were heard in one phrase: give each their own line, in its place.
function splitLine({ phrase, parts }) {
  const line = phrases.get(phrase);
  phrases.delete(phrase);
  if (!line || !lines.has(line.id)) return;
  follow(() => {
    let last = line;
    const made = parts.map(({ phrase: part, text, begin, end, sound }, i) => {
      const own = i ? newLine() : line;
      if (i) last.root.after(own.root);
      last = own;
      Object.assign(own, { heard: true, raw: text, begin, end, sound: soundOn() ? sound : null });
      own.en.textContent = tidyHeard(text);
      phrases.set(part, own);
      translateFinal(own, text);
      return own;
    });
    film.split(line.id, made.slice(1).map((l) => l.id));
    // Keep the list in the order it is shown.
    const order = [...lines.values()].flatMap((l) => (l === line ? made : [l]));
    lines.clear();
    for (const l of order) lines.set(l.id, l);
    showFocus();
  });
}

function addWho(line) {
  line.who = document.createElement('button');
  line.who.className = 'who';
  line.who.disabled = !line.person; // too short to tell
  line.who.onclick = () => askName(line.person);
  line.root.prepend(line.who);
}

function showPerson({ phrase, voice, seconds }) {
  const line = phrases.get(phrase);
  phrases.delete(phrase);
  const [closest] = voice ? people.closest(voice) : [null];
  const person = voice ? people.whose(voice, seconds, new Set(names.keys())) : null;
  if (person) present.add(person);
  if (person && names.has(person)) saveVoicesSoon(); // their voice was learned a little more
  if (!line) return;
  line.person = person;
  line.closest = closest;
  line.told = true;
  addWho(line);
  follow(showNames);
  joinPrevious(line);
}

// A sentence that a pause cut in two, said by one person: put the second half
// back on the first half's line and translate them together.
function bothSounds(one, two) {
  const both = new Float32Array(one.length + two.length);
  both.set(one);
  both.set(two, one.length);
  return both;
}
const MOST_JOINED = 40; // words: more would not fit on screen as one subtitle
function joinPrevious(line) {
  if (!line.raw || !lines.has(line.id)) return;
  let before = null;
  for (const l of lines.values()) {
    if (l === line) break;
    before = l;
  }
  if (!before?.raw || !before.told || line.begin - before.end > 2.5) return;
  if (voicesOn && (!line.person || line.person !== before.person)) return;
  if (!joinable(before.raw, line.raw)) return;
  const text = joined(before.raw, line.raw);
  if (text.split(/\s+/).length > MOST_JOINED) return;
  before.raw = text;
  before.end = line.end;
  film.join(before.id, line.id, before.es.textContent.length, performance.now());
  before.sound = before.sound && line.sound ? bothSounds(before.sound, line.sound) : null; // half of it would mislead
  for (const [phrase, l] of phrases) if (l === line) phrases.set(phrase, before);
  follow(() => {
    removeLine(line);
    before.en.textContent = tidyHeard(text);
  });
  translateFinal(before, text);
}

function showNames() {
  let before = null;
  for (const line of lines.values()) {
    const speaker = line.person ?? (line.label || null);
    if (line.who) {
      const name = line.person ? names.get(line.person) || `${PERSON} ${line.person}` : line.label || tr('?', '¿?');
      line.who.textContent = name;
      line.who.setAttribute('aria-label', line.label && !line.person ? name : line.person ? tr(`${name}. Change name`, `${name}. Cambiar nombre`) : tr('Not sure who', 'No se sabe quién'));
      line.who.style.color = line.person ? colourOf(line.person) : '';
      line.root.classList.toggle('same', speaker !== null && speaker === before);
    }
    if (!passedOver(line)) before = speaker;
  }
  showFocus();
}

// The voice talking right now, while its words are still being guessed.
function showTalking({ voice }) {
  if (!chosen.size) return;
  current ??= addLine();
  current.heard = true;
  heardTalking(current, people.isChosen(voice, chosen));
  showFocus();
}

const passedOver = (line) => voicesOn && isOther(line, chosen);

function showFocus() {
  const focused = voicesOn && chosen.size > 0;
  if (focused !== ears?.following && ears) {
    ears.following = focused;
    ears.postMessage({ type: 'follow', on: focused });
  }
  let hidden = 0;
  for (const line of lines.values()) {
    const other = passedOver(line);
    if (other) hidden++;
    line.root.hidden = other;
  }
  markNewest();
  const chip = (label, on, onclick, colour) => {
    const button = document.createElement('button');
    const name = document.createElement('span');
    name.textContent = label;
    if (colour) {
      const dot = document.createElement('i');
      dot.style.background = colour;
      button.append(dot);
    }
    button.append(name);
    button.setAttribute('aria-pressed', on);
    button.onclick = onclick;
    return button;
  };
  const offered = [...names].filter(([person]) => present.has(person) || chosen.has(person));
  const key = JSON.stringify([voicesOn, offered, [...chosen], hidden]);
  if (key === $('focus').dataset.key) return;
  $('focus').dataset.key = key;
  $('focus').hidden = !voicesOn || !offered.length;
  $('focus').replaceChildren(
    chip(hidden ? tr(`Everyone (${hidden} hidden)`, `Todos (${hidden} ocultas)`) : tr('Everyone', 'Todos'), !focused, () => { chosen.clear(); follow(showNames); }),
    ...offered.map(([person, name]) => chip(name, chosen.has(person), () => {
      if (!chosen.delete(person)) chosen.add(person);
      follow(showNames);
    }, colourOf(person))),
  );
}

function askName(person) {
  naming = person;
  const name = names.get(person) || '';
  $('name-title').textContent = tr(`Who is ${name || `${PERSON} ${person}`}?`, `¿Quién es ${name || `${PERSON} ${person}`}?`);
  $('name').value = name;
  $('people').replaceChildren(...usedNames.map((used) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = used;
    button.onclick = () => setName(used);
    return button;
  }));
  $('name-dialog').showModal();
}

function setName(name) {
  $('name-dialog').close();
  if (!naming || !name) return;
  // The same name twice means one person was taken for two.
  const same = [...names].find(([person, used]) => used === name && person !== naming)?.[0];
  if (same) {
    people.join(same, naming);
    names.delete(naming);
    if (chosen.delete(naming)) chosen.add(same);
    if (present.delete(naming)) present.add(same);
    for (const line of lines.values()) if (line.person === naming) line.person = same;
  } else {
    names.set(naming, name);
  }
  usedNames = [...usedNames.filter((used) => used !== name), name].slice(-12);
  store.set('people', JSON.stringify(usedNames));
  saveVoices();
  showProfiles();
  worker?.postMessage({ type: 'names', names: usedNames }); // so they are written as given
  follow(showNames);
}

$('name-form').onsubmit = (e) => {
  e.preventDefault();
  setName($('name').value.trim());
};
$('name-cancel').onclick = () => $('name-dialog').close();

// ---------- Voice profiles: optional, each person recorded on purpose ----------

const recorder = new Microphone();
let recording = null;     // { name, pieces, timer }
let profileAnswer = null; // waits for the listener to describe the recorded voice
const LONGEST_RECORDING = 120; // seconds: stops by itself if Done is forgotten

function profileSays(text, kind = '') {
  $('profile-result').textContent = text;
  $('profile-result').className = kind;
}

function showProfiles() {
  $('profiles-count').textContent = names.size ? String(names.size) : '';
  $('profile-list').replaceChildren(...[...names].map(([person, name]) => {
    const item = document.createElement('li');
    const dot = document.createElement('i');
    dot.style.background = colourOf(person);
    const label = document.createElement('span');
    label.textContent = name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = tr('Delete', 'Borrar');
    remove.setAttribute('aria-label', tr(`Delete ${name}'s voice`, `Borrar la voz de ${name}`));
    remove.onclick = () => forgetVoice(person);
    item.append(dot, label, remove);
    return item;
  }));
}

function forgetVoice(person) {
  const name = names.get(person);
  if (!confirm(tr(`Forget ${name}'s voice? It is deleted from this phone.`, `¿Olvidar la voz de ${name}? Se borra de este móvil.`))) return;
  people.forget(person);
  names.delete(person);
  chosen.delete(person);
  present.delete(person);
  saveVoices();
  showProfiles();
  profileSays(tr(`${name}'s voice is deleted.`, `Se ha borrado la voz de ${name}.`));
  follow(showNames);
}

function readyToRecord() {
  $('profile-form').hidden = false;
  $('profile-reading').hidden = true;
}

$('profiles').onclick = () => {
  if (wanted) stop(); // the microphone is needed for the recording
  $('settings-sheet').close();
  readyToRecord();
  profileSays('');
  showProfiles();
  $('voices-dialog').showModal();
};
$('voices-done').onclick = () => $('voices-dialog').close();
$('voices-dialog').addEventListener('close', () => finishRecording(false));

$('profile-form').onsubmit = async (e) => {
  e.preventDefault();
  const name = $('profile-name').value.trim();
  if (!name) {
    profileSays(tr('Write their name first.', 'Primero escribe su nombre.'), 'problem');
    return $('profile-name').focus();
  }
  if (!ears) return profileSays(tr('The listener is still getting ready. Try again in a moment.', 'La escucha aún se está preparando. Vuelve a intentarlo en un momento.'), 'problem');
  if (recording) return;
  const pieces = [];
  recording = { name, pieces, timer: null };
  $('profile-form').hidden = true;
  $('profile-reading').hidden = false;
  profileSays(tr(`${name}: read one of these out loud, in a normal voice, then tap Done.`, `${name}: lee en voz alta uno de estos textos, con voz normal, y toca Listo.`));
  try {
    await recorder.start({ onPiece: (piece) => pieces.push(new Float32Array(piece.slice(0))), onLost: () => finishRecording(true) });
  } catch (reason) {
    recording = null;
    readyToRecord();
    return profileSays(reason === 'blocked' ? tr('The microphone is blocked. Allow it for this page, then try again.', 'El micrófono está bloqueado. Permítelo para esta página y vuelve a intentarlo.') : tr('The microphone did not start. Try again.', 'El micrófono no ha arrancado. Vuelve a intentarlo.'), 'problem');
  }
  if (!recording) return; // closed while the microphone was starting
  const began = Date.now();
  recording.timer = setInterval(() => {
    const seconds = (Date.now() - began) / 1000;
    if (seconds >= LONGEST_RECORDING) finishRecording(true);
  }, 200);
};
$('profile-stop').onclick = () => finishRecording(true);

async function finishRecording(keep) {
  if (!recording) return;
  const { name, pieces, timer } = recording;
  recording = null;
  clearInterval(timer);
  recorder.stop();
  if (!keep) return readyToRecord();
  $('profile-reading').hidden = true;
  profileSays(tr('Learning the voice…', 'Aprendiendo la voz…'));
  const sound = new Float32Array(pieces.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const piece of pieces) { sound.set(piece, at); at += piece.length; }
  const answer = await new Promise((resolve) => {
    profileAnswer = resolve;
    setTimeout(() => resolve({ voice: null, trouble: 'slow' }), 60000);
    ears.postMessage({ type: 'profile', sound: sound.buffer }, [sound.buffer]);
  });
  profileAnswer = null;
  readyToRecord();
  if (!answer.voice) {
    if (answer.trouble) console.error('Voice profile:', answer.trouble);
    return profileSays(answer.trouble ? tr('The voice could not be learned. Try again.', 'No se ha podido aprender la voz. Vuelve a intentarlo.') : tr('Too little speech was heard. Try again, reading closer to the phone.', 'Se ha oído muy poca voz. Vuelve a intentarlo, leyendo más cerca del móvil.'), 'problem');
  }
  const known = [...names].find(([, used]) => used === name)?.[0] ?? null;
  const person = people.teach(answer.voice, Math.min(answer.seconds, 12), known);
  names.set(person, name);
  usedNames = [...usedNames.filter((used) => used !== name), name].slice(-12);
  store.set('people', JSON.stringify(usedNames));
  worker?.postMessage({ type: 'names', names: usedNames });
  saveVoices();
  showProfiles();
  $('profile-name').value = '';
  profileSays(known ? tr(`${name}'s voice is saved. It was added to what the app already knew of them.`, `Se ha guardado la voz de ${name}. Se ha sumado a lo que la app ya conocía de su voz.`) : tr(`${name}'s voice is saved.`, `Se ha guardado la voz de ${name}.`), 'good');
  follow(showNames);
}
showProfiles();

// Change this with every update, so people can tell which one they have.
const VERSION = '23 December 2026, update 18';
const MONTHS = { January: 'enero', February: 'febrero', March: 'marzo', April: 'abril', May: 'mayo', June: 'junio', July: 'julio', August: 'agosto', September: 'septiembre', October: 'octubre', November: 'noviembre', December: 'diciembre' };
const VERSION_ES = VERSION.replace(/^(\d+) (\w+) (\d+), update (\d+)$/, (all, day, month, year, n) => `${day} de ${MONTHS[month]} de ${year}, actualización ${n}`);
for (const place of document.querySelectorAll('.version')) place.textContent = tr(`Version: ${VERSION}`, `Versión: ${VERSION_ES}`);

function showMode() {
  $('voices').checked = voicesOn;
  $('profiles-row').hidden = !voicesOn;
  document.body.classList.toggle('with-names', voicesOn);
  showFocus();
  const sound = OWN_EARS ? tr('No sound is sent anywhere.', 'No se envía ningún sonido.')
    : tr("Safari's speech recognition may send the sound to Apple.", 'El reconocimiento de voz de Safari puede enviar el sonido a Apple.');
  if (cloudOn()) {
    const { name, company } = CLOUDS[cloud];
    if (soundOn()) {
      const voices = tr(`The text and the sound of each line, with people's voices, go to ${company} for translation.`, `El texto y el sonido de cada frase, con las voces de las personas, van a ${company} para traducirlos.`);
      $('private-title').textContent = tr(`Voices are sent to ${company}`, `Las voces se envían a ${company}`);
      $('privacy').textContent = `${tr('Listening happens on this device.', 'La escucha se hace en este dispositivo.')} ${voices}`;
      $('privacy-2').textContent = `${tr(`${name} is on, with sound, paid from your credit.`, `${name} está activado, con sonido, pagado con tu crédito.`)} ${voices}`;
      return;
    }
    $('private-title').textContent = tr(`${name} translation is on`, `Traducción con ${name} activada`);
    $('privacy').textContent = tr(`Listening happens on this device. The text of each line goes to ${company} for translation. ${sound}`, `La escucha se hace en este dispositivo. El texto de cada frase va a ${company} para traducirlo. ${sound}`);
    $('privacy-2').textContent = tr(`${name} is on: each line's text goes to ${company}, paid from your credit. ${sound}`, `${name} está activado: el texto de cada frase va a ${company}, pagado con tu crédito. ${sound}`);
    return;
  }
  const privacy = OWN_EARS
    ? tr('Everything happens on this device. No sound is sent anywhere.', 'Todo se hace en este dispositivo. No se envía ningún sonido.')
    : tr("Translation happens on this device. Safari's speech recognition may send the sound to Apple.", 'La traducción se hace en este dispositivo. El reconocimiento de voz de Safari puede enviar el sonido a Apple.');
  $('private-title').textContent = tr('Free and private', 'Gratis y privado');
  $('privacy').textContent = privacy;
  $('privacy-2').textContent = `${tr('Free.', 'Gratis.')} ${privacy}`;
}

$('voices').onchange = () => {
  store.set('voices', voicesOn ? '0' : '1');
  if (!MUST_LISTEN) return location.reload(); // changes who does the listening
  voicesOn = !voicesOn;
  ears?.postMessage({ type: 'voices', on: voicesOn });
  follow(showMode);
};
// ---------- Controls ----------

// Until update 17 the starting size was saved as if it had been chosen, so the
// old starting sizes count as not chosen.
const oldSize = Number(store.get('size', 0));
let size = Number(store.get('text-size', 0)) || (![30, 48].includes(oldSize) && oldSize) || (Math.min(innerWidth, innerHeight) < 600 ? 36 : 56);
function setSize(next) {
  size = Math.max(20, Math.min(110, next));
  $('size').value = size;
  follow(() => document.documentElement.style.setProperty('--size', size + 'px'));
}
$('size').oninput = () => {
  setSize(Number($('size').value));
  store.set('text-size', size);
};
setSize(size);

function showEnglish(on) {
  follow(() => document.body.classList.toggle('with-english', on));
  $('english').checked = on;
  store.set('english', on ? '1' : '0');
}
$('english').onchange = () => showEnglish($('english').checked);

// Speech in the other language is left out, unless the family mixes languages.
$('ignore-other').checked = store.get('ignore-other', '1') === '1';
$('ignore-other-row').hidden = !OWN_EARS; // Safari's own recognition cannot tell
$('ignore-other').onchange = () => {
  store.set('ignore-other', $('ignore-other').checked ? '1' : '0');
  ears?.postMessage({ type: 'ignore-other', on: $('ignore-other').checked });
};
showEnglish(store.get('english', '0') === '1');

$('film-style').onchange = () => {
  store.set('film', $('film-style').checked ? '1' : '0');
  showFilm($('film-style').checked);
};
showFilm(filmOn);

function showAloud(on) {
  document.body.classList.toggle('can-read', on && canSpeak);
  $('aloud').checked = on;
  if (!on) hush();
}
$('aloud-row').hidden = !canSpeak;
$('aloud').onchange = () => {
  store.set(ALOUD, $('aloud').checked ? '1' : '0');
  showAloud($('aloud').checked);
};
showAloud(store.get(ALOUD, '0') === '1');

// Sends or copies what is on screen: people who are not being followed stay out.
let shareTimer = null;
$('share').onclick = async () => {
  const answer = (text) => {
    $('share').textContent = text;
    clearTimeout(shareTimer);
    shareTimer = setTimeout(() => { $('share').textContent = tr('Share conversation…', 'Compartir conversación…'); }, 2500);
  };
  const said = shownLines().filter((l) => !l.hidden).map((l) => (voicesOn ? l : { ...l, who: null }));
  if (!said.length) return answer(tr('Nothing to share yet', 'Aún no hay nada que compartir'));
  const day = new Date().toLocaleDateString(SPANISH ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const text = asText(said, `${tr('Live subtitles', 'Subtítulos en directo')}, ${day}`);
  try {
    if (navigator.share) return await navigator.share({ text });
  } catch (e) {
    if (e?.name === 'AbortError') return; // they closed the share sheet
  }
  try {
    await navigator.clipboard.writeText(text);
    answer(tr('Copied', 'Copiado'));
  } catch {
    answer(tr('Could not be copied on this device', 'No se ha podido copiar en este dispositivo'));
  }
};

$('clear').onclick = () => {
  hush();
  for (const line of lines.values()) line.root.remove();
  lines.clear();
  film.clear();
  document.querySelector('.divider')?.remove();
  current = null;
  keepNow();
  following = true;
  $('latest').hidden = true;
  showFocus();
  $('settings-sheet').close();
};

// Panels close with Done, Cancel, or a tap outside them.
$('settings').onclick = () => {
  following = true;
  $('latest').hidden = true;
  $('settings-sheet').showModal();
  const covered = $('settings-sheet').offsetHeight - document.querySelector('footer').offsetHeight;
  document.body.style.setProperty('--sheet', `${Math.max(12, covered + 24)}px`);
  follow(() => document.body.classList.add('sheet-open'));
};
$('settings-sheet').addEventListener('close', () => follow(() => document.body.classList.remove('sheet-open')));
$('done').onclick = () => $('settings-sheet').close();
for (const panel of document.querySelectorAll('dialog')) {
  panel.addEventListener('click', (e) => {
    const r = panel.getBoundingClientRect();
    const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (outside && e.target === panel) panel.close();
  });
}

function openTyping() {
  $('typing').hidden = false;
  $('type').setAttribute('aria-pressed', 'true');
}
$('type').onclick = () => {
  if ($('typing').hidden) {
    openTyping();
    $('typed').focus();
  } else {
    $('typing').hidden = true;
    $('type').setAttribute('aria-pressed', 'false');
  }
};
// ---------- Replies: written in the reader's language, shown in the other ----------

// The keyboard's own microphone works here too, so a reply can be spoken.
let replying = store.get('typing', 'reply') === 'reply';
function showTyping() {
  for (const button of document.querySelectorAll('[data-typing]')) {
    const back = button.dataset.typing === 'reply';
    button.textContent = back ? `${LANGUAGE[TO]} → ${LANGUAGE[FROM]}` : `${LANGUAGE[FROM]} → ${LANGUAGE[TO]}`;
    button.setAttribute('aria-checked', String(back === replying));
    button.onclick = () => {
      replying = back;
      store.set('typing', back ? 'reply' : 'same');
      showTyping();
      $('typed').focus();
    };
  }
  const written = replying ? TO : FROM;
  $('typed').placeholder = replying ? tr(`Reply in ${language(TO)}`, `Responde en ${language(TO)}`) : tr(`Type ${language(FROM)}`, `Escribe en ${language(FROM)}`);
  $('typed').setAttribute('aria-label', tr(`${language(written)} text to translate`, `Texto en ${language(written)} para traducir`));
  $('typed').lang = written;
}

// The translator for the other way is only in memory while replies are being
// written: a phone has little to spare.
const REPLIER_REST = 120e3;
let replier = null; // { worker, ready, waiting, timer }
function getReplier() {
  if (!replier) {
    const mine = { worker: new Worker('./worker.js', { type: 'module' }), waiting: new Map(), timer: null };
    mine.ready = new Promise((resolve, reject) => {
      const fail = (message) => {
        reject(Error(message));
        for (const { reject: tell } of mine.waiting.values()) tell(Error(message));
        if (replier === mine) dropReplier();
      };
      mine.worker.onerror = () => fail('the reply translator stopped');
      mine.worker.onmessage = ({ data }) => {
        if (data.type === 'worker-ready') mine.worker.postMessage({ type: 'load', from: TO, names: usedNames });
        else if (data.type === 'ready') resolve();
        else if (data.type === 'load-error') fail(data.message);
        else if (data.type === 'translation' || data.type === 'failed') {
          const asked = mine.waiting.get(data.line);
          mine.waiting.delete(data.line);
          if (data.type === 'translation') asked?.resolve(data.text);
          else asked?.reject(Error(data.message));
        }
      };
    });
    mine.ready.catch(() => {}); // told to whoever asks for a translation
    replier = mine;
  }
  clearTimeout(replier.timer);
  replier.timer = setTimeout(dropReplier, REPLIER_REST);
  return replier;
}
function dropReplier() {
  clearTimeout(replier?.timer);
  replier?.worker.terminate();
  replier = null;
}

async function translateReply(line, text) {
  if (cloudOn()) {
    try {
      const earlier = [...lines.values()].filter((l) => l !== line && !l.past && !l.root.classList.contains('live') && l.en.textContent.trim())
        .slice(-EARLIER).map((l) => ({ who: whoSaid(l), text: l.en.textContent.trim() }));
      const out = await cloudTranslate(cloud, cloudKey(cloud), { from: TO, to: FROM, text, who: 'someone', earlier });
      if (out) return { text: out, by: CLOUDS[cloud].name };
    } catch (e) { console.warn('Reply:', e?.kind, e?.message); } // the phone does it instead
  }
  if (otherWay !== null) throw Error('downloading'); // it is on its way: do not fetch it twice
  const mine = getReplier();
  await mine.ready;
  return { text: await new Promise((resolve, reject) => {
    mine.waiting.set(line.id, { resolve, reject });
    mine.worker.postMessage({ type: 'translate', line: line.id, final: true, text });
  }) };
}

let replyShown = null; // the line on the card
async function reply(text) {
  $('typed').blur(); // the keyboard would cover the card
  const line = newLine(TO, FROM);
  line.root.classList.add('reply');
  line.en.textContent = text;
  lines.set(line.id, line);
  follow(() => { $('intro').hidden = true; $('lines').append(line.root); });
  replyShown = line;
  $('card-text').textContent = '…';
  $('card-text').lang = FROM;
  $('card-said').textContent = text;
  $('card-said').lang = TO;
  $('card-speak').hidden = !canSpeak;
  $('card-speak').disabled = true;
  if (!$('card').open) $('card').showModal();
  try {
    const { text: out, by } = await translateReply(line, text);
    if (by) line.es.dataset.by = by;
    follow(() => { line.es.textContent = out; line.root.classList.remove('live'); });
    if (replyShown !== line) return;
    $('card-text').textContent = out;
    $('card-speak').disabled = false;
  } catch (e) {
    console.error('Reply:', e?.message || e);
    removeLine(line);
    if (replyShown !== line) return;
    $('card').close();
    $('typed').value ||= text; // nothing written is lost
    if (e?.message === 'downloading') return say(tr('Replies work once the other way has downloaded. Try again in a moment.', 'Podrás responder cuando se descargue el otro sentido. Vuelve a intentarlo en un momento.'), true);
    say(tr('The reply could not be translated. Check the internet and try again.', 'No se ha podido traducir la respuesta. Comprueba internet y vuelve a intentarlo.'), true);
  }
}
$('card-speak').onclick = () => { if (replyShown) readLine(replyShown); };
$('card-done').onclick = () => $('card').close();
$('card').addEventListener('close', () => { replyShown = null; hush(); });
$('typed').addEventListener('focus', () => { if (replying && translatorReady && !cloudOn() && otherWay === null) getReplier(); }); // so the first reply is quick

$('typing').onsubmit = (e) => {
  e.preventDefault();
  const text = $('typed').value.trim();
  if (!text) return;
  if (!translatorReady) return say(tr('Load the translator first.', 'Primero carga el traductor.'), true);
  $('typed').value = '';
  if (replying) return reply(text);
  // A line of its own: someone may be speaking, and their line stays theirs.
  const line = addLine();
  follow(() => { line.en.textContent = tidyHeard(text); });
  translateFinal(line, text);
};

// ---------- Which way ----------

const LANGUAGE = SPANISH ? { en: 'Inglés', es: 'Español' } : { en: 'English', es: 'Spanish' };
const language = (code) => (SPANISH ? LANGUAGE[code].toLowerCase() : LANGUAGE[code]); // in the middle of a sentence
function showDirection() {
  for (const button of document.querySelectorAll('.ways button[data-way]')) {
    button.setAttribute('aria-checked', String(button.dataset.way === `${FROM}-${TO}`));
    button.onclick = () => {
      if (button.dataset.way === `${FROM}-${TO}`) return menuOpen && closeMenu();
      if (wanted) stop();
      store.set('direction', button.dataset.way);
      location.reload(); // the other way needs other models
    };
  }
  $('hears').textContent = tr(`Listens to ${language(FROM)}`, `Escucha ${language(FROM)}`);
  $('shows').textContent = TO === 'es' ? tr('Shows Spanish from Spain', 'Muestra español de España') : tr('Shows English', 'Muestra inglés');
  $('intro-say').textContent = tr(`Tap the red button and speak ${language(FROM)}.`, `Toca el botón rojo y habla en ${language(FROM)}.`);
  $('intro-see').textContent = tr(`${language(TO)} subtitles will appear here.`, `Aquí saldrán los subtítulos en ${language(TO)}.`);
  $('english-label').textContent = tr(`Show ${language(FROM)}`, `Mostrar ${language(FROM)}`);
  $('ignore-other-label').textContent = tr(`Leave out ${language(TO)} speech`, `No mostrar lo que se diga en ${language(TO)}`);
  showTyping();
  for (const button of document.querySelectorAll('button[data-ui]')) {
    button.setAttribute('aria-checked', String(button.dataset.ui === UI_LANGUAGE));
    button.onclick = () => {
      if (button.dataset.ui === UI_LANGUAGE) return;
      if (wanted) stop();
      store.set('ui-language', button.dataset.ui);
      location.reload(); // every word on screen changes
    };
  }
  document.title = tr(`Live subtitles: ${language(FROM)} to ${language(TO)}`, `Subtítulos en directo: de ${language(FROM)} a ${language(TO)}`);
  $('way').textContent = `${LANGUAGE[FROM]} → ${LANGUAGE[TO]}`;
}

// ---------- Every core of the phone ----------

// The models run about three times quicker on several cores, which browsers only
// allow once sw.js is looking after the page. The first visit reloads once for that.
async function useEveryCore() {
  if (store.get('one-core', '') === '1') return oneCore();
  if (globalThis.crossOriginIsolated || !navigator.serviceWorker || !isSecureContext) return;
  try {
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
  } catch { return; } // it still works, just on one core
  try {
    if (sessionStorage.getItem('reloaded-for-cores')) return; // this browser cannot: never loop
    sessionStorage.setItem('reloaded-for-cores', '1');
  } catch { return; }
  location.reload();
  await new Promise(() => {}); // wait for the reload
}

// Older iPhones may not find the memory for several cores. If loading fails that
// way, go back to one core for good: slower, but it works.
async function oneCore() {
  const helpers = (await navigator.serviceWorker?.getRegistrations?.().catch(() => [])) || [];
  for (const helper of helpers) await helper.unregister().catch(() => {});
  if (globalThis.crossOriginIsolated && helpers.length) location.reload();
}
function tryOneCore() {
  if (!globalThis.crossOriginIsolated || store.get('one-core', '') === '1') return false;
  store.set('one-core', '1');
  store.remove('loading');
  oneCore();
  return true;
}

// ---------- First screen ----------

await useEveryCore();
await findFamilyCookie();
showDirection();
restoreLines();
showCloud();

document.body.classList.toggle('setup', firstTime);
$('install').hidden = standalone || !/iPhone|iPad|Macintosh/.test(navigator.userAgent) || navigator.maxTouchPoints < 2;
showMode();
if (store.get('loading', '') === '1') {
  // The phone closed the page while it was loading, most likely for lack of memory.
  store.remove('loading');
  if (await online() && tryOneCore()) await new Promise(() => {}); // reloading on one core
  showIdle();
  setMain(tr('Try again', 'Reintentar'));
  say(tr('This page closed while loading. Close other apps, then tap Try again.', 'Esta página se cerró mientras cargaba. Cierra otras apps y toca Reintentar.'), true);
} else if (store.get(SAVED, '') === '1') loadTranslator();
else showIdle();
