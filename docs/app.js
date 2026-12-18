import { Segmenter, tidy, joinable, joined } from './segmenter.js';
import { People, isOther, heardTalking } from './people.js';
import { Microphone } from './mic.js';
import { tidySpanish } from './spanish.js';
import { CLOUDS, EARLIER, cloudTranslate, familyCode, readFamilyCode } from './cloud.js';

const $ = (id) => document.getElementById(id);
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const MAX_LINES = 200;

const store = {
  get(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private browsing */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* private browsing */ } },
};

// A family link sets up the cloud translation, so the person opening it has
// nothing to do. Opened from the Home Screen, the key leaves the address at once.
// In Safari it stays there, because an iPhone gives the Home Screen app its own
// storage: the copy added to the Home Screen must find the setup in its address.
const FAMILY = readFamilyCode(location.hash);
if (FAMILY) {
  store.set('cloud', FAMILY.cloud);
  store.set(`cloud-key-${FAMILY.cloud}`, FAMILY.key);
  if (standalone) history.replaceState(null, '', location.pathname + location.search);
  else carryToHomeScreen(location.hash);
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
const PERSON = TO === 'es' ? 'Persona' : 'Person'; // as the reader would say it
const tidyHeard = (text) => (FROM === 'es' ? tidySpanish(text) : tidy(text));

// ---------- Status ----------

function say(text, isProblem = false) {
  $('status').textContent = text;
  $('status').classList.toggle('problem', isProblem);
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
}

function newLine() {
  const root = document.createElement('div');
  root.className = 'line live';
  const es = document.createElement('p');
  es.className = 'es';
  es.lang = TO;
  const en = document.createElement('p');
  en.className = 'en';
  en.lang = FROM;
  root.append(es, en);
  return { id: nextLine++, root, es, en };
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

function removeLine(line) {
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

function showSpoken(text) {
  const line = lineFor(tidyHeard(text));
  current = null;
  translateFinal(line, text);
  return line;
}

// A finished line: the phone translates it straight away, and the cloud, when
// switched on, sends a better one a moment later.
function translateFinal(line, text) {
  worker?.postMessage({ type: 'translate', line: line.id, final: true, text });
  askCloud(line, text);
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
    const line = showSpoken(data.text);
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
const SAVED = (OWN_EARS ? 'app-saved' : 'translator-saved') + (FROM === 'es' ? '-es' : '');
let firstTime = store.get(SAVED, '') !== '1'; // shows the welcome screen until the first download

// The round button: start and stop listening, or download before that.
function setMain(label, { on = false, disabled = false } = {}) {
  $('main-label').textContent = label;
  $('main').classList.toggle('on', on);
  $('main').disabled = disabled;
}

function loadTranslator() {
  if (worker) return;
  store.set('loading', '1');
  setMain(firstTime ? 'Downloading…' : 'Getting ready…', { disabled: true });
  say(firstTime ? 'Downloading…' : 'Getting ready…');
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
    if (data.type === 'worker-ready') model.postMessage({ type: 'load', from: FROM, voices: voicesOn, names: usedNames });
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
  say(`${firstTime ? 'Downloading' : 'Getting ready'}… ${percent}%`);
}

function allLoaded() {
  translatorReady = true;
  firstTime = false;
  store.remove('loading');
  store.set(SAVED, '1');
  navigator.storage?.persist?.().catch(() => {});
  $('bar').hidden = true;
  showIdle();
}

function translatorFailed(message) {
  if (message) console.error(message);
  if (translatorReady) return say('The translator stopped. Close and reopen this page to continue.', true);
  if (!/fetch|network|connection/i.test(message || '') && tryOneCore()) return; // not the internet: maybe memory
  store.remove('loading');
  worker?.terminate();
  ears?.terminate();
  worker = ears = null;
  loaded.worker = loaded.ears = $('bar').value = 0;
  $('bar').hidden = true;
  setMain('Try again');
  say('The download did not finish. Check the internet connection and try again.', true);
}

function showTranslation(data) {
  const line = lines.get(data.line);
  if (!line) return;
  if (data.final && line.cloud && line.cloud === line.asked) return; // the cloud's is already there
  if (data.type === 'failed') {
    if (data.final) follow(() => { line.es.textContent = line.en.textContent; line.root.classList.remove('live'); });
    return;
  }
  // A late guess must not overwrite the settled translation.
  if (!data.final && !line.root.classList.contains('live')) return;
  follow(() => {
    delete line.es.dataset.by; // the phone's words, not the cloud's
    line.es.textContent = data.text;
    if (data.final) line.root.classList.remove('live');
  });
}

// ---------- Cloud translation, only when switched on ----------

let cloud = CLOUDS[store.get('cloud', 'off')] ? store.get('cloud', 'off') : 'off';
const cloudKey = (which) => store.get(`cloud-key-${which}`, '');
const cloudOn = () => cloud !== 'off' && !!cloudKey(cloud);
let cloudProblem = '';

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
    const said = l.en.textContent.trim();
    if (said && !l.root.classList.contains('live')) earlier.push({ who: whoSaid(l), text: said });
  }
  try {
    const out = await cloudTranslate(which, cloudKey(which), {
      from: FROM, to: TO, text: tidyHeard(text), who: whoSaid(line), earlier: earlier.slice(-EARLIER),
    });
    if (cloudProblem) {
      cloudProblem = '';
      say(wanted ? 'Listening…' : 'Ready');
    }
    if (!out || line.asked !== ask || !lines.has(line.id) || cloud !== which) return;
    line.cloud = ask;
    follow(() => {
      line.es.dataset.by = CLOUDS[which].name;
      line.es.textContent = out;
      line.root.classList.remove('live');
    });
  } catch (e) {
    showCloudProblem(e, CLOUDS[which].name);
  }
}

const CLOUD_PROBLEM = {
  key: (name) => `${name} did not accept the key.`,
  credit: (name) => `${name} credit has run out, or it is over its limit for now.`,
  busy: (name) => `${name} is busy.`,
  slow: (name) => `${name} is slow to answer.`,
  network: (name) => `${name} cannot be reached. Check the internet.`,
  other: (name) => `${name} did not answer.`,
};
function showCloudProblem(e, name) {
  console.warn('Cloud translation:', e?.kind, e?.message);
  const fix = e?.kind === 'key' ? ' Check the key in Settings.' : '';
  const problem = `${(CLOUD_PROBLEM[e?.kind] || CLOUD_PROBLEM.other)(name)}${fix} Using the on-phone translation.`;
  if (problem === cloudProblem) return;
  cloudProblem = problem;
  say(problem, true);
}

const CLOUD_NOTE = {
  off: 'On phone is free and private: nothing leaves this phone. Gemini and Claude are more accurate and use your own paid key.',
  gemini: 'Each finished line, and the 8 before it, is sent as text to Google. Never the sound. Google does not train on it and keeps it up to 55 days. About 5 to 9 US cents an hour, from your own credit.',
  claude: 'Each finished line, and the 8 before it, is sent as text to Anthropic. Never the sound. Anthropic does not train on it and keeps it 30 days. About 2 to 4 US cents an hour, from your own credit.',
};

function showCloud() {
  for (const button of document.querySelectorAll('.clouds button')) {
    button.setAttribute('aria-checked', String(button.dataset.cloud === cloud));
  }
  $('key-group').hidden = cloud === 'off';
  $('cloud-note').textContent = CLOUD_NOTE[cloud] + (cloud === 'off' ? '' : ' The key stays on this phone. The on-phone translation shows first, and stays if the cloud is slow or offline.');
  for (const input of document.querySelectorAll('.cloud-key-input')) {
    if (cloud === 'off' || input === document.activeElement) continue;
    input.value = cloudKey(cloud);
    input.placeholder = `Paste your ${CLOUDS[cloud].name} key`;
    input.setAttribute('aria-label', `${CLOUDS[cloud].name} key`);
  }
  $('cloud-result').hidden = true;
  showCloudOn();
}

// The sign at the top, the privacy words, and the family link need a working key.
function showCloudOn() {
  $('way').textContent = `${LANGUAGE[FROM]} → ${LANGUAGE[TO]}${cloudOn() ? ` · ${CLOUDS[cloud].name}` : ''}`;
  $('share-row').hidden = !cloudOn();
  // The first screen asks for the key only while it is missing.
  $('welcome-key-group').hidden = cloud === 'off' || (cloudOn() && document.activeElement?.closest?.('#welcome-key-group') == null);
  $('pick-note').textContent = cloud === 'off'
    ? 'On phone is free and private. Gemini and Claude are more accurate, with your own key.'
    : cloudOn() ? `${CLOUDS[cloud].name} translates the text of each line. Change it any time above the red button.`
      : `Paste your ${CLOUDS[cloud].name} key to use it.`;
  showMode();
}

// Changing engine, also while listening: the next finished line uses the new one.
function setCloud(which, fromSubtitles = false) {
  if (which !== cloud) {
    cloud = which;
    store.set('cloud', cloud);
    cloudProblem = '';
    showCloud();
    if (wanted) say(cloud === 'off' ? 'Listening… On phone' : `Listening… ${CLOUDS[cloud].name}`);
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
    if (key) store.set(`cloud-key-${cloud}`, key);
    else store.remove(`cloud-key-${cloud}`);
    $('cloud-result').hidden = true;
    showCloudOn();
  };
  input.onblur = () => showCloudOn();
}

// A link that sets this up on someone else's phone, with this key and its credit.
$('cloud-share').onclick = async () => {
  if (!cloudOn()) return;
  const name = CLOUDS[cloud].name;
  const sure = confirm(`This link turns on ${name} on another phone, with your key and your credit. Anyone who has the link can use that credit, so send it only to family.`);
  if (!sure) return;
  const url = `${new URL('./', location.href).href}?app#family=${familyCode(cloud, cloudKey(cloud))}`;
  const result = $('cloud-result');
  result.classList.remove('problem');
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Live subtitles', text: 'Live subtitles. Open this link, then add it to the Home Screen.', url });
      return;
    }
  } catch (e) {
    if (e?.name === 'AbortError') return; // they closed the share sheet
  }
  try {
    await navigator.clipboard.writeText(url);
    result.textContent = 'Link copied. Paste it into a message to your family.';
  } catch {
    result.classList.add('problem');
    result.textContent = 'The link could not be copied on this device.';
  }
  result.hidden = false;
};
$('cloud-check').onclick = async () => {
  const result = $('cloud-result');
  result.hidden = false;
  result.classList.remove('problem');
  if (!cloudOn()) {
    result.textContent = 'Paste the key first.';
    return;
  }
  const name = CLOUDS[cloud].name;
  result.textContent = 'Checking…';
  const text = FROM === 'es' ? 'hola cómo estás' : 'hi how are you';
  try {
    const out = await cloudTranslate(cloud, cloudKey(cloud), { from: FROM, to: TO, text, who: 'someone', earlier: [] });
    result.textContent = out ? `${name} works: “${out}”` : `${name} answered, but not with a translation. Try again.`;
  } catch (e) {
    result.classList.add('problem');
    result.textContent = (CLOUD_PROBLEM[e?.kind] || CLOUD_PROBLEM.other)(name);
  }
};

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

  r.onstart = () => { if (r === recogniser) say('Listening…'); };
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
      say('Microphone or speech recognition is blocked. Allow the microphone for this page, and turn on Dictation in Settings › General › Keyboard.', true);
    } else if (e.error === 'audio-capture') {
      stop();
      say('No microphone is available. Close other apps that use it and try again.', true);
    } else if (e.error === 'network') {
      say('Speech recognition lost its connection. Reconnecting…', true);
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
      return say('Listening keeps stopping. Tap the red button to try again.', true);
    }
    setTimeout(() => { if (wanted && !recogniser && !document.hidden) tryListen(); }, 200 + quickEnds * 500);
  };
  r.start();
}

const mic = new Microphone();
let micWatch = null;

function listenHere() {
  let pieces = 0;
  let lastPiece = 0;
  mic.start({
    onPiece(piece) {
      if (!pieces++) {
        say('Listening…');
      }
      lastPiece = Date.now();
      showLevel(piece);
      ears.postMessage({ type: 'audio', piece }, [piece]);
    },
    onLost: () => giveUp('no-mic'),
  }).then(() => {
    // A call or another app can cut the sound without any warning.
    lastPiece = Date.now();
    clearInterval(micWatch);
    micWatch = setInterval(() => {
      if (!document.hidden && Date.now() - lastPiece > 3000) giveUp(pieces ? 'no-mic' : 'silent');
    }, 1000);
  }, (reason) => { if (reason !== 'stopped') giveUp(reason); });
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
  blocked: 'The microphone is blocked. Allow it for this page, then tap the red button.',
  'no-mic': 'The microphone stopped. Close other apps that use it, then tap the red button.',
  silent: 'The microphone did not start. Tap the red button again.',
};

function giveUp(reason) {
  stop();
  say(STOPPED[reason], true);
}

function stopListeningHere() {
  clearInterval(micWatch);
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
    say('Listening could not start. Tap the red button to try again.', true);
  }
}

function start() {
  wanted = true;
  quickEnds = 0;
  setMain('Stop listening', { on: true });
  say('Starting…');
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
    setMain('Continue');
    return say('');
  }
  if (!translatorReady) {
    setMain(firstTime ? 'Download' : 'Try again');
    return say(`Downloads once, about ${OWN_EARS ? (FROM === 'es' ? 195 : 260) : 110} MB. Wi-Fi is best.`);
  }
  setMain('Start listening');
  say('Ready');
}

document.addEventListener('visibilitychange', () => {
  if (!wanted) return;
  if (document.hidden) {
    if (OWN_EARS) stopListeningHere();
    try { recogniser?.abort(); } catch { /* already stopped */ }
  } else {
    keepAwake(true);
    if (!recogniser) tryListen();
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
    const made = parts.map(({ phrase: part, text, begin, end }, i) => {
      const own = i ? newLine() : line;
      if (i) last.root.after(own.root);
      last = own;
      Object.assign(own, { heard: true, raw: text, begin, end });
      own.en.textContent = tidyHeard(text);
      phrases.set(part, own);
      translateFinal(own, text);
      return own;
    });
    // Keep the list in the order it is shown.
    const order = [...lines.values()].flatMap((l) => (l === line ? made : [l]));
    lines.clear();
    for (const l of order) lines.set(l.id, l);
    showFocus();
  });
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
  line.who = document.createElement('button');
  line.who.className = 'who';
  line.who.disabled = !person; // too short to tell
  line.who.onclick = () => askName(line.person);
  follow(() => {
    line.root.prepend(line.who);
    showNames();
  });
  joinPrevious(line);
}

// A sentence that a pause cut in two, said by one person: put the second half
// back on the first half's line and translate them together.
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
    if (line.who) {
      const name = line.person ? names.get(line.person) || `${PERSON} ${line.person}` : (TO === 'es' ? '¿?' : '?');
      line.who.textContent = name;
      line.who.setAttribute('aria-label', line.person ? `${name}. Change name` : 'Not sure who');
      line.who.style.color = line.person ? colourOf(line.person) : '';
      line.root.classList.toggle('same', !!line.person && line.person === before);
    }
    if (!passedOver(line)) before = line.person ?? null;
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
    chip(hidden ? `Everyone (${hidden} hidden)` : 'Everyone', !focused, () => { chosen.clear(); follow(showNames); }),
    ...offered.map(([person, name]) => chip(name, chosen.has(person), () => {
      if (!chosen.delete(person)) chosen.add(person);
      follow(showNames);
    }, colourOf(person))),
  );
}

function askName(person) {
  naming = person;
  const name = names.get(person) || '';
  $('name-title').textContent = `Who is ${name || `${PERSON} ${person}`}?`;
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
const MOST_RECORDED = 15; // seconds
const LEAST_RECORDED = 6;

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
    remove.textContent = 'Delete';
    remove.setAttribute('aria-label', `Delete ${name}'s voice`);
    remove.onclick = () => forgetVoice(person);
    item.append(dot, label, remove);
    return item;
  }));
}

function forgetVoice(person) {
  const name = names.get(person);
  if (!confirm(`Forget ${name}'s voice? It is deleted from this phone.`)) return;
  people.forget(person);
  names.delete(person);
  chosen.delete(person);
  present.delete(person);
  saveVoices();
  showProfiles();
  profileSays(`${name}'s voice is deleted.`);
  follow(showNames);
}

function readyToRecord() {
  $('profile-form').hidden = false;
  $('profile-reading').hidden = true;
  $('profile-time').value = 0;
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
    profileSays('Write their name first.', 'problem');
    return $('profile-name').focus();
  }
  if (!ears) return profileSays('The listener is still getting ready. Try again in a moment.', 'problem');
  if (recording) return;
  const pieces = [];
  recording = { name, pieces, timer: null };
  $('profile-form').hidden = true;
  $('profile-reading').hidden = false;
  $('profile-stop').disabled = true;
  profileSays(`${name}: read one of these out loud, in a normal voice.`);
  try {
    await recorder.start({ onPiece: (piece) => pieces.push(new Float32Array(piece.slice(0))), onLost: () => finishRecording(true) });
  } catch (reason) {
    recording = null;
    readyToRecord();
    return profileSays(reason === 'blocked' ? 'The microphone is blocked. Allow it for this page, then try again.' : 'The microphone did not start. Try again.', 'problem');
  }
  if (!recording) return; // closed while the microphone was starting
  const began = Date.now();
  recording.timer = setInterval(() => {
    const seconds = (Date.now() - began) / 1000;
    $('profile-time').value = seconds;
    $('profile-stop').disabled = seconds < LEAST_RECORDED;
    if (seconds >= MOST_RECORDED) finishRecording(true);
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
  profileSays('Learning the voice…');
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
    return profileSays(answer.trouble ? 'The voice could not be learned. Try again.' : 'Too little speech was heard. Try again, reading closer to the phone.', 'problem');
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
  profileSays(`${name}'s voice is saved.${known ? ' It was added to what the app already knew of them.' : ''}`, 'good');
  follow(showNames);
}
showProfiles();

// Change this with every update, so people can tell which one they have.
const VERSION = '18 December 2026, update 13';
for (const place of document.querySelectorAll('.version')) place.textContent = `Version: ${VERSION}`;

function showMode() {
  $('voices').checked = voicesOn;
  $('profiles-row').hidden = !voicesOn;
  document.body.classList.toggle('with-names', voicesOn);
  showFocus();
  const sound = OWN_EARS ? 'No sound is sent anywhere.' : "Safari's speech recognition may send the sound to Apple.";
  if (cloudOn()) {
    const { name, company } = CLOUDS[cloud];
    $('private-title').textContent = `${name} translation is on`;
    $('privacy').textContent = `Listening happens on this device. The text of each line goes to ${company} for translation. ${sound}`;
    $('privacy-2').textContent = `${name} is on: each line's text goes to ${company}, paid from your credit. ${sound}`;
    return;
  }
  const privacy = OWN_EARS
    ? 'Everything happens on this device. No sound is sent anywhere.'
    : "Translation happens on this device. Safari's speech recognition may send the sound to Apple.";
  $('private-title').textContent = 'Free and private';
  $('privacy').textContent = privacy;
  $('privacy-2').textContent = `Free. ${privacy}`;
}

$('voices').onchange = () => {
  store.set('voices', voicesOn ? '0' : '1');
  if (!MUST_LISTEN) return location.reload(); // changes who does the listening
  voicesOn = !voicesOn;
  ears?.postMessage({ type: 'voices', on: voicesOn });
  follow(showMode);
};
// ---------- Controls ----------

let size = Number(store.get('size', 0)) || (Math.min(innerWidth, innerHeight) < 600 ? 30 : 48);
function setSize(next) {
  size = Math.max(20, Math.min(110, next));
  $('size').value = size;
  follow(() => document.documentElement.style.setProperty('--size', size + 'px'));
  store.set('size', size);
}
$('size').oninput = () => setSize(Number($('size').value));
setSize(size);

function showEnglish(on) {
  follow(() => document.body.classList.toggle('with-english', on));
  $('english').checked = on;
  store.set('english', on ? '1' : '0');
}
$('english').onchange = () => showEnglish($('english').checked);
showEnglish(store.get('english', '0') === '1');

$('clear').onclick = () => {
  for (const line of lines.values()) line.root.remove();
  lines.clear();
  current = null;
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
$('typing').onsubmit = (e) => {
  e.preventDefault();
  const text = $('typed').value.trim();
  if (!text) return;
  if (!translatorReady) return say('Load the translator first.', true);
  $('typed').value = '';
  segmenter.endSession();
  segmenter.update(text, true);
  segmenter.endSession();
};

// ---------- Which way ----------

const LANGUAGE = { en: 'English', es: 'Spanish' };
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
  $('hears').textContent = `Listens to ${LANGUAGE[FROM]}`;
  $('shows').textContent = TO === 'es' ? 'Shows Spanish from Spain' : 'Shows English';
  $('intro-say').textContent = `Tap the red button and speak ${LANGUAGE[FROM]}.`;
  $('intro-see').textContent = `${LANGUAGE[TO]} subtitles will appear here.`;
  $('english-label').textContent = `Show ${LANGUAGE[FROM]}`;
  $('typed').placeholder = `Type ${LANGUAGE[FROM]}`;
  $('typed').setAttribute('aria-label', `${LANGUAGE[FROM]} text to translate`);
  $('typed').lang = FROM;
  document.title = `Live subtitles: ${LANGUAGE[FROM]} to ${LANGUAGE[TO]}`;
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
showDirection();
showCloud();

document.body.classList.toggle('setup', firstTime);
$('install').hidden = standalone || !/iPhone|iPad|Macintosh/.test(navigator.userAgent) || navigator.maxTouchPoints < 2;
showMode();
if (store.get('loading', '') === '1') {
  // The phone closed the page while it was loading, most likely for lack of memory.
  store.remove('loading');
  if (tryOneCore()) await new Promise(() => {}); // reloading on one core
  showIdle();
  setMain('Try again');
  say('This page closed while loading. Close other apps, then tap Try again.', true);
} else if (store.get(SAVED, '') === '1') loadTranslator();
else showIdle();
