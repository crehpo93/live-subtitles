// Reads one subtitle out loud with the phone's own voices.
const synth = globalThis.speechSynthesis;
export const canSpeak = !!synth && typeof SpeechSynthesisUtterance === 'function';

// British English and Spanish from Spain come first, then any voice of the language.
export function bestVoice(voices, language) {
  const wanted = language === 'es' ? 'es-ES' : 'en-GB';
  const code = (v) => v.lang.replace('_', '-');
  const near = voices.filter((v) => code(v) === wanted);
  const any = voices.filter((v) => code(v).split('-')[0] === language);
  return near.find((v) => v.default) || near[0] || any.find((v) => v.default) || any[0] || null;
}

let now = null; // { done, timer }

export function hush() {
  if (!now) return;
  const { done, timer } = now;
  now = null;
  clearTimeout(timer);
  synth.cancel();
  done();
}

// Calls `done` once: at the end, on trouble, or when hushed.
export function speak(text, language, done) {
  hush();
  const words = new SpeechSynthesisUtterance(text);
  const voice = bestVoice(synth.getVoices(), language);
  if (voice) words.voice = voice;
  words.lang = voice?.lang || (language === 'es' ? 'es-ES' : 'en-GB');
  const mine = { words, done };
  const finish = () => {
    if (now !== mine) return;
    now = null;
    clearTimeout(mine.timer);
    done();
  };
  words.onend = words.onerror = finish;
  // Some browsers forget to say when they finish: never leave the listening off.
  mine.timer = setTimeout(() => { if (now === mine) hush(); }, 4000 + text.length * 150);
  now = mine;
  synth.speak(words);
}
