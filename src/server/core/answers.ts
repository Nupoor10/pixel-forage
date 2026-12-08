/** Lowercase, strip accents and punctuation, collapse spaces, drop a leading article. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip Latin accents
    .replace(/[^\p{L}\p{N}\p{M}\s]/gu, ' ') // punctuation becomes a space
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an) /, '');
}

/** Normalized with all spaces removed: "Taj-Mahal", "taj mahal", "TAJMAHAL" all give "tajmahal". */
export function compact(s: string): string {
  return normalize(s).replace(/\s/g, '');
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[a.length]![b.length]!;
}

/** Exact match on the compact form, or one typo for answers of 6+ characters. */
export function isCorrect(guess: string, accepted: string[]): boolean {
  const g = compact(guess);
  if (!g) return false;
  return accepted.some((raw) => {
    const a = compact(raw);
    if (!a) return false;
    return a === g || (a.length >= 6 && levenshtein(a, g) <= 1);
  });
}