import { CustomFoodTemplate, DailyLog, UserProfile } from '../types';

/**
 * "What can I eat now?" suggester.
 *
 * Given the user's day so far + their profile targets + a candidate pool
 * of foods, score each candidate by how well 1 base serving fills the
 * remaining macro gaps. Return the top N.
 *
 * Scoring philosophy:
 *  - We want food.macros ≤ remaining (don't push the user OVER their goal).
 *  - Among foods that don't overshoot, we want the one that fills the
 *    BIGGEST gap (most useful right now). Protein and fat are weighted
 *    heavier than carbs because they're harder to hit and more important
 *    for satiety / hormonal balance.
 *  - Foods already eaten today are filtered out so the user gets variety.
 *  - Pure local computation — no API, no backend.
 */

export interface MacroGap {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Suggestion {
  food: CustomFoodTemplate;
  score: number;
  /** What this food would contribute to each macro at 1 base serving. */
  contribution: { kcal: number; protein: number; carbs: number; fat: number };
}

/** Compute the macro gap (target − consumed). Floors at 0; never negative. */
export function computeMacroGap(profile: UserProfile, log: DailyLog | null): MacroGap {
  const consumed = log
    ? { kcal: log.totalCalories || 0, protein: log.totalProtein || 0, carbs: log.totalCarbs || 0, fat: log.totalFats || 0 }
    : { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  return {
    kcal:    Math.max(0, profile.targetCalories  - consumed.kcal),
    protein: Math.max(0, profile.macroSplit.protein - consumed.protein),
    carbs:   Math.max(0, profile.macroSplit.carbs   - consumed.carbs),
    fat:     Math.max(0, profile.macroSplit.fats    - consumed.fat),
  };
}

/**
 * Score a single food's fit against the remaining macro gap.
 *
 * For each macro:
 *  - If the gap is 0, the food's contribution to that macro is irrelevant
 *    (return 0 for that axis).
 *  - If `contribution ≤ gap`, the score for that axis is `contribution / gap`
 *    in [0, 1] — closer to 1 = bigger gap-filler.
 *  - If `contribution > gap`, apply a quadratic overshoot penalty so foods
 *    that obliterate the budget rank below those that just shy of it.
 */
function macroAxisScore(contribution: number, gap: number): number {
  if (gap <= 0) return 0;            // axis already filled, ignore
  if (contribution <= 0) return 0;    // food doesn't contribute
  if (contribution <= gap) return contribution / gap; // 0..1 = useful
  // Overshoot: penalize roughly proportional to how far we go over
  const overshoot = (contribution - gap) / gap;
  return Math.max(-1.5, 1 - overshoot * 1.8);
}

export function fitScore(food: CustomFoodTemplate, gap: MacroGap): number {
  // Weighted sum — protein matters most, then kcal/fat, carbs least.
  return (
    macroAxisScore(food.baseProtein,  gap.protein) * 3.0 +
    macroAxisScore(food.baseCalories, gap.kcal)    * 2.0 +
    macroAxisScore(food.baseFats,     gap.fat)     * 2.0 +
    macroAxisScore(food.baseCarbs,    gap.carbs)   * 1.0
  );
}

export function suggestFoods(
  pool: CustomFoodTemplate[],
  profile: UserProfile,
  log: DailyLog | null,
  topN: number = 3,
): { suggestions: Suggestion[]; gap: MacroGap } {
  const gap = computeMacroGap(profile, log);

  // If user is fully fed, nothing to suggest.
  const totalGap = gap.kcal + gap.protein + gap.carbs + gap.fat;
  if (totalGap <= 0) return { suggestions: [], gap };

  // Filter out foods already eaten today (case-insensitive name match) so
  // suggestions feel fresh, not "you should eat another idli."
  const eatenNames = new Set(
    (log?.foods || []).map(f => f.name.trim().toLowerCase())
  );
  const candidates = pool.filter(f => !eatenNames.has(f.name.trim().toLowerCase()));

  const ranked = candidates
    .map<Suggestion>(food => ({
      food,
      score: fitScore(food, gap),
      contribution: {
        kcal: food.baseCalories,
        protein: food.baseProtein,
        carbs: food.baseCarbs,
        fat: food.baseFats,
      },
    }))
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN);

  return { suggestions: ranked, gap };
}
