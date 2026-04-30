import type { MealType } from '../types';

/**
 * Returns a standardized YYYY-MM-DD date string based on the local time of the device.
 * Using getFullYear/getMonth/getDate is safer than shifting UTC timestamps.
 */
export const getLocalDateString = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Heuristic mapping from time-of-day to meal slot. Used to auto-pick a sensible
 * default for the meal-type chip when the user adds a food, without forcing
 * them to choose every time.
 */
export const guessMealType = (date: Date = new Date()): MealType => {
  const h = date.getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  if (h < 21) return 'dinner';
  return 'snack';
};

/**
 * Returns the YYYY-MM-DD strings for the last `days` days, oldest → newest.
 * Used by the dashboard's 7-day summary card.
 */
export const getRecentDateStrings = (days: number, from: Date = new Date()): string[] => {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(from);
    d.setDate(d.getDate() - i);
    out.push(getLocalDateString(d));
  }
  return out;
};
