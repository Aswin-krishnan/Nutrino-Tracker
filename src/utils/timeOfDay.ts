/**
 * Time-of-day theming helpers.
 *
 * Returns small palette adjustments based on the hour, so the app's
 * background subtly shifts hue through the day:
 *   - 5–10am: cool, crisp (lean blue / mint)
 *   - 10am–4pm: neutral (palette baseline)
 *   - 4–8pm: warm (slight amber wash)
 *   - 8pm–5am: deep (slight indigo wash)
 *
 * These are NOT a different theme — they're a subtle accent overlay
 * applied on top of the user's chosen palette. Most users won't
 * consciously notice; the app just feels alive.
 */

export type TimeBand = 'morning' | 'midday' | 'evening' | 'night';

export function timeBand(date: Date = new Date()): TimeBand {
  const h = date.getHours();
  if (h >= 5 && h < 10)  return 'morning';
  if (h >= 10 && h < 16) return 'midday';
  if (h >= 16 && h < 20) return 'evening';
  return 'night';
}

/**
 * Returns a hex tint to layer over the screen background as a soft
 * accent. Format: 8-char hex (#RRGGBBAA). Use as a top-of-screen
 * LinearGradient overlay or a low-alpha View.
 */
export function timeOfDayTint(band: TimeBand = timeBand()): string {
  switch (band) {
    case 'morning': return '#7dd3fc14'; // 8% sky-blue
    case 'midday':  return '#00000000'; // none
    case 'evening': return '#fbbf240f'; // 6% amber
    case 'night':   return '#6366f114'; // 8% indigo
  }
}

/** A short text greeting hint that pairs with the band. */
export function timeOfDayLabel(band: TimeBand = timeBand()): string {
  switch (band) {
    case 'morning': return 'Morning';
    case 'midday':  return 'Afternoon';
    case 'evening': return 'Evening';
    case 'night':   return 'Late night';
  }
}
