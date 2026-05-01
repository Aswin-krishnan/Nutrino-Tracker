import { MealType } from '../types';

/**
 * Shared meal-type catalogue used by:
 *  - Add Food (chip selector when logging a meal)
 *  - Dashboard edit-meal modal (so users can correct a wrong meal slot
 *    without having to delete + re-log).
 */
export const MEAL_OPTIONS: { key: MealType; label: string; icon: string }[] = [
  { key: 'breakfast', label: 'Breakfast', icon: 'sun' },
  { key: 'lunch',     label: 'Lunch',     icon: 'utensils' },
  { key: 'dinner',    label: 'Dinner',    icon: 'moon' },
  { key: 'snack',     label: 'Snack',     icon: 'cookie-bite' },
];
