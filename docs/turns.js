// Finds where the speaker changes inside one phrase. People often answer before
// the other has quite finished, so there is no pause to cut at.

// How alike two stretches of about 1.5 seconds must be to count as one person.
const SAME = 0.3;

// `voices` describes the phrase stretch by stretch. Returns the groups of
// neighbouring stretches that belong together: [[first, last], ...].
export function turns(voices, same = SAME) {
  const groups = [];
  voices.forEach((voice, i) => {
    const now = groups[groups.length - 1];
    if (now && alike(now.sum, voice) >= same) {
      add(now.sum, voice);
      now.last = i;
    } else {
      groups.push({ first: i, last: i, sum: unit(voice) });
    }
  });
  // One odd stretch in the middle is the moment both were heard, or a laugh.
  for (let i = groups.length - 2; i > 0; i--) {
    const [before, odd, after] = [groups[i - 1], groups[i], groups[i + 1]];
    if (odd.first !== odd.last) continue;
    if (alike(before.sum, after.sum) >= same) {
      add(before.sum, after.sum);
      before.last = after.last;
      groups.splice(i, 2);
      i--;
    } else if (alike(before.sum, odd.sum) >= alike(after.sum, odd.sum)) {
      before.last = odd.last;
      groups.splice(i, 1);
    } else {
      after.first = odd.first;
      groups.splice(i, 1);
    }
  }
  return groups.map(({ first, last, sum }) => ({ first, last, voice: sum }));
}

function unit(voice) {
  const size = Math.hypot(...voice) || 1;
  return Float32Array.from(voice, (v) => v / size);
}

function add(sum, voice) {
  unit(voice).forEach((v, i) => { sum[i] += v; });
}

export function alike(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot / ((Math.hypot(...a) * Math.hypot(...b)) || 1);
}

// Cuts `text` where its parts, written down again one by one, show that it
// should be cut. The first writing heard everything together, so its words are
// the better ones. Returns null when a part would be left with nothing.
export function divide(text, parts) {
  const words = text.split(/\s+/).filter(Boolean);
  const plain = (word) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const mine = words.map(plain);
  const theirs = parts.map((part) => part.split(/\s+/).map(plain).filter(Boolean));
  const again = theirs.flat();
  const ahead = distances(mine, again);
  const behind = distances([...mine].reverse(), [...again].reverse());
  const cuts = [0];
  let at = 0;
  for (const part of theirs.slice(0, -1)) {
    at += part.length;
    let best = 0;
    let least = Infinity;
    for (let i = 0; i <= mine.length; i++) {
      const cost = ahead[i][at] + behind[mine.length - i][again.length - at];
      if (cost < least) [best, least] = [i, cost];
    }
    cuts.push(best);
  }
  cuts.push(words.length);
  const divided = parts.map((_, i) => words.slice(cuts[i], cuts[i + 1]).join(' '));
  if (divided.some((part) => !/\p{L}/u.test(part))) return null;
  return divided.map((part) => part.charAt(0).toUpperCase() + part.slice(1));
}

// How many words differ between every beginning of `a` and every beginning of `b`.
function distances(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d;
}
