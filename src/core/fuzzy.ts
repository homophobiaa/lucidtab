export interface Match {
  score: number;
  at: number[];
}
const isWordChar = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

/** Subsequence match favouring exact, prefix, word-start and consecutive hits. Null when no match. */
export function fuzzy(query: string, text: string): Match | null {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (!q) return { score: 0, at: [] };
  const direct = t.indexOf(q);
  if (direct >= 0) {
    const start = direct === 0 ? 60 : isWordChar(t[direct - 1]) ? 0 : 35;
    return {
      score: 60 + start + (q.length / t.length) * 30 - direct * 0.1,
      at: Array.from(q, (_, i) => direct + i),
    };
  }
  const at: number[] = [];
  let score = 0;
  let from = 0;
  for (const c of q) {
    if (c === ' ') continue;
    // Prefer a word start over the next occurrence.
    let i = t.indexOf(c, from);
    if (i < 0) return null;
    const consecutive = at.length > 0 && i === (at.at(-1) as number) + 1;
    if (!consecutive) {
      for (let j = i; j >= 0; j = t.indexOf(c, j + 1)) {
        if (!isWordChar(t[j - 1])) {
          i = j;
          break;
        }
      }
    }
    score += i === (at.at(-1) ?? -2) + 1 ? 6 : isWordChar(t[i - 1]) ? -1.5 : 8;
    at.push(i);
    from = i + 1;
  }
  const spread = (at.at(-1) as number) - (at[0] as number) - at.length;
  score -= spread * 0.35;
  return score > q.length * 0.8 ? { score: score + 5, at } : null;
}

/** Best of title and address; every word of the query must match one of them. */
export function matchItem(query: string, title: string, sub = ''): Match | null {
  const whole = fuzzy(query, title);
  if (whole && whole.score >= 60) return whole;
  let score = 0;
  const at: number[] = [];
  for (const w of query.trim().split(/\s+/)) {
    const a = fuzzy(w, title);
    const b = sub ? fuzzy(w, sub) : null;
    if (!a && !b) return whole;
    if (a && (!b || a.score >= b.score * 0.8)) {
      score += a.score;
      at.push(...a.at);
    } else if (b) score += b.score * 0.75;
  }
  const n = query.trim().split(/\s+/).length;
  return { score: Math.max(score / n, whole?.score ?? 0), at: [...new Set(at)].sort((x, y) => x - y) };
}
