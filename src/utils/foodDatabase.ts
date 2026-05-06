import { CustomFoodTemplate } from '../types';

/**
 * Score a food name against a search query for fuzzy matching.
 * Higher = better match; 0 = no match.
 *
 * Heuristics (designed for typo-tolerance without needing a fuzzy library):
 *   - exact substring match → big bonus
 *   - prefix match on any word → bigger bonus
 *   - chars-in-order match (e.g. "muslblz" hits "MuscleBlaze") → small bonus
 *   - shorter names with the same hit beat longer ones (helps "Idli" rank
 *     above "Masala Dosa with Idli Sambar")
 */
export function scoreFoodMatch(name: string, query: string): number {
  if (!query) return 0;
  const n = name.toLowerCase();
  const q = query.toLowerCase().trim();
  if (!q) return 0;

  let score = 0;

  // Exact substring
  const idx = n.indexOf(q);
  if (idx >= 0) {
    score += 100;
    if (idx === 0) score += 50; // starts at the beginning of the name
  }

  // Word-prefix bonus: any whitespace-delimited word starts with the query
  const words = n.split(/[\s/().,]+/).filter(Boolean);
  for (const w of words) {
    if (w.startsWith(q)) {
      score += 60;
      break;
    }
  }

  // Chars-in-order (subsequence) match — typo-tolerant fallback.
  // Each query character must appear in `name` in order, but not adjacent.
  if (score === 0) {
    let qi = 0;
    for (let i = 0; i < n.length && qi < q.length; i++) {
      if (n[i] === q[qi]) qi++;
    }
    if (qi === q.length) {
      // Tighter (shorter span between chars) = better.
      score += Math.max(10, 40 - (n.length - q.length));
    }
  }

  // Shorter names rank higher when scores are otherwise tied.
  if (score > 0) score += Math.max(0, 30 - n.length);

  return score;
}

export function searchFoods<T extends { name: string }>(items: T[], query: string): T[] {
  if (!query.trim()) return items;
  const scored = items
    .map(item => ({ item, score: scoreFoodMatch(item.name, query) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item);
  return scored;
}

export const LOCAL_FOOD_DB: CustomFoodTemplate[] = [
  { id: 'p_mb_whey_gold', name: 'MuscleBlaze Whey Gold', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 120, baseProtein: 25, baseCarbs: 1.5, baseFats: 1.5 },
  { id: 'p_mb_biozyme', name: 'MuscleBlaze Biozyme Whey Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 33, baseCalories: 134, baseProtein: 25, baseCarbs: 4, baseFats: 2 },
  { id: 'p_mb_biozyme_iso', name: 'MuscleBlaze Biozyme Whey Isolate', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 34, baseCalories: 110, baseProtein: 29, baseCarbs: 1, baseFats: 0.5 },
  { id: 'p_mb_raw_whey', name: 'MuscleBlaze Raw Whey Concentrate', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 118, baseProtein: 24, baseCarbs: 2.5, baseFats: 2.5 },
  { id: 'p_mb_whey_energy', name: 'MuscleBlaze Whey Energy', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 118, baseProtein: 22, baseCarbs: 3, baseFats: 2 },
  { id: 'p_on_gold_standard', name: 'Optimum Nutrition Gold Standard Whey', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 31, baseCalories: 120, baseProtein: 24, baseCarbs: 3, baseFats: 1.5 },
  { id: 'p_on_isolate', name: 'Optimum Nutrition Whey Isolate', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 110, baseProtein: 25, baseCarbs: 1, baseFats: 0.5 },
  { id: 'p_on_serious_mass', name: 'Optimum Nutrition Serious Mass', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 167, baseCalories: 625, baseProtein: 25, baseCarbs: 126, baseFats: 2.2 },
  { id: 'p_on_casein', name: 'Optimum Nutrition Casein Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 33, baseCalories: 120, baseProtein: 24, baseCarbs: 3, baseFats: 1 },
  { id: 'p_dy_iso100_hydro', name: 'Dymatize ISO100 Hydrolyzed Whey', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 110, baseProtein: 25, baseCarbs: 2, baseFats: 0 },
  { id: 'p_dy_iso100_fruity', name: 'Dymatize ISO100 Fruity Pebbles Edition', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 32, baseCalories: 110, baseProtein: 25, baseCarbs: 2, baseFats: 0 },
  { id: 'p_dy_iso100_choc', name: 'Dymatize ISO100 Gourmet Chocolate', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 32, baseCalories: 120, baseProtein: 25, baseCarbs: 2, baseFats: 0.5 },
  { id: 'p_dy_iso100_cookies', name: 'Dymatize ISO100 Cookies and Cream', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 32, baseCalories: 110, baseProtein: 25, baseCarbs: 2, baseFats: 0.5 },
  { id: 'p_dy_elite', name: 'Dymatize Elite Whey Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 36, baseCalories: 140, baseProtein: 25, baseCarbs: 3, baseFats: 2 },
  { id: 'p_dy_elite_100', name: 'Dymatize Elite 100% Whey', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 36, baseCalories: 140, baseProtein: 25, baseCarbs: 3, baseFats: 2 },
  { id: 'p_dy_elite_casein', name: 'Dymatize Elite Casein Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 35, baseCalories: 130, baseProtein: 25, baseCarbs: 4, baseFats: 1.5 },
  { id: 'p_dy_super_mass', name: 'Dymatize Super Mass Gainer', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 166, baseCalories: 640, baseProtein: 26, baseCarbs: 123, baseFats: 5 },
  { id: 'p_dy_plant', name: 'Dymatize Complete Plant Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 42, baseCalories: 160, baseProtein: 25, baseCarbs: 5, baseFats: 2.5 },
  { id: 'p_mp_impact', name: 'MyProtein Impact Whey Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 25, baseCalories: 103, baseProtein: 21, baseCarbs: 1.5, baseFats: 1.8 },
  { id: 'p_mp_isolate', name: 'MyProtein Whey Isolate', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 25, baseCalories: 93, baseProtein: 23, baseCarbs: 0.6, baseFats: 0.1 },
  { id: 'p_mp_clear_iso', name: 'MyProtein Clear Whey Isolate', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 25, baseCalories: 83, baseProtein: 20, baseCarbs: 0.5, baseFats: 0.1 },
  { id: 'p_mp_casein', name: 'MyProtein Casein Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 105, baseProtein: 23, baseCarbs: 1.5, baseFats: 0.5 },
  { id: 'p_mt_nitrotech_gold', name: 'MuscleTech NitroTech Whey Gold', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 33, baseCalories: 120, baseProtein: 24, baseCarbs: 2, baseFats: 2 },
  { id: 'p_mt_nitrotech_iso', name: 'MuscleTech NitroTech Whey Isolate', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 34, baseCalories: 120, baseProtein: 25, baseCarbs: 2, baseFats: 0.5 },
  { id: 'p_mt_mass_tech', name: 'MuscleTech Mass Tech', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 230, baseCalories: 840, baseProtein: 63, baseCarbs: 132, baseFats: 9 },
  { id: 'p_iso_iso', name: 'Isopure Whey Isolate', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 31, baseCalories: 100, baseProtein: 25, baseCarbs: 0, baseFats: 0.5 },
  { id: 'p_iso_low_carb', name: 'Isopure Low Carb Whey', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 31, baseCalories: 110, baseProtein: 25, baseCarbs: 1.5, baseFats: 0.5 },
  { id: 'p_iso_zero_carb', name: 'Isopure Zero Carb Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 31, baseCalories: 100, baseProtein: 25, baseCarbs: 0, baseFats: 0.5 },
  { id: 'p_avvatar_whey', name: 'Avvatar Whey Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 35, baseCalories: 120, baseProtein: 24, baseCarbs: 3, baseFats: 1.5 },
  { id: 'p_avvatar_isorich', name: 'Avvatar Isorich Whey', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 35, baseCalories: 115, baseProtein: 28, baseCarbs: 1, baseFats: 0.5 },
  { id: 'p_nakpro_whey', name: 'Nakpro Whey Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 33, baseCalories: 120, baseProtein: 24, baseCarbs: 2.5, baseFats: 2 },
  { id: 'p_nakpro_isolate', name: 'Nakpro Whey Isolate', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 33, baseCalories: 110, baseProtein: 28, baseCarbs: 1, baseFats: 0.5 },
  { id: 'p_asitis_whey', name: 'AS-IT-IS Whey Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 119, baseProtein: 24, baseCarbs: 2, baseFats: 1.5 },
  { id: 'p_asitis_iso', name: 'AS-IT-IS Whey Isolate', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 110, baseProtein: 27, baseCarbs: 1, baseFats: 0 },
  { id: 'p_gnc_pro', name: 'GNC Pro Performance Whey', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 35, baseCalories: 130, baseProtein: 24, baseCarbs: 5, baseFats: 2 },
  { id: 'p_gnc_amp', name: 'GNC AMP Wheybolic', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 50, baseCalories: 200, baseProtein: 40, baseCarbs: 7, baseFats: 1 },
  { id: 'p_whole_truth', name: 'The Whole Truth Whey Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 115, baseProtein: 24, baseCarbs: 2, baseFats: 1 },
  { id: 'p_oziva_plant', name: 'Oziva Plant Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 33, baseCalories: 120, baseProtein: 21, baseCarbs: 6, baseFats: 1 },
  { id: 'p_oziva_herbs', name: 'Oziva Protein and Herbs', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 32, baseCalories: 120, baseProtein: 22, baseCarbs: 6, baseFats: 1 },
  { id: 'p_nutrabay_pure', name: 'Nutrabay Pure Whey Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 118, baseProtein: 24, baseCarbs: 2, baseFats: 1.5 },
  { id: 'p_nutrabay_gold', name: 'Nutrabay Gold Whey', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 120, baseProtein: 25, baseCarbs: 2.5, baseFats: 1.5 },
  { id: 'p_trunativ', name: 'Trunativ Whey Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 32, baseCalories: 124, baseProtein: 24, baseCarbs: 2.5, baseFats: 1.5 },
  { id: 'p_atom', name: 'Atom Whey Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 33, baseCalories: 125, baseProtein: 27, baseCarbs: 3, baseFats: 1 },
  { id: 'p_tata_1mg', name: 'Tata 1mg Whey Protein', baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 115, baseProtein: 24, baseCarbs: 2, baseFats: 1.5 },
  { id: 'p_protinex', name: 'Protinex Protein Powder', baseQuantity: 100, baseUnit: 'grams', baseCalories: 360, baseProtein: 34, baseCarbs: 54, baseFats: 1 },
  { id: 'p_horlicks_plus', name: 'Horlicks Protein Plus', baseQuantity: 100, baseUnit: 'grams', baseCalories: 350, baseProtein: 34, baseCarbs: 50, baseFats: 2 },
  { id: 'p_ensure', name: 'Ensure Protein Powder', baseQuantity: 100, baseUnit: 'grams', baseCalories: 400, baseProtein: 15, baseCarbs: 60, baseFats: 10 },
  { id: 'pb_alpino_smooth', name: 'Alpino Natural Peanut Butter Smooth', baseQuantity: 100, baseUnit: 'grams', baseCalories: 630, baseProtein: 30, baseCarbs: 19, baseFats: 49 },
  { id: 'pb_alpino_crunch', name: 'Alpino Natural Peanut Butter Crunch', baseQuantity: 100, baseUnit: 'grams', baseCalories: 630, baseProtein: 30, baseCarbs: 19, baseFats: 49 },
  { id: 'pb_alpino_choc', name: 'Alpino Chocolate Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 590, baseProtein: 19, baseCarbs: 36, baseFats: 41 },
  { id: 'pb_alpino_hp', name: 'Alpino High Protein Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 570, baseProtein: 33, baseCarbs: 21, baseFats: 40 },
  { id: 'pb_alpino_dark_choc', name: 'Alpino Dark Chocolate Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 580, baseProtein: 25, baseCarbs: 28, baseFats: 42 },
  { id: 'pb_pintola_natural', name: 'Pintola All Natural Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 630, baseProtein: 30, baseCarbs: 19, baseFats: 49 },
  { id: 'pb_pintola_hp', name: 'Pintola High Protein Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 570, baseProtein: 33, baseCarbs: 21, baseFats: 40 },
  { id: 'pb_pintola_organic', name: 'Pintola Organic Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 630, baseProtein: 30, baseCarbs: 19, baseFats: 49 },
  { id: 'pb_pintola_choc', name: 'Pintola Chocolate Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 595, baseProtein: 20, baseCarbs: 35, baseFats: 42 },
  { id: 'pb_myfit_smooth', name: 'MyFitness Peanut Butter Smooth', baseQuantity: 100, baseUnit: 'grams', baseCalories: 620, baseProtein: 26, baseCarbs: 18, baseFats: 50 },
  { id: 'pb_myfit_crunchy', name: 'MyFitness Peanut Butter Crunchy', baseQuantity: 100, baseUnit: 'grams', baseCalories: 620, baseProtein: 26, baseCarbs: 18, baseFats: 50 },
  { id: 'pb_myfit_choc', name: 'MyFitness Chocolate Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 610, baseProtein: 22, baseCarbs: 31, baseFats: 45 },
  { id: 'pb_asitis_natural', name: 'AS-IT-IS Peanut Butter Natural', baseQuantity: 100, baseUnit: 'grams', baseCalories: 630, baseProtein: 30, baseCarbs: 19, baseFats: 49 },
  { id: 'pb_asitis_crunchy', name: 'AS-IT-IS Peanut Butter Crunchy', baseQuantity: 100, baseUnit: 'grams', baseCalories: 630, baseProtein: 30, baseCarbs: 19, baseFats: 49 },
  { id: 'pb_mb_hp', name: 'MuscleBlaze High Protein Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 550, baseProtein: 30, baseCarbs: 25, baseFats: 35 },
  { id: 'pb_mb_natural', name: 'MuscleBlaze Natural Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 600, baseProtein: 29, baseCarbs: 15, baseFats: 48 },
  { id: 'pb_mp_smooth', name: 'MyProtein Peanut Butter Smooth', baseQuantity: 100, baseUnit: 'grams', baseCalories: 579, baseProtein: 30, baseCarbs: 12, baseFats: 46 },
  { id: 'pb_mp_crunchy', name: 'MyProtein Peanut Butter Crunchy', baseQuantity: 100, baseUnit: 'grams', baseCalories: 579, baseProtein: 30, baseCarbs: 12, baseFats: 46 },
  { id: 'pb_sundrop_smooth', name: 'Sundrop Peanut Butter Smooth', baseQuantity: 100, baseUnit: 'grams', baseCalories: 620, baseProtein: 25, baseCarbs: 20, baseFats: 50 },
  { id: 'pb_sundrop_crunchy', name: 'Sundrop Peanut Butter Crunchy', baseQuantity: 100, baseUnit: 'grams', baseCalories: 620, baseProtein: 25, baseCarbs: 20, baseFats: 50 },
  { id: 'pb_droetker', name: 'Dr Oetker FunFoods Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 620, baseProtein: 25, baseCarbs: 20, baseFats: 50 },
  { id: 'pb_disano', name: 'DiSano Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 625, baseProtein: 30, baseCarbs: 18, baseFats: 49 },
  { id: 'pb_bagrrys', name: 'Bagrrys Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 630, baseProtein: 30, baseCarbs: 19, baseFats: 49 },
  { id: 'pb_yogabar', name: 'Yoga Bar Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 580, baseProtein: 26, baseCarbs: 22, baseFats: 45 },
  { id: 'pb_happyjars', name: 'Happy Jars Peanut Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 630, baseProtein: 30, baseCarbs: 18, baseFats: 49 },
  { id: 'o_yogabar', name: 'Yogabar Protein Oats', baseQuantity: 100, baseUnit: 'grams', baseCalories: 380, baseProtein: 26, baseCarbs: 50, baseFats: 8 },
  { id: 'o_saffola', name: 'Saffola Oats', baseQuantity: 100, baseUnit: 'grams', baseCalories: 389, baseProtein: 13, baseCarbs: 66, baseFats: 8 },
  { id: 'o_quaker', name: 'Quaker Oats', baseQuantity: 100, baseUnit: 'grams', baseCalories: 389, baseProtein: 13, baseCarbs: 66, baseFats: 8 },
  { id: 'o_bagrrys_o', name: 'Bagrrys Oats', baseQuantity: 100, baseUnit: 'grams', baseCalories: 388, baseProtein: 14, baseCarbs: 65, baseFats: 8 },
  { id: 'o_true_elem', name: 'True Elements Oats', baseQuantity: 100, baseUnit: 'grams', baseCalories: 385, baseProtein: 13, baseCarbs: 66, baseFats: 8 },
  { id: 'o_kelloggs', name: 'Kelloggs Oats', baseQuantity: 100, baseUnit: 'grams', baseCalories: 380, baseProtein: 11, baseCarbs: 68, baseFats: 8 },
  { id: 'o_plain', name: 'Plain Oats', baseQuantity: 100, baseUnit: 'grams', baseCalories: 389, baseProtein: 13, baseCarbs: 66, baseFats: 8 },
  { id: 'o_masala', name: 'Masala Oats', baseQuantity: 100, baseUnit: 'grams', baseCalories: 370, baseProtein: 11, baseCarbs: 64, baseFats: 8 },
  { id: 'r_white', name: 'White Rice', baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 2.7, baseCarbs: 28, baseFats: 0.3 },
  { id: 'r_matta', name: 'Matta Rice', baseQuantity: 100, baseUnit: 'grams', baseCalories: 140, baseProtein: 3, baseCarbs: 30, baseFats: 0.5 },
  { id: 'r_jeerakasala', name: 'Jeerakasala Rice', baseQuantity: 100, baseUnit: 'grams', baseCalories: 132, baseProtein: 2.8, baseCarbs: 28.5, baseFats: 0.4 },
  { id: 'r_brown', name: 'Brown Rice', baseQuantity: 100, baseUnit: 'grams', baseCalories: 112, baseProtein: 2.6, baseCarbs: 23, baseFats: 0.9 },
  { id: 'r_red', name: 'Red Rice', baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 2.6, baseCarbs: 27, baseFats: 0.5 },
  { id: 'b_chapathi', name: 'Chapathi', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 40, baseCalories: 106, baseProtein: 3.5, baseCarbs: 20, baseFats: 1.5 },
  { id: 'b_porotta', name: 'Porotta', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 80, baseCalories: 270, baseProtein: 5, baseCarbs: 40, baseFats: 10 },
  { id: 'b_appam', name: 'Appam', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 60, baseCalories: 120, baseProtein: 2, baseCarbs: 25, baseFats: 1.5 },
  { id: 'b_idiyappam', name: 'Idiyappam', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 50, baseCalories: 70, baseProtein: 1.5, baseCarbs: 15, baseFats: 0.5 },
  { id: 'b_dosa', name: 'Dosa', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 80, baseCalories: 130, baseProtein: 3, baseCarbs: 25, baseFats: 2.5 },
  { id: 'b_masala_dosa', name: 'Masala Dosa', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 200, baseCalories: 290, baseProtein: 7, baseCarbs: 50, baseFats: 7 },
  { id: 'b_idli', name: 'Idli', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 50, baseCalories: 65, baseProtein: 2, baseCarbs: 14, baseFats: 0.2 },
  { id: 'b_puttu', name: 'Puttu', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 100, baseCalories: 180, baseProtein: 3.5, baseCarbs: 38, baseFats: 1.5 },
  { id: 'b_upma', name: 'Upma', baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 3, baseCarbs: 22, baseFats: 3.5 },
  { id: 'c_chicken', name: 'Chicken Curry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 160, baseProtein: 12, baseCarbs: 6, baseFats: 10 },
  { id: 'c_beef', name: 'Beef Curry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 195, baseProtein: 18, baseCarbs: 4, baseFats: 12 },
  { id: 'c_fish', name: 'Fish Curry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 14, baseCarbs: 5, baseFats: 6 },
  { id: 'c_egg', name: 'Egg Curry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 150, baseProtein: 8, baseCarbs: 5, baseFats: 11 },
  { id: 'c_veg', name: 'Vegetable Curry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 105, baseProtein: 3, baseCarbs: 10, baseFats: 6 },
  { id: 'c_sambar', name: 'Sambar', baseQuantity: 100, baseUnit: 'grams', baseCalories: 80, baseProtein: 4, baseCarbs: 11, baseFats: 2 },
  { id: 'c_rasam', name: 'Rasam', baseQuantity: 100, baseUnit: 'grams', baseCalories: 35, baseProtein: 1.5, baseCarbs: 6, baseFats: 0.5 },
  { id: 'c_avial', name: 'Avial', baseQuantity: 100, baseUnit: 'grams', baseCalories: 120, baseProtein: 3, baseCarbs: 9, baseFats: 8 },
  { id: 'c_thoran', name: 'Thoran', baseQuantity: 100, baseUnit: 'grams', baseCalories: 100, baseProtein: 3, baseCarbs: 8, baseFats: 6 },
  { id: 'c_olan', name: 'Olan', baseQuantity: 100, baseUnit: 'grams', baseCalories: 90, baseProtein: 1.5, baseCarbs: 6, baseFats: 7 },
  { id: 'c_kootu', name: 'Kootu Curry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 110, baseProtein: 4, baseCarbs: 12, baseFats: 5 },
  { id: 'c_theeyal', name: 'Theeyal', baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 3, baseCarbs: 10, baseFats: 9 },
  { id: 'g_alfaham', name: 'Alfaham Chicken', baseQuantity: 100, baseUnit: 'grams', baseCalories: 200, baseProtein: 24, baseCarbs: 2, baseFats: 11 },
  { id: 'g_shawaya', name: 'Shawaya Chicken', baseQuantity: 100, baseUnit: 'grams', baseCalories: 220, baseProtein: 23, baseCarbs: 3, baseFats: 13 },
  { id: 'g_grilled', name: 'Grilled Chicken', baseQuantity: 100, baseUnit: 'grams', baseCalories: 165, baseProtein: 31, baseCarbs: 0, baseFats: 3.6 },
  { id: 'g_tandoori', name: 'Tandoori Chicken', baseQuantity: 100, baseUnit: 'grams', baseCalories: 170, baseProtein: 26, baseCarbs: 1.5, baseFats: 7 },
  { id: 'g_ck_fry', name: 'Chicken Fry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 255, baseProtein: 20, baseCarbs: 8, baseFats: 16 },
  { id: 'g_ck_roast', name: 'Chicken Roast', baseQuantity: 100, baseUnit: 'grams', baseCalories: 240, baseProtein: 22, baseCarbs: 5, baseFats: 14 },
  { id: 'g_beef_fry', name: 'Beef Fry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 280, baseProtein: 25, baseCarbs: 4, baseFats: 18 },
  { id: 'g_fish_fry', name: 'Fish Fry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 220, baseProtein: 20, baseCarbs: 8, baseFats: 12 },
  { id: 'g_fish_pol', name: 'Fish Pollichathu', baseQuantity: 100, baseUnit: 'grams', baseCalories: 200, baseProtein: 21, baseCarbs: 5, baseFats: 10 },
  { id: 'd_par_beef', name: 'Parotta and Beef', baseQuantity: 100, baseUnit: 'grams', baseCalories: 285, baseProtein: 10, baseCarbs: 30, baseFats: 14 },
  { id: 'd_kap_fish', name: 'Kappa and Fish Curry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 170, baseProtein: 7, baseCarbs: 22, baseFats: 6 },
  { id: 'd_kap_beef', name: 'Kappa and Beef', baseQuantity: 100, baseUnit: 'grams', baseCalories: 220, baseProtein: 11, baseCarbs: 22, baseFats: 10 },
  { id: 'd_ck_biri', name: 'Chicken Biriyani', baseQuantity: 100, baseUnit: 'grams', baseCalories: 200, baseProtein: 9, baseCarbs: 26, baseFats: 7 },
  { id: 'd_bf_biri', name: 'Beef Biriyani', baseQuantity: 100, baseUnit: 'grams', baseCalories: 230, baseProtein: 10, baseCarbs: 26, baseFats: 9 },
  { id: 'd_vg_biri', name: 'Veg Biriyani', baseQuantity: 100, baseUnit: 'grams', baseCalories: 170, baseProtein: 4, baseCarbs: 28, baseFats: 5 },
  { id: 'f_banana', name: 'Banana', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 120, baseCalories: 107, baseProtein: 1.2, baseCarbs: 28, baseFats: 0.4 },
  { id: 'f_banana_nen', name: 'Nendran Banana', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 200, baseCalories: 200, baseProtein: 2.2, baseCarbs: 51, baseFats: 0.6 },
  { id: 'f_banana_rob', name: 'Robusta Banana', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 120, baseCalories: 110, baseProtein: 1.3, baseCarbs: 27, baseFats: 0.4 },
  { id: 'f_apple', name: 'Apple', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 180, baseCalories: 95, baseProtein: 0.5, baseCarbs: 25, baseFats: 0.3 },
  { id: 'f_orange', name: 'Orange', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 130, baseCalories: 62, baseProtein: 1.2, baseCarbs: 15, baseFats: 0.2 },
  { id: 'f_mosambi', name: 'Mosambi', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 150, baseCalories: 65, baseProtein: 1.2, baseCarbs: 16, baseFats: 0.2 },
  { id: 'f_mango', name: 'Mango', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 200, baseCalories: 120, baseProtein: 1.6, baseCarbs: 30, baseFats: 0.8 },
  { id: 'f_papaya', name: 'Papaya', baseQuantity: 100, baseUnit: 'grams', baseCalories: 43, baseProtein: 0.5, baseCarbs: 11, baseFats: 0.3 },
  { id: 'f_pine', name: 'Pineapple', baseQuantity: 100, baseUnit: 'grams', baseCalories: 50, baseProtein: 0.5, baseCarbs: 13, baseFats: 0.1 },
  { id: 'f_water', name: 'Watermelon', baseQuantity: 100, baseUnit: 'grams', baseCalories: 30, baseProtein: 0.6, baseCarbs: 8, baseFats: 0.2 },
  { id: 'f_musk', name: 'Muskmelon', baseQuantity: 100, baseUnit: 'grams', baseCalories: 34, baseProtein: 0.8, baseCarbs: 8, baseFats: 0.2 },
  { id: 'f_guava', name: 'Guava', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 165, baseCalories: 112, baseProtein: 4.2, baseCarbs: 24, baseFats: 1.6 },
  { id: 'f_pom', name: 'Pomegranate', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 280, baseCalories: 232, baseProtein: 4.8, baseCarbs: 53, baseFats: 3.4 },
  { id: 'f_grp_b', name: 'Black Grapes', baseQuantity: 100, baseUnit: 'grams', baseCalories: 67, baseProtein: 0.6, baseCarbs: 17, baseFats: 0.4 },
  { id: 'f_grp_g', name: 'Green Grapes', baseQuantity: 100, baseUnit: 'grams', baseCalories: 69, baseProtein: 0.7, baseCarbs: 18, baseFats: 0.2 },
  { id: 'f_straw', name: 'Strawberry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 32, baseProtein: 0.7, baseCarbs: 8, baseFats: 0.3 },
  { id: 'f_blue', name: 'Blueberry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 57, baseProtein: 0.7, baseCarbs: 14, baseFats: 0.3 },
  { id: 'f_kiwi', name: 'Kiwi', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 75, baseCalories: 46, baseProtein: 0.8, baseCarbs: 11, baseFats: 0.4 },
  { id: 'f_drag', name: 'Dragon Fruit', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 300, baseCalories: 180, baseProtein: 3.6, baseCarbs: 39, baseFats: 0 },
  { id: 'f_sapota', name: 'Sapota', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 80, baseCalories: 66, baseProtein: 0.3, baseCarbs: 15, baseFats: 0.9 },
  { id: 'f_cust', name: 'Custard Apple', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 250, baseCalories: 235, baseProtein: 5.3, baseCarbs: 60, baseFats: 0.8 },
  { id: 'f_jack', name: 'Jackfruit', baseQuantity: 100, baseUnit: 'grams', baseCalories: 95, baseProtein: 1.7, baseCarbs: 23, baseFats: 0.6 },
  { id: 'v_potato', name: 'Potato', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 150, baseCalories: 116, baseProtein: 3, baseCarbs: 26, baseFats: 0.2 },
  { id: 'v_onion', name: 'Onion', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 150, baseCalories: 60, baseProtein: 1.7, baseCarbs: 14, baseFats: 0.2 },
  { id: 'v_tomato', name: 'Tomato', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 100, baseCalories: 18, baseProtein: 0.9, baseCarbs: 4, baseFats: 0.2 },
  { id: 'v_carrot', name: 'Carrot', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 70, baseCalories: 29, baseProtein: 0.6, baseCarbs: 7, baseFats: 0.1 },
  { id: 'v_beans', name: 'Beans', baseQuantity: 100, baseUnit: 'grams', baseCalories: 31, baseProtein: 1.8, baseCarbs: 7, baseFats: 0.2 },
  { id: 'v_cabbage', name: 'Cabbage', baseQuantity: 100, baseUnit: 'grams', baseCalories: 25, baseProtein: 1.3, baseCarbs: 6, baseFats: 0.1 },
  { id: 'v_cauli', name: 'Cauliflower', baseQuantity: 100, baseUnit: 'grams', baseCalories: 25, baseProtein: 1.9, baseCarbs: 5, baseFats: 0.3 },
  { id: 'v_broc', name: 'Broccoli', baseQuantity: 100, baseUnit: 'grams', baseCalories: 34, baseProtein: 2.8, baseCarbs: 7, baseFats: 0.4 },
  { id: 'v_spinach', name: 'Spinach', baseQuantity: 100, baseUnit: 'grams', baseCalories: 23, baseProtein: 2.9, baseCarbs: 3.6, baseFats: 0.4 },
  { id: 'v_amaranth', name: 'Amaranth Leaves', baseQuantity: 100, baseUnit: 'grams', baseCalories: 23, baseProtein: 2.5, baseCarbs: 4, baseFats: 0.3 },
  { id: 'v_drumstick', name: 'Drumstick', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 50, baseCalories: 18, baseProtein: 1, baseCarbs: 4, baseFats: 0.1 },
  { id: 'v_drum_lv', name: 'Drumstick Leaves', baseQuantity: 100, baseUnit: 'grams', baseCalories: 64, baseProtein: 9.4, baseCarbs: 8, baseFats: 1.4 },
  { id: 'v_bitter', name: 'Bitter Gourd', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 100, baseCalories: 17, baseProtein: 1, baseCarbs: 4, baseFats: 0.2 },
  { id: 'v_snake', name: 'Snake Gourd', baseQuantity: 100, baseUnit: 'grams', baseCalories: 18, baseProtein: 0.5, baseCarbs: 3, baseFats: 0.3 },
  { id: 'v_ash', name: 'Ash Gourd', baseQuantity: 100, baseUnit: 'grams', baseCalories: 13, baseProtein: 0.4, baseCarbs: 3, baseFats: 0.2 },
  { id: 'v_pumpkin', name: 'Pumpkin', baseQuantity: 100, baseUnit: 'grams', baseCalories: 26, baseProtein: 1, baseCarbs: 6.5, baseFats: 0.1 },
  { id: 'v_cucum', name: 'Cucumber', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 200, baseCalories: 30, baseProtein: 1.4, baseCarbs: 7, baseFats: 0.2 },
  { id: 'v_capsi', name: 'Capsicum', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 120, baseCalories: 37, baseProtein: 1.2, baseCarbs: 7, baseFats: 0.4 },
  { id: 'v_green_ch', name: 'Green Chilli', baseQuantity: 100, baseUnit: 'grams', baseCalories: 40, baseProtein: 1.9, baseCarbs: 9, baseFats: 0.4 },
  { id: 'v_garlic', name: 'Garlic', baseQuantity: 100, baseUnit: 'grams', baseCalories: 149, baseProtein: 6.4, baseCarbs: 33, baseFats: 0.5 },
  { id: 'v_ginger', name: 'Ginger', baseQuantity: 100, baseUnit: 'grams', baseCalories: 80, baseProtein: 1.8, baseCarbs: 18, baseFats: 0.7 },
  { id: 'v_beetroot', name: 'Beetroot', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 150, baseCalories: 65, baseProtein: 2.4, baseCarbs: 15, baseFats: 0.3 },
  { id: 'v_brinjal', name: 'Brinjal', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 80, baseCalories: 20, baseProtein: 0.8, baseCarbs: 5, baseFats: 0.2 },
  { id: 'v_okra', name: 'Okra', baseQuantity: 100, baseUnit: 'grams', baseCalories: 33, baseProtein: 1.9, baseCarbs: 7, baseFats: 0.2 },
  { id: 'd_milk_full', name: 'Milk', baseQuantity: 100, baseUnit: 'ml', baseCalories: 62, baseProtein: 3.2, baseCarbs: 4.8, baseFats: 3.4 },
  { id: 'd_curd', name: 'Curd', baseQuantity: 100, baseUnit: 'grams', baseCalories: 61, baseProtein: 3.5, baseCarbs: 4.5, baseFats: 3.1 },
  { id: 'd_butter_m', name: 'Buttermilk', baseQuantity: 100, baseUnit: 'ml', baseCalories: 40, baseProtein: 3, baseCarbs: 5, baseFats: 1 },
  { id: 'd_paneer', name: 'Paneer', baseQuantity: 100, baseUnit: 'grams', baseCalories: 265, baseProtein: 18, baseCarbs: 1.2, baseFats: 21 },
  { id: 'd_cheese', name: 'Cheese', baseQuantity: 100, baseUnit: 'grams', baseCalories: 400, baseProtein: 25, baseCarbs: 1.3, baseFats: 33 },
  { id: 'e_boiled', name: 'Boiled Egg', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 50, baseCalories: 78, baseProtein: 6.3, baseCarbs: 0.6, baseFats: 5.3 },
  { id: 'e_oml', name: 'Omelette', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 60, baseCalories: 100, baseProtein: 6.5, baseCarbs: 1, baseFats: 8 },
  { id: 'e_roast', name: 'Egg Roast', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 100, baseCalories: 180, baseProtein: 9, baseCarbs: 5, baseFats: 13 },
  { id: 'e_bhurji', name: 'Egg Bhurji', baseQuantity: 100, baseUnit: 'grams', baseCalories: 165, baseProtein: 11, baseCarbs: 4, baseFats: 12 },
  { id: 'bev_tea', name: 'Tea (with milk + sugar)', baseQuantity: 100, baseUnit: 'ml', baseCalories: 50, baseProtein: 1.7, baseCarbs: 8, baseFats: 1.5 },
  { id: 'bev_black_tea', name: 'Black Tea', baseQuantity: 100, baseUnit: 'ml', baseCalories: 1, baseProtein: 0, baseCarbs: 0, baseFats: 0 },
  { id: 'bev_milk_tea', name: 'Milk Tea', baseQuantity: 100, baseUnit: 'ml', baseCalories: 50, baseProtein: 1.7, baseCarbs: 8, baseFats: 1.5 },
  { id: 'bev_green_tea', name: 'Green Tea', baseQuantity: 100, baseUnit: 'ml', baseCalories: 1, baseProtein: 0, baseCarbs: 0, baseFats: 0 },
  { id: 'bev_lemon_tea', name: 'Lemon Tea', baseQuantity: 100, baseUnit: 'ml', baseCalories: 2, baseProtein: 0, baseCarbs: 0.5, baseFats: 0 },
  { id: 'bev_coffee', name: 'Coffee (with milk + sugar)', baseQuantity: 100, baseUnit: 'ml', baseCalories: 50, baseProtein: 1.5, baseCarbs: 8, baseFats: 1.5 },
  { id: 'bev_black_coffee', name: 'Black Coffee', baseQuantity: 100, baseUnit: 'ml', baseCalories: 2, baseProtein: 0, baseCarbs: 0, baseFats: 0 },
  { id: 'bev_cold_coffee', name: 'Cold Coffee', baseQuantity: 100, baseUnit: 'ml', baseCalories: 80, baseProtein: 2.5, baseCarbs: 12, baseFats: 2.5 },
  { id: 's_sugar', name: 'Sugar', baseQuantity: 1, baseUnit: 'tsp', gramsPerPiece: 5, baseCalories: 19, baseProtein: 0, baseCarbs: 5, baseFats: 0 },
  { id: 's_jaggery', name: 'Jaggery', baseQuantity: 1, baseUnit: 'tsp', gramsPerPiece: 5, baseCalories: 19, baseProtein: 0, baseCarbs: 4.9, baseFats: 0 },
  { id: 's_honey', name: 'Honey', baseQuantity: 1, baseUnit: 'tsp', gramsPerPiece: 7, baseCalories: 21, baseProtein: 0, baseCarbs: 5.7, baseFats: 0 },
  { id: 'n_peanuts', name: 'Peanuts', baseQuantity: 100, baseUnit: 'grams', baseCalories: 567, baseProtein: 26, baseCarbs: 16, baseFats: 49 },
  { id: 'n_masala_peanuts', name: 'Masala Peanuts', baseQuantity: 100, baseUnit: 'grams', baseCalories: 540, baseProtein: 22, baseCarbs: 22, baseFats: 38 },
  { id: 'n_roast_peanuts', name: 'Roasted Peanuts', baseQuantity: 100, baseUnit: 'grams', baseCalories: 585, baseProtein: 24, baseCarbs: 21, baseFats: 49 },
  { id: 'n_cashew', name: 'Cashew Nuts', baseQuantity: 100, baseUnit: 'grams', baseCalories: 553, baseProtein: 18, baseCarbs: 30, baseFats: 44 },
  { id: 'n_almonds', name: 'Almonds', baseQuantity: 100, baseUnit: 'grams', baseCalories: 579, baseProtein: 21, baseCarbs: 22, baseFats: 50 },
  { id: 'n_walnuts', name: 'Walnuts', baseQuantity: 100, baseUnit: 'grams', baseCalories: 654, baseProtein: 15, baseCarbs: 14, baseFats: 65 },
  { id: 'n_dates', name: 'Dates', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 7, baseCalories: 20, baseProtein: 0.2, baseCarbs: 5.3, baseFats: 0 },
  { id: 'n_raisins', name: 'Raisins', baseQuantity: 100, baseUnit: 'grams', baseCalories: 299, baseProtein: 3.1, baseCarbs: 79, baseFats: 0.5 },
  { id: 'c_mayo', name: 'Mayonnaise', baseQuantity: 100, baseUnit: 'grams', baseCalories: 680, baseProtein: 1, baseCarbs: 1.5, baseFats: 75 },
  { id: 'c_ketchup', name: 'Ketchup', baseQuantity: 100, baseUnit: 'grams', baseCalories: 100, baseProtein: 1, baseCarbs: 24, baseFats: 0.4 },
  { id: 'c_coc_chutney', name: 'Coconut Chutney', baseQuantity: 100, baseUnit: 'grams', baseCalories: 200, baseProtein: 4, baseCarbs: 8, baseFats: 17 },
  { id: 'c_mint_chutney', name: 'Mint Chutney', baseQuantity: 100, baseUnit: 'grams', baseCalories: 60, baseProtein: 2, baseCarbs: 10, baseFats: 1 },
  { id: 'c_mango_pickle', name: 'Mango Pickle', baseQuantity: 100, baseUnit: 'grams', baseCalories: 250, baseProtein: 1, baseCarbs: 12, baseFats: 22 },
  { id: 'c_lime_pickle', name: 'Lime Pickle', baseQuantity: 100, baseUnit: 'grams', baseCalories: 230, baseProtein: 1, baseCarbs: 14, baseFats: 19 },
  { id: 'b_white_br', name: 'White Bread', baseQuantity: 1, baseUnit: 'slice', gramsPerPiece: 28, baseCalories: 75, baseProtein: 2.5, baseCarbs: 14, baseFats: 1 },
  { id: 'b_brwn_br', name: 'Brown Bread', baseQuantity: 1, baseUnit: 'slice', gramsPerPiece: 30, baseCalories: 70, baseProtein: 3, baseCarbs: 13, baseFats: 1 },
  { id: 'b_wheat_br', name: 'Whole Wheat Bread', baseQuantity: 1, baseUnit: 'slice', gramsPerPiece: 30, baseCalories: 75, baseProtein: 3.5, baseCarbs: 13, baseFats: 1 },
  { id: 'b_jam', name: 'Jam', baseQuantity: 100, baseUnit: 'grams', baseCalories: 250, baseProtein: 0.4, baseCarbs: 65, baseFats: 0 },
  { id: 'b_butter', name: 'Butter', baseQuantity: 100, baseUnit: 'grams', baseCalories: 717, baseProtein: 0.9, baseCarbs: 0.1, baseFats: 81 },
  { id: 'b_bisc', name: 'Biscuits', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 8, baseCalories: 38, baseProtein: 0.7, baseCarbs: 5.5, baseFats: 1.5 },
  { id: 'b_marie', name: 'Marie Biscuit', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 5, baseCalories: 22, baseProtein: 0.4, baseCarbs: 4, baseFats: 0.5 },
  { id: 'b_good_day', name: 'Good Day Biscuit', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 8, baseCalories: 40, baseProtein: 0.5, baseCarbs: 5, baseFats: 2 },
  { id: 'd_soft', name: 'Soft Drinks', baseQuantity: 100, baseUnit: 'ml', baseCalories: 42, baseProtein: 0, baseCarbs: 11, baseFats: 0 },
  { id: 'd_fruit_j', name: 'Fruit Juice', baseQuantity: 100, baseUnit: 'ml', baseCalories: 50, baseProtein: 0.4, baseCarbs: 12, baseFats: 0.1 },
  { id: 'e_white', name: 'Egg White', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 33, baseCalories: 17, baseProtein: 3.6, baseCarbs: 0.2, baseFats: 0.1 },
  { id: 'e_yolk', name: 'Egg Yolk', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 17, baseCalories: 55, baseProtein: 2.7, baseCarbs: 0.6, baseFats: 4.5 },
  { id: 'g_beef_roast', name: 'Beef Roast', baseQuantity: 100, baseUnit: 'grams', baseCalories: 250, baseProtein: 24, baseCarbs: 5, baseFats: 15 },
  { id: 'v_kappa', name: 'Kappa (Tapioca)', baseQuantity: 100, baseUnit: 'grams', baseCalories: 160, baseProtein: 1.4, baseCarbs: 38, baseFats: 0.3 },
  { id: 'c_mor', name: 'Mor Curry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 60, baseProtein: 2, baseCarbs: 5, baseFats: 3 },
  { id: 'c_kadala', name: 'Kadala Curry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 150, baseProtein: 6, baseCarbs: 18, baseFats: 6 },
  { id: 'c_green_peas', name: 'Green Peas Curry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 5, baseCarbs: 15, baseFats: 5 },
  { id: 'c_dal', name: 'Dal Curry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 110, baseProtein: 5, baseCarbs: 14, baseFats: 3 },
  { id: 'c_thoran_beans', name: 'Thoran Beans', baseQuantity: 100, baseUnit: 'grams', baseCalories: 90, baseProtein: 3, baseCarbs: 8, baseFats: 5 },
  { id: 'c_thoran_cabbage', name: 'Thoran Cabbage', baseQuantity: 100, baseUnit: 'grams', baseCalories: 80, baseProtein: 2, baseCarbs: 6, baseFats: 5 },
  { id: 'c_thoran_carrot', name: 'Thoran Carrot', baseQuantity: 100, baseUnit: 'grams', baseCalories: 85, baseProtein: 1.5, baseCarbs: 10, baseFats: 4 },
  { id: 'd_milk_toned', name: 'Milk Toned', baseQuantity: 100, baseUnit: 'ml', baseCalories: 58, baseProtein: 3.2, baseCarbs: 4.8, baseFats: 3.0 },
  { id: 'd_milk_skimmed', name: 'Milk Skimmed', baseQuantity: 100, baseUnit: 'ml', baseCalories: 35, baseProtein: 3.4, baseCarbs: 5, baseFats: 0.1 },
  { id: 'd_curd_low_fat', name: 'Curd Low Fat', baseQuantity: 100, baseUnit: 'grams', baseCalories: 45, baseProtein: 4, baseCarbs: 5, baseFats: 1 },
  { id: 'd_paneer_low_fat', name: 'Paneer Low Fat', baseQuantity: 100, baseUnit: 'grams', baseCalories: 100, baseProtein: 15, baseCarbs: 2, baseFats: 3 },
  { id: 'bev_coca_cola', name: 'Coca Cola', baseQuantity: 100, baseUnit: 'ml', baseCalories: 43, baseProtein: 0, baseCarbs: 10.6, baseFats: 0 },
  { id: 'bev_coca_cola_zero', name: 'Coca Cola Zero', baseQuantity: 100, baseUnit: 'ml', baseCalories: 0, baseProtein: 0, baseCarbs: 0, baseFats: 0 },
  { id: 'bev_pepsi', name: 'Pepsi', baseQuantity: 100, baseUnit: 'ml', baseCalories: 43, baseProtein: 0, baseCarbs: 11, baseFats: 0 },
  { id: 'bev_pepsi_black', name: 'Pepsi Black', baseQuantity: 100, baseUnit: 'ml', baseCalories: 0, baseProtein: 0, baseCarbs: 0, baseFats: 0 },
  { id: 'bev_sprite', name: 'Sprite', baseQuantity: 100, baseUnit: 'ml', baseCalories: 40, baseProtein: 0, baseCarbs: 10, baseFats: 0 },
  { id: 'bev_7up', name: '7UP', baseQuantity: 100, baseUnit: 'ml', baseCalories: 40, baseProtein: 0, baseCarbs: 10, baseFats: 0 },
  { id: 'bev_mountain_dew', name: 'Mountain Dew', baseQuantity: 100, baseUnit: 'ml', baseCalories: 49, baseProtein: 0, baseCarbs: 12, baseFats: 0 },
  { id: 'bev_fanta_orange', name: 'Fanta Orange', baseQuantity: 100, baseUnit: 'ml', baseCalories: 48, baseProtein: 0, baseCarbs: 12.5, baseFats: 0 },
  { id: 'bev_fanta_apple', name: 'Fanta Apple', baseQuantity: 100, baseUnit: 'ml', baseCalories: 48, baseProtein: 0, baseCarbs: 12, baseFats: 0 },
  { id: 'bev_slice_mango', name: 'Slice Mango Drink', baseQuantity: 100, baseUnit: 'ml', baseCalories: 65, baseProtein: 0, baseCarbs: 16, baseFats: 0 },
  { id: 'bev_appy_fizz', name: 'Appy Fizz', baseQuantity: 100, baseUnit: 'ml', baseCalories: 56, baseProtein: 0, baseCarbs: 14, baseFats: 0 },
  { id: 'bev_sting', name: 'Sting Energy Drink', baseQuantity: 100, baseUnit: 'ml', baseCalories: 28, baseProtein: 0, baseCarbs: 7, baseFats: 0 },
  { id: 'bev_red_bull', name: 'Red Bull Energy Drink', baseQuantity: 100, baseUnit: 'ml', baseCalories: 45, baseProtein: 0, baseCarbs: 11, baseFats: 0 },
  { id: 'sn_lays_classic', name: 'Lays Classic Salted', baseQuantity: 100, baseUnit: 'grams', baseCalories: 544, baseProtein: 6.7, baseCarbs: 52, baseFats: 34 },
  { id: 'sn_pringles_orig', name: 'Pringles Original', baseQuantity: 100, baseUnit: 'grams', baseCalories: 522, baseProtein: 4, baseCarbs: 51, baseFats: 33 },
  { id: 'sn_haldiram_moong', name: 'Haldiram Moong Dal', baseQuantity: 100, baseUnit: 'grams', baseCalories: 450, baseProtein: 20, baseCarbs: 50, baseFats: 18 },
  { id: 'b_oreo', name: 'Oreo Biscuit', baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 10, baseCalories: 48, baseProtein: 0.5, baseCarbs: 7, baseFats: 2 },
  { id: 'b_jam_straw', name: 'Jam Strawberry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 250, baseProtein: 0.4, baseCarbs: 65, baseFats: 0 },
  { id: 'd_ice_vanilla', name: 'Ice Cream Vanilla', baseQuantity: 100, baseUnit: 'grams', baseCalories: 207, baseProtein: 3.5, baseCarbs: 24, baseFats: 11 },
  { id: 'd_ice_choc', name: 'Ice Cream Chocolate', baseQuantity: 100, baseUnit: 'grams', baseCalories: 216, baseProtein: 3.8, baseCarbs: 28, baseFats: 10 },
  { id: 'd_ice_straw', name: 'Ice Cream Strawberry', baseQuantity: 100, baseUnit: 'grams', baseCalories: 192, baseProtein: 3.2, baseCarbs: 24, baseFats: 9 },
  { id: 'sn_maxvita_10', name: 'Maxvita Potato Chips (10 Rs)', baseQuantity: 1, baseUnit: 'packet', gramsPerPiece: 25, baseCalories: 135, baseProtein: 1.5, baseCarbs: 13, baseFats: 8.5 },
  { id: 'g_ck_cooked', name: 'Chicken (Cooked)', baseQuantity: 100, baseUnit: 'grams', baseCalories: 215, baseProtein: 26, baseCarbs: 0, baseFats: 11 },
  // Pulses & Legumes
  { id: 'p_green_gram', name: 'Green Gram', baseQuantity: 100, baseUnit: 'grams', baseCalories: 335, baseProtein: 24, baseCarbs: 59, baseFats: 1.2 },
  { id: 'p_black_chana', name: 'Black Chana', baseQuantity: 100, baseUnit: 'grams', baseCalories: 375, baseProtein: 21, baseCarbs: 62, baseFats: 5.5 },
  { id: 'p_white_chana', name: 'White Chana', baseQuantity: 100, baseUnit: 'grams', baseCalories: 370, baseProtein: 20, baseCarbs: 63, baseFats: 5.5 },
  { id: 'p_green_peas_dry', name: 'Green Peas (Dry)', baseQuantity: 100, baseUnit: 'grams', baseCalories: 340, baseProtein: 22, baseCarbs: 62, baseFats: 1.5 },
  { id: 'p_yellow_peas', name: 'Yellow Peas', baseQuantity: 100, baseUnit: 'grams', baseCalories: 325, baseProtein: 19.5, baseCarbs: 65, baseFats: 1.5 },
  { id: 'p_horse_gram', name: 'Horse Gram', baseQuantity: 100, baseUnit: 'grams', baseCalories: 325, baseProtein: 22.5, baseCarbs: 60, baseFats: 0.8 },
  { id: 'p_toor_dal', name: 'Toor Dal', baseQuantity: 100, baseUnit: 'grams', baseCalories: 343, baseProtein: 22.5, baseCarbs: 61.5, baseFats: 1.3 },
  { id: 'p_moong_dal', name: 'Moong Dal', baseQuantity: 100, baseUnit: 'grams', baseCalories: 345, baseProtein: 24.5, baseCarbs: 60, baseFats: 1 },
  { id: 'p_masoor_dal', name: 'Masoor Dal', baseQuantity: 100, baseUnit: 'grams', baseCalories: 345, baseProtein: 24.5, baseCarbs: 60, baseFats: 1 },
  { id: 'p_urad_dal', name: 'Urad Dal', baseQuantity: 100, baseUnit: 'grams', baseCalories: 345, baseProtein: 24.5, baseCarbs: 59.5, baseFats: 1.5 },
  { id: 'p_rajma', name: 'Rajma', baseQuantity: 100, baseUnit: 'grams', baseCalories: 335, baseProtein: 23.5, baseCarbs: 60, baseFats: 0.9 },
  { id: 'p_soybean', name: 'Soybean', baseQuantity: 100, baseUnit: 'grams', baseCalories: 445, baseProtein: 36.5, baseCarbs: 30, baseFats: 20 },
  { id: 'p_soy_chunks', name: 'Soy Chunks', baseQuantity: 100, baseUnit: 'grams', baseCalories: 340, baseProtein: 51, baseCarbs: 31.5, baseFats: 0.8 },
  // Grains & Millets
  { id: 'g_corn', name: 'Corn', baseQuantity: 100, baseUnit: 'grams', baseCalories: 355, baseProtein: 9.5, baseCarbs: 72, baseFats: 4.3 },
  { id: 'g_wheat', name: 'Wheat', baseQuantity: 100, baseUnit: 'grams', baseCalories: 335, baseProtein: 12, baseCarbs: 72.5, baseFats: 2.3 },
  { id: 'g_ragi', name: 'Ragi', baseQuantity: 100, baseUnit: 'grams', baseCalories: 325, baseProtein: 7.5, baseCarbs: 72.5, baseFats: 1.8 },
  { id: 'g_jowar', name: 'Jowar', baseQuantity: 100, baseUnit: 'grams', baseCalories: 335, baseProtein: 10.5, baseCarbs: 72.5, baseFats: 3.3 },
  { id: 'g_bajra', name: 'Bajra', baseQuantity: 100, baseUnit: 'grams', baseCalories: 358, baseProtein: 11, baseCarbs: 67.5, baseFats: 5 },
  { id: 'g_barley', name: 'Barley', baseQuantity: 100, baseUnit: 'grams', baseCalories: 340, baseProtein: 10, baseCarbs: 72.5, baseFats: 1.8 },
  { id: 'g_aval', name: 'Aval', baseQuantity: 100, baseUnit: 'grams', baseCalories: 355, baseProtein: 6.5, baseCarbs: 77.5, baseFats: 0.8 },
  { id: 'g_sabudana', name: 'Sabudana', baseQuantity: 100, baseUnit: 'grams', baseCalories: 355, baseProtein: 0.4, baseCarbs: 87.5, baseFats: 0.2 },
  { id: 'g_quinoa', name: 'Quinoa', baseQuantity: 100, baseUnit: 'grams', baseCalories: 350, baseProtein: 13, baseCarbs: 62.5, baseFats: 5.5 },
  { id: 'g_foxtail_m', name: 'Foxtail Millet', baseQuantity: 100, baseUnit: 'grams', baseCalories: 338, baseProtein: 11.5, baseCarbs: 62.5, baseFats: 4 },
  { id: 'g_little_m', name: 'Little Millet', baseQuantity: 100, baseUnit: 'grams', baseCalories: 338, baseProtein: 9.5, baseCarbs: 67.5, baseFats: 3.5 },
  { id: 'g_finger_m', name: 'Finger Millet', baseQuantity: 100, baseUnit: 'grams', baseCalories: 325, baseProtein: 7.5, baseCarbs: 72.5, baseFats: 1.8 },
  // Seeds & Nuts
  { id: 's_chia', name: 'Chia Seeds', baseQuantity: 100, baseUnit: 'grams', baseCalories: 486, baseProtein: 18.5, baseCarbs: 38.5, baseFats: 31.5 },
  { id: 's_flax', name: 'Flax Seeds', baseQuantity: 100, baseUnit: 'grams', baseCalories: 534, baseProtein: 18, baseCarbs: 29, baseFats: 42 },
  { id: 's_sesame', name: 'Sesame Seeds', baseQuantity: 100, baseUnit: 'grams', baseCalories: 569, baseProtein: 17, baseCarbs: 24.5, baseFats: 50 },
  { id: 's_pumpkin', name: 'Pumpkin Seeds', baseQuantity: 100, baseUnit: 'grams', baseCalories: 550, baseProtein: 27, baseCarbs: 15, baseFats: 45 },
  { id: 's_sunflower', name: 'Sunflower Seeds', baseQuantity: 100, baseUnit: 'grams', baseCalories: 583, baseProtein: 20, baseCarbs: 22, baseFats: 53.5 },
  { id: 'n_pistachios', name: 'Pistachios', baseQuantity: 100, baseUnit: 'grams', baseCalories: 567, baseProtein: 20.5, baseCarbs: 28, baseFats: 45 },

  // ───── Indian breads (piece-based) ─────
  { id: 'b_naan',           name: 'Naan',                baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 80,  baseCalories: 220, baseProtein: 6,    baseCarbs: 35, baseFats: 6 },
  { id: 'b_butter_naan',    name: 'Butter Naan',         baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 90,  baseCalories: 290, baseProtein: 7,    baseCarbs: 38, baseFats: 12 },
  { id: 'b_roti',           name: 'Roti',                baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 40,  baseCalories: 110, baseProtein: 3.5,  baseCarbs: 22, baseFats: 1.5 },
  { id: 'b_aloo_paratha',   name: 'Aloo Paratha',        baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 150, baseCalories: 320, baseProtein: 7,    baseCarbs: 45, baseFats: 12 },
  { id: 'b_paratha',        name: 'Plain Paratha',       baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 80,  baseCalories: 260, baseProtein: 5,    baseCarbs: 36, baseFats: 11 },

  // ───── Indian breakfast extras ─────
  { id: 'b_poha',           name: 'Poha',                baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 3,    baseCarbs: 25, baseFats: 2 },
  { id: 'b_khichdi',        name: 'Khichdi',             baseQuantity: 100, baseUnit: 'grams', baseCalories: 140, baseProtein: 5,    baseCarbs: 22, baseFats: 3 },
  { id: 'b_vada',           name: 'Medu Vada',           baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 50,  baseCalories: 165, baseProtein: 5,   baseCarbs: 14, baseFats: 10 },
  { id: 'b_pongal',         name: 'Pongal',              baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 4,    baseCarbs: 22, baseFats: 3 },

  // ───── Indian snacks (chaat / fried) ─────
  { id: 'sn_samosa',        name: 'Samosa',              baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 50,  baseCalories: 160, baseProtein: 3,   baseCarbs: 18, baseFats: 9 },
  { id: 'sn_vada_pav',      name: 'Vada Pav',            baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 150, baseCalories: 290, baseProtein: 7,   baseCarbs: 40, baseFats: 12 },
  { id: 'sn_pakora',        name: 'Onion Pakora',        baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 25,  baseCalories: 70,  baseProtein: 1.5, baseCarbs: 7,  baseFats: 4 },
  { id: 'sn_bhel',          name: 'Bhel Puri',           baseQuantity: 100, baseUnit: 'grams', baseCalories: 250, baseProtein: 6,    baseCarbs: 40, baseFats: 8 },
  { id: 'sn_pani_puri',     name: 'Pani Puri',           baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 15,  baseCalories: 30,  baseProtein: 0.5, baseCarbs: 5,  baseFats: 1 },
  { id: 'sn_dhokla',        name: 'Dhokla',              baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 30,  baseCalories: 50,  baseProtein: 2,   baseCarbs: 8,  baseFats: 1.5 },
  { id: 'sn_kachori',       name: 'Kachori',             baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 80,  baseCalories: 270, baseProtein: 5,   baseCarbs: 28, baseFats: 16 },
  { id: 'sn_aloo_tikki',    name: 'Aloo Tikki',          baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 70,  baseCalories: 130, baseProtein: 2,   baseCarbs: 16, baseFats: 7 },

  // ───── Indian sweets ─────
  { id: 'sw_gulab_jamun',   name: 'Gulab Jamun',         baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 30,  baseCalories: 130, baseProtein: 2,   baseCarbs: 18, baseFats: 6 },
  { id: 'sw_jalebi',        name: 'Jalebi',              baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 30,  baseCalories: 110, baseProtein: 0.8, baseCarbs: 23, baseFats: 2 },
  { id: 'sw_kheer',         name: 'Kheer',               baseQuantity: 100, baseUnit: 'grams', baseCalories: 140, baseProtein: 4,    baseCarbs: 22, baseFats: 4 },
  { id: 'sw_halwa',         name: 'Carrot Halwa',        baseQuantity: 100, baseUnit: 'grams', baseCalories: 220, baseProtein: 4,    baseCarbs: 28, baseFats: 11 },
  { id: 'sw_ladoo',         name: 'Besan Ladoo',         baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 40,  baseCalories: 200, baseProtein: 4,   baseCarbs: 24, baseFats: 10 },

  // ───── Cooked lentils / legumes ─────
  // (raw versions like p_toor_dal / p_white_chana / p_rajma already exist —
  // these are cooked, much lower kcal density due to absorbed water)
  { id: 'l_dal',            name: 'Dal (cooked)',        baseQuantity: 100, baseUnit: 'grams', baseCalories: 110, baseProtein: 7,   baseCarbs: 16, baseFats: 1 },
  { id: 'l_chana',          name: 'Chickpeas (cooked)',  baseQuantity: 100, baseUnit: 'grams', baseCalories: 165, baseProtein: 9,   baseCarbs: 27, baseFats: 3 },
  { id: 'l_rajma_cooked',   name: 'Rajma (cooked)',      baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 9,   baseCarbs: 22, baseFats: 0.5 },
  { id: 'l_sprouts',        name: 'Sprouts',             baseQuantity: 100, baseUnit: 'grams', baseCalories: 30,  baseProtein: 3,   baseCarbs: 6,  baseFats: 0.2 },

  // ───── Western / fast food ─────
  { id: 'ff_veg_burger',    name: 'Veg Burger',          baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 200, baseCalories: 480, baseProtein: 12,  baseCarbs: 60, baseFats: 22 },
  { id: 'ff_pizza_slice',   name: 'Pizza Slice',         baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 120, baseCalories: 280, baseProtein: 12,  baseCarbs: 35, baseFats: 10 },
  { id: 'ff_pasta',         name: 'Pasta (cooked)',      baseQuantity: 100, baseUnit: 'grams', baseCalories: 160, baseProtein: 6,    baseCarbs: 31, baseFats: 1 },
  { id: 'ff_sandwich',      name: 'Veg Sandwich',        baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 150, baseCalories: 280, baseProtein: 8,   baseCarbs: 38, baseFats: 11 },
  { id: 'ff_fries',         name: 'French Fries',        baseQuantity: 100, baseUnit: 'grams', baseCalories: 312, baseProtein: 3.4,  baseCarbs: 41, baseFats: 15 },

  // ───── Fresh proteins ─────
  { id: 'm_tofu',           name: 'Tofu',                baseQuantity: 100, baseUnit: 'grams', baseCalories: 76,  baseProtein: 8,    baseCarbs: 2,  baseFats: 4.8 },
  { id: 'm_salmon',         name: 'Salmon',              baseQuantity: 100, baseUnit: 'grams', baseCalories: 208, baseProtein: 20,   baseCarbs: 0,  baseFats: 13 },
  { id: 'm_tuna',           name: 'Tuna',                baseQuantity: 100, baseUnit: 'grams', baseCalories: 132, baseProtein: 28,   baseCarbs: 0,  baseFats: 1 },
  { id: 'm_prawns',         name: 'Prawns',              baseQuantity: 100, baseUnit: 'grams', baseCalories: 99,  baseProtein: 24,   baseCarbs: 0.2, baseFats: 0.3 },

  // ───── Salad / soup ─────
  { id: 'so_salad',         name: 'Garden Salad',        baseQuantity: 100, baseUnit: 'grams', baseCalories: 25,  baseProtein: 1.5,  baseCarbs: 5,  baseFats: 0.2 },
  { id: 'so_tomato',        name: 'Tomato Soup',         baseQuantity: 100, baseUnit: 'ml',    baseCalories: 35,  baseProtein: 1,    baseCarbs: 6,  baseFats: 0.5 },
  { id: 'so_corn',          name: 'Sweet Corn Soup',     baseQuantity: 100, baseUnit: 'ml',    baseCalories: 60,  baseProtein: 2,    baseCarbs: 11, baseFats: 0.7 },

  // ───── Dairy extras ─────
  { id: 'd_greek_yogurt',   name: 'Greek Yogurt',        baseQuantity: 100, baseUnit: 'grams', baseCalories: 100, baseProtein: 10,   baseCarbs: 5,  baseFats: 5 },
  { id: 'd_lassi_sweet',    name: 'Sweet Lassi',         baseQuantity: 100, baseUnit: 'ml',    baseCalories: 90,  baseProtein: 3,    baseCarbs: 13, baseFats: 3 },
  { id: 'd_lassi_salt',     name: 'Salt Lassi',          baseQuantity: 100, baseUnit: 'ml',    baseCalories: 50,  baseProtein: 3,    baseCarbs: 5,  baseFats: 2.5 },

  // ───── Cheese variants ─────
  { id: 'd_cheddar',        name: 'Cheddar Cheese',      baseQuantity: 100, baseUnit: 'grams', baseCalories: 402, baseProtein: 25,   baseCarbs: 1.3, baseFats: 33 },
  { id: 'd_mozzarella',     name: 'Mozzarella Cheese',   baseQuantity: 100, baseUnit: 'grams', baseCalories: 280, baseProtein: 28,   baseCarbs: 3,  baseFats: 17 },
  { id: 'd_parmesan',       name: 'Parmesan Cheese',     baseQuantity: 100, baseUnit: 'grams', baseCalories: 431, baseProtein: 38,   baseCarbs: 4,  baseFats: 29 },

  // ───── Nuts not already in DB ─────
  { id: 'n_hazelnuts',      name: 'Hazelnuts',           baseQuantity: 100, baseUnit: 'grams', baseCalories: 628, baseProtein: 15,   baseCarbs: 17, baseFats: 61 },

  // ───── Spreads / fats ─────
  { id: 's_ghee',           name: 'Ghee',                baseQuantity: 1, baseUnit: 'tsp',   gramsPerPiece: 5,   baseCalories: 45,  baseProtein: 0,   baseCarbs: 0, baseFats: 5 },
  { id: 'pb_almond_butter', name: 'Almond Butter',       baseQuantity: 100, baseUnit: 'grams', baseCalories: 614, baseProtein: 21,   baseCarbs: 19, baseFats: 56 },
  { id: 'sp_hummus',        name: 'Hummus',              baseQuantity: 100, baseUnit: 'grams', baseCalories: 166, baseProtein: 7.9,  baseCarbs: 14, baseFats: 9.6 },

  // ───── Other ─────
  { id: 'f_avocado',        name: 'Avocado',             baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 200, baseCalories: 320, baseProtein: 4,   baseCarbs: 17, baseFats: 29 },
  { id: 'f_coconut_fresh',  name: 'Coconut (fresh)',     baseQuantity: 100, baseUnit: 'grams', baseCalories: 354, baseProtein: 3.3,  baseCarbs: 15, baseFats: 33 },
];
