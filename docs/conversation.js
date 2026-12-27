// The conversation, kept on this phone, so that it is still there when the app
// reloads (changing direction does that) or the phone closes it in the background.
// Also writes it out as plain text, to send or copy.

export const KEEP = 12 * 3600e3; // after this, a line is not brought back

// lines: [{ from, to, heard, shown, who, at }] -> text to store
export const pack = (lines) => JSON.stringify(lines);

export function unpack(text, now = Date.now()) {
  let saved;
  try { saved = JSON.parse(text); } catch { return []; }
  if (!Array.isArray(saved)) return [];
  const language = (l) => ['en', 'es', 'fr'].includes(l);
  return saved.filter((l) => l && language(l.from) && language(l.to)
    && typeof l.heard === 'string' && typeof l.shown === 'string' && l.shown
    && typeof l.at === 'number' && l.at <= now && now - l.at < KEEP)
    .map(({ from, to, heard, shown, who, at }) => ({ from, to, heard, shown, at, who: typeof who === 'string' ? who : null }));
}

// Both languages, with a name only when the speaker changes:
//   Ana:
//   ¿Tienes hambre?
//   (Are you hungry?)
export function asText(lines, title) {
  const out = [title];
  let before = null;
  for (const { heard, shown, who } of lines) {
    out.push('');
    if (who && who !== before) out.push(`${who}:`);
    before = who;
    out.push(shown);
    if (heard && heard !== shown) out.push(`(${heard})`);
  }
  return out.join('\n');
}
