/**
 * Tiny UUID-ish generator. We don't strictly need RFC4122 compliance —
 * just collision-resistance for IDs created within the same app session.
 *
 * Why this and not `Date.now()`: two custom foods created within the same
 * millisecond would collide. The Date.now()-prefixed version below adds
 * 6 random base-36 characters so the chance of a collision drops to
 * ~1 in 2 billion per millisecond — effectively zero.
 *
 * Why not `crypto.randomUUID()`: not available on all RN runtimes
 * without a polyfill, and we don't need full UUID format anyway.
 */
export function shortUuid(prefix: string = ''): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  const rand2 = Math.random().toString(36).slice(2, 6);
  return `${prefix}${ts}_${rand}${rand2}`;
}

/** Stricter UUID for cases where downstream tools expect dashes. */
export function uuidLike(): string {
  const seg = (n: number) => Array.from({ length: n }, () =>
    Math.floor(Math.random() * 16).toString(16)
  ).join('');
  return `${seg(8)}-${seg(4)}-${seg(4)}-${seg(4)}-${seg(12)}`;
}
