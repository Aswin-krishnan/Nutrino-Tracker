/**
 * Lightweight email-domain typo detection.
 *
 * Catches common fat-finger mistakes against a curated list of popular
 * providers (Gmail, Yahoo, Outlook, Hotmail, iCloud, Proton, etc.). Returns
 * a suggested correction or null when the domain looks fine.
 *
 * No external dependency — uses a simple Levenshtein distance check.
 */

const POPULAR_DOMAINS = [
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
  'live.com',
  'rediffmail.com',
  'aol.com',
  'me.com',
  'msn.com',
];

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[a.length][b.length];
}

/**
 * Returns a suggested email correction (e.g., "you@gmail.com") when the
 * supplied address has a likely typo'd domain. Null otherwise.
 */
export function suggestEmailCorrection(email: string): string | null {
  if (!email || !email.includes('@')) return null;
  const [local, domain] = email.split('@');
  if (!domain || !local) return null;
  const lower = domain.toLowerCase();
  if (POPULAR_DOMAINS.includes(lower)) return null;

  let bestMatch: string | null = null;
  let bestDistance = Infinity;
  for (const known of POPULAR_DOMAINS) {
    const d = levenshtein(lower, known);
    if (d < bestDistance) {
      bestDistance = d;
      bestMatch = known;
    }
  }
  // Only suggest when the typo is small (1–2 chars) AND the domains are
  // similar in length, to avoid pestering users who legitimately use a
  // less-common provider.
  if (bestMatch && bestDistance > 0 && bestDistance <= 2 && Math.abs(bestMatch.length - lower.length) <= 2) {
    return `${local}@${bestMatch}`;
  }
  return null;
}
