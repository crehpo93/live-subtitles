// Turns the speech service's stream of tokens into subtitle lines, one per
// person speaking. Final tokens arrive once; the rest are guesses that are
// replaced by the next message, so they are only ever applied to a draft.

const ENDS = /[.?!…]["'”)]?\s*$/;
const sentenceCount = (t) => (t.match(/[.?!…]+/g) || []).length;

export class Conversation {
  #lines = [];
  #waiting = 0; // first line whose Spanish may still be coming

  // Returns every line, and the index of the first one that may have changed.
  update(tokens) {
    const from = this.#waiting;
    const settled = { lines: this.#lines, waiting: this.#waiting };
    for (const t of tokens) if (t.is_final) apply(settled, t);
    this.#waiting = settled.waiting;

    const draft = {
      lines: this.#lines.map((l, i) => (i < settled.waiting ? l : { ...l })),
      waiting: settled.waiting,
    };
    for (const t of tokens) if (!t.is_final) apply(draft, t);
    return { from, lines: draft.lines };
  }
}

function apply(state, token) {
  const text = token.text || '';
  if (!text || text === '<end>' || text === '<fin>') return;
  if (token.translation_status === 'translation') return addSpanish(state, token, text);

  const { lines } = state;
  let line = lines[lines.length - 1];
  const onlyMarks = /^[\s.,;:!?…]+$/.test(text);
  if (!line && onlyMarks) return;
  const speaker = token.speaker ?? line?.speaker ?? '1';
  if (!line || (!onlyMarks && (line.speaker !== speaker || pausedAfterSentence(line, token)))) {
    line = { speaker, en: '', es: '', end: 0, spanish: false, closed: false };
    lines.push(line);
  }
  line.en += line.en ? text : text.trimStart();
  line.end = token.end_ms ?? line.end;
  // Someone answering in Spanish is shown as spoken.
  if (token.language === 'es' || token.translation_status === 'none') {
    line.spanish = true;
    line.es += line.es ? text : text.trimStart();
  }
  moveOn(state);
}

function pausedAfterSentence(line, token) {
  if (!ENDS.test(line.en)) return false;
  return line.en.length > 140 || (token.start_ms ?? 0) - line.end > 900;
}

// Translations arrive a little after the words they belong to, possibly when
// the next person has already started, so give them to the oldest line still
// waiting (of the same speaker, when the service says who it was).
function addSpanish(state, token, text) {
  if (token.source_language === 'es') return;
  const { lines } = state;
  let target = null;
  for (let i = state.waiting; i < lines.length; i++) {
    const line = lines[i];
    if (line.spanish || (token.speaker != null && line.speaker !== token.speaker)) continue;
    target = line;
    if (!isTranslated(line, text)) break;
    if (i < lines.length - 1) line.closed = true; // once passed, later words must not come back to it
  }
  target ??= lines[lines.length - 1];
  if (!target) return;
  target.es += target.es ? text : text.trimStart();
  moveOn(state);
}

function isTranslated(line, next) {
  if (line.spanish || line.closed) return true;
  if (!line.es) return false;
  const said = sentenceCount(line.en);
  // Cut off mid-sentence: done once the Spanish clearly starts a new sentence.
  if (!said) return /^\s*[¿¡]/.test(next) || (/^\s*\p{Lu}/u.test(next) && (ENDS.test(line.es) || line.es.length > line.en.length * 0.6));
  return sentenceCount(line.es) >= said && ENDS.test(line.es);
}

function moveOn(state) {
  const last = state.lines.length - 1;
  while (state.waiting < last && (isTranslated(state.lines[state.waiting], '') || last - state.waiting > 4)) state.waiting++;
}
