// Paste into the browser console to fake a speaker: replaces the recogniser,
// plays sentences word by word, and reports how long each subtitle took.
(() => {
  const P = (window.SpeechRecognition || window.webkitSpeechRecognition).prototype;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const sim = (window.sim = { rec: null, starts: 0 });
  P.start = function () { sim.rec = this; sim.starts++; setTimeout(() => this.onstart?.(), 10); };
  P.abort = function () { setTimeout(() => this.onend?.(), 10); };
  const send = (t) => { const r = [{ transcript: t }]; r.isFinal = false; sim.rec.onresult({ results: [r] }); };

  sim.run = async (sentences, { gap = 280, pause = 1500 } = {}) => {
    const spoken = [], settled = new Map(), first = new Map();
    const watch = setInterval(() => {
      document.querySelectorAll('.line').forEach((l) => {
        const key = l.querySelector('.en').textContent;
        if (l.querySelector('.es').textContent && !first.has(l)) first.set(l, performance.now());
        if (!l.classList.contains('live') && !settled.has(l)) settled.set(l, { at: performance.now(), key });
      });
    }, 20);
    let base = '';
    for (const s of sentences) {
      const began = performance.now();
      for (const w of s.split(' ')) { base = (base + ' ' + w).trim(); send(base); await wait(gap); }
      spoken.push({ began, ended: performance.now() - gap });
      await wait(pause);
    }
    await wait(3000);
    clearInterval(watch);
    const box = document.getElementById('lines');
    return {
      lines: [...settled].map(([l, v]) => ({
        en: v.key, es: l.querySelector('.es').textContent,
        firstAt: Math.round(first.get(l) - spoken[0].began), settledAt: Math.round(v.at - spoken[0].began),
      })),
      spoken: spoken.map((s) => [Math.round(s.began - spoken[0].began), Math.round(s.ended - spoken[0].began)]),
      unfinished: document.querySelectorAll('.line.live').length,
      atBottom: box.scrollHeight - box.scrollTop - box.clientHeight < 5,
    };
  };
})();
