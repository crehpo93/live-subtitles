// Plays recordings from dev/audio into the app as if they came from the
// microphone, and reports what was shown and how long it took. Sounds can also be
// given directly, as 16 kHz Float32Arrays.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let context, out;
const held = []; // otherwise the browser may clear a sound away while it plays

export async function install(noise = 0) {
  navigator.mediaDevices.getUserMedia = async () => {
    context = new AudioContext();
    await context.resume();
    out = context.createMediaStreamDestination();
    const hiss = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * noise;
    const source = context.createBufferSource();
    source.buffer = hiss;
    source.loop = true;
    held.push(source);
    source.connect(out);
    source.start();
    return out.stream;
  };
}

export async function play(names, { gap = 1500, volume = 1 } = {}) {
  const start = performance.now();
  const seen = new Map();
  const watch = setInterval(() => {
    for (const l of document.querySelectorAll('.line')) {
      const s = seen.get(l) || {};
      if (!s.first && l.querySelector('.es').textContent) s.first = Math.round(performance.now() - start);
      if (!s.settled && !l.classList.contains('live')) s.settled = Math.round(performance.now() - start);
      seen.set(l, s);
    }
  }, 30);
  const spoken = [];
  for (const name of names) {
    const source = context.createBufferSource();
    if (typeof name === 'string') {
      source.buffer = await context.decodeAudioData(await (await fetch(`/__audio/${name}.wav`)).arrayBuffer());
    } else {
      source.buffer = context.createBuffer(1, name.length, 16000);
      source.buffer.copyToChannel(name, 0);
    }
    const level = context.createGain();
    level.gain.value = volume;
    source.connect(level).connect(out);
    held.push(source, level);
    const began = Math.round(performance.now() - start);
    source.start();
    await new Promise((r) => { source.onended = r; });
    spoken.push([typeof name === 'string' ? name : 'sound', began, Math.round(performance.now() - start)]);
    await wait(gap);
  }
  await wait(4000);
  clearInterval(watch);
  return {
    spoken,
    lines: [...document.querySelectorAll('.line')].map((l) => ({
      who: l.querySelector('.who')?.textContent, en: l.querySelector('.en').textContent, es: l.querySelector('.es').textContent, ...seen.get(l),
    })),
  };
}
