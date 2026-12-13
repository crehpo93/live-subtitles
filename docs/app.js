import { Segmenter, tidy } from './segmenter.js';
import { VoiceSession } from './voices.js';

const $ = (id) => document.getElementById(id);
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const MAX_LINES = 200;

const store = {
  get(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private browsing */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* private browsing */ } },
};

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
box.addEventListener('scroll', () => {
  following = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
}, { passive: true });
const toNewest = () => { if (following && lines.size) box.scrollTop = box.scrollHeight; };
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

function addLine() {
  const root = document.createElement('div');
  root.className = 'line live';
  const es = document.createElement('p');
  es.className = 'es';
  es.lang = 'es';
  const en = document.createElement('p');
  en.className = 'en';
  en.lang = 'en';
  root.append(es, en);
  const line = { id: nextLine++, root, es, en };
  lines.set(line.id, line);
  follow(() => {
    $('intro').hidden = true;
    $('lines').append(root);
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

const segmenter = new Segmenter({
  onLive(text) {
    const line = lineFor(text);
    worker?.postMessage({ type: 'translate', line: line.id, final: false, text });
  },
  onFinal(text) {
    const line = lineFor(tidy(text));
    current = null;
    worker?.postMessage({ type: 'translate', line: line.id, final: true, text });
  },
});

// ---------- Translator ----------

let worker = null;
let translatorReady = false;

function loadTranslator() {
  if (worker) return;
  $('main').disabled = true;
  $('main').textContent = 'Getting ready…';
  say('Loading the Spanish translator…');
  worker = new Worker('./worker.js', { type: 'module' });
  worker.onerror = () => translatorFailed();
  worker.onmessage = ({ data }) => {
    if (data.type === 'worker-ready') worker.postMessage({ type: 'load' });
    else if (data.type === 'progress') {
      if (voicesOn()) return;
      $('bar').hidden = false;
      $('bar').value = data.percent;
      say(`Loading the Spanish translator… ${data.percent}%`);
    } else if (data.type === 'ready') {
      translatorReady = true;
      store.set('translator-saved', '1');
      navigator.storage?.persist?.().catch(() => {});
      $('bar').hidden = true;
      if (!voiceSession) showIdle();
    } else if (data.type === 'load-error') translatorFailed(data.message);
    else if (data.type === 'translation' || data.type === 'failed') showTranslation(data);
  };
}

function translatorFailed(message) {
  if (translatorReady) return say('The translator stopped. Reload the page to continue.', true);
  if (message) console.error(message);
  worker?.terminate();
  worker = null;
  $('bar').hidden = true;
  $('main').disabled = false;
  $('main').textContent = 'Try again';
  say('The translator did not load. Check the internet connection and try again.', true);
}

function showTranslation(data) {
  const line = lines.get(data.line);
  if (!line) return;
  if (data.type === 'failed') {
    if (data.final) follow(() => { line.es.textContent = line.en.textContent; line.root.classList.remove('live'); });
    return;
  }
  // A late guess must not overwrite the settled translation.
  if (!data.final && !line.root.classList.contains('live')) return;
  follow(() => {
    line.es.textContent = data.text;
    if (data.final) line.root.classList.remove('live');
  });
}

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
  r.lang = 'en-US';
  r.continuous = true;
  r.interimResults = true;
  r.maxAlternatives = 1;
  const startedAt = Date.now();
  let heard = false;

  r.onstart = () => { if (r === recogniser) say('Listening for English…'); };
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
      say(standalone
        ? 'Speech does not work from this Home Screen icon. Open the page in Safari instead.'
        : 'Microphone or speech recognition is blocked. Allow the microphone for this page, and turn on Dictation in Settings › General › Keyboard.', true);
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
      return say('Listening keeps stopping. Tap Start to try again.', true);
    }
    setTimeout(() => { if (wanted && !recogniser && !document.hidden) tryListen(); }, 200 + quickEnds * 500);
  };
  r.start();
}

function tryListen() {
  try {
    listen();
  } catch (e) {
    recogniser = null;
    stop();
    say('Listening could not start. Tap Start to try again.', true);
  }
}

function start() {
  if (voicesOn()) return startVoices();
  wanted = true;
  quickEnds = 0;
  $('main').textContent = 'Stop';
  $('main').classList.add('on');
  say('Starting…');
  tryListen();
  keepAwake(true);
}

function stop() {
  if (voiceSession) return voiceSession.stop();
  wanted = false;
  const r = recogniser;
  recogniser = null;
  try { r?.abort(); } catch { /* already stopped */ }
  segmenter.endSession();
  keepAwake(false);
  showIdle();
}

function showIdle() {
  $('main').classList.remove('on');
  $('main').disabled = false;
  $('main').hidden = false;
  if (voicesOn()) {
    $('main').textContent = 'Start';
    return say('Voices mode is ready. Tap Start.');
  }
  if (!translatorReady) {
    $('main').textContent = 'Download translator';
    return say('The translator downloads once, about 110 MB. Wi-Fi is best.');
  }
  if (!Recognition) {
    $('main').hidden = true;
    openTyping();
    return say('This browser cannot listen. Open the page in Safari, or type below.', true);
  }
  $('main').textContent = 'Start';
  say('Ready. Tap Start, then speak English.');
}

document.addEventListener('visibilitychange', () => {
  if (voiceSession) {
    // The service charges by the minute, so never leave it running unseen.
    if (document.hidden) voiceSession.stop();
    return;
  }
  if (!wanted) return;
  if (document.hidden) {
    try { recogniser?.abort(); } catch { /* already stopped */ }
  } else {
    keepAwake(true);
    if (!recogniser) tryListen();
  }
});

$('main').onclick = () => {
  if (wanted || voiceSession) stop();
  else if (!voicesOn() && !translatorReady) loadTranslator();
  else start();
};

// ---------- Voices mode: who is speaking ----------

const COLOURS = ['#7cc7ff', '#ff9ecb', '#9be58a', '#ffb066', '#c9a8ff', '#5fe0d0', '#ff8f80', '#d6e36b'];
const STOPPED = {
  asked: '',
  quiet: 'Stopped after 10 minutes of silence, to save your credit. Tap Start to continue.',
  blocked: 'The microphone is blocked. Allow it for this page and tap Start.',
  'no-mic': 'The microphone stopped. Close other apps that use it and tap Start.',
  key: 'Soniox did not accept the key. Tap Voices to check it.',
  credit: 'Your Soniox credit or budget has run out. Add credit there, or turn Voices off.',
  service: 'The speech service refused the request. Turn Voices off to keep going.',
  connection: 'The connection was lost. Check the internet and tap Start.',
};

let voiceSession = null;
let naming = null; // the person whose name is being changed
let people = [];   // names used before, offered again as one tap
try { people = JSON.parse(store.get('people', '[]')).filter((n) => typeof n === 'string'); } catch { /* start empty */ }

const voicesOn = () => store.get('voices', '0') === '1' && !!store.get('soniox-key', '');

function startVoices() {
  $('main').textContent = 'Stop';
  $('main').classList.add('on');
  say('Connecting…');
  const session = new VoiceSession({
    key: store.get('soniox-key', ''),
    names: people,
    on: {
      lines: showVoices,
      listening() { if (session === voiceSession) say('Listening. Tap a name to change it.'); },
      reconnecting() { if (session === voiceSession) say('Reconnecting… Names may need setting again.', true); },
      stopped(reason) {
        if (session !== voiceSession) return;
        voiceSession = null;
        keepAwake(false);
        showIdle();
        if (STOPPED[reason]) say(STOPPED[reason], true);
      },
    },
  });
  voiceSession = session;
  session.start();
  keepAwake(true);
}

// `part` lasts as long as the service keeps the same numbers for the same voices.
function showVoices({ from, lines: said }, part) {
  part.shown ??= [];
  part.names ??= new Map();
  part.skip ??= 0;
  part.total = said.length;
  follow(() => {
    for (let i = Math.max(from, part.skip); i < said.length; i++) {
      const line = (part.shown[i] ??= withName(addLine(), part));
      line.speaker = said[i].speaker;
      line.es.textContent = said[i].es;
      line.en.textContent = said[i].en;
      line.root.classList.toggle('live', !said[i].es);
      line.root.classList.toggle('same', i > part.skip && said[i - 1].speaker === said[i].speaker);
      showName(line);
    }
    for (const extra of part.shown.splice(said.length)) if (extra) removeLine(extra);
  });
}

function withName(line, part) {
  line.part = part;
  line.who = document.createElement('button');
  line.who.className = 'who';
  line.who.onclick = () => askName(line);
  line.root.prepend(line.who);
  return line;
}

function showName(line) {
  const name = line.part.names.get(line.speaker);
  const known = people.indexOf(name);
  line.who.textContent = name || `Persona ${line.speaker}`;
  line.who.setAttribute('aria-label', `${line.who.textContent}. Change name`);
  line.who.style.color = COLOURS.at(known >= 0 ? known % COLOURS.length : -((Number(line.speaker) || 1) % COLOURS.length || COLOURS.length));
}

function askName({ part, speaker }) {
  naming = { part, speaker };
  const name = part.names.get(speaker) || '';
  $('name-title').textContent = `Who is ${name || `Persona ${speaker}`}?`;
  $('name').value = name;
  $('people').replaceChildren(...people.map((known) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = known;
    button.onclick = () => setName(known);
    return button;
  }));
  $('name-dialog').showModal();
}

function setName(name) {
  $('name-dialog').close();
  if (!naming || !name) return;
  naming.part.names.set(naming.speaker, name);
  if (!people.includes(name)) {
    people.push(name);
    people = people.slice(-12);
    store.set('people', JSON.stringify(people));
  }
  for (const line of lines.values()) if (line.part) showName(line);
}

$('name-form').onsubmit = (e) => {
  e.preventDefault();
  setName($('name').value.trim());
};
$('name-cancel').onclick = () => $('name-dialog').close();

function showMode() {
  const on = voicesOn();
  $('voices').setAttribute('aria-pressed', on);
  $('type').hidden = on;
  if (on) $('typing').hidden = true;
  $('privacy').textContent = on
    ? 'Voices mode sends the audio to Soniox, which writes it down, tells the voices apart and translates it. Let people know before you start.'
    : "Translation happens on this device. Safari's speech recognition may send the audio to Apple to turn it into text.";
}

$('voices').onclick = () => {
  $('key').value = '';
  $('key').placeholder = store.get('soniox-key', '') ? 'Saved. Paste a new one to replace it' : 'Paste your Soniox key';
  $('voices-off').hidden = !voicesOn();
  $('key-forget').hidden = !store.get('soniox-key', '');
  $('voices-dialog').showModal();
};
$('voices-form').onsubmit = (e) => {
  e.preventDefault();
  const key = $('key').value.trim() || store.get('soniox-key', '');
  if (!/^[\w.~-]+$/.test(key)) return $('key').focus();
  store.set('soniox-key', key);
  setVoices(true);
};
$('voices-off').onclick = () => setVoices(false);
$('key-forget').onclick = () => {
  store.remove('soniox-key');
  setVoices(false);
};
$('voices-cancel').onclick = () => $('voices-dialog').close();

function setVoices(on) {
  $('voices-dialog').close();
  if (wanted || voiceSession) stop();
  store.set('voices', on ? '1' : '0');
  showMode();
  if (!on && !translatorReady && store.get('translator-saved', '') === '1') loadTranslator();
  else if (on || !worker || translatorReady) showIdle();
  else {
    $('main').disabled = true;
    $('main').textContent = 'Getting ready…';
    say('Loading the Spanish translator…');
  }
}

// ---------- Controls ----------

let size = Number(store.get('size', 0)) || (Math.min(innerWidth, innerHeight) < 600 ? 30 : 48);
function setSize(next) {
  size = Math.max(20, Math.min(110, next));
  follow(() => document.documentElement.style.setProperty('--size', size + 'px'));
  store.set('size', size);
}
$('smaller').onclick = () => setSize(size - 6);
$('larger').onclick = () => setSize(size + 6);
setSize(size);

function showEnglish(on) {
  follow(() => document.body.classList.toggle('with-english', on));
  $('english').setAttribute('aria-pressed', on);
  store.set('english', on ? '1' : '0');
}
$('english').onclick = () => showEnglish(!document.body.classList.contains('with-english'));
showEnglish(store.get('english', '0') === '1');

$('clear').onclick = () => {
  for (const line of lines.values()) {
    if (line.part) line.part.skip = line.part.total;
    line.root.remove();
  }
  lines.clear();
  current = null;
};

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

// ---------- First screen ----------

if (standalone) $('standalone').hidden = false;
showMode();
if (!voicesOn() && store.get('translator-saved', '') === '1') loadTranslator();
else showIdle();
