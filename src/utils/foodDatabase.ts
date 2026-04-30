import { CustomFoodTemplate } from '../types';

/**
 * Built-in Nutrino food templates.
 *
 * Conventions
 * -----------
 * - `baseUnit: 'grams'`  → macros are per `baseQuantity` grams (typically 100g).
 * - `baseUnit: 'ml'`     → macros are per `baseQuantity` ml (typically 100ml).
 * - `baseUnit: 'piece'`, `'scoop'`, `'slice'`, `'tsp'`
 *                        → macros are per 1 unit; `gramsPerPiece` lets the
 *                          add-food screen toggle between the unit and grams.
 *
 * Macros are typical label / IFCT / USDA values. Treat as ±10% estimates.
 * Stored in canonical "as eaten" form: protein powders per scoop, prepared
 * dishes per cooked weight, fruits per whole piece (with grams toggle), etc.
 */
export const LOCAL_FOOD_DB: CustomFoodTemplate[] = [
  // ────────────────────────── Protein Powders & Supplements ──────────────────────────
  // All per 1 scoop. gramsPerPiece = scoop weight so users can also log in grams.
  { id: 'p_mb_whey_gold',          name: 'MuscleBlaze Whey Gold',                 baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 120, baseProtein: 25,  baseCarbs: 1,    baseFats: 2 },
  { id: 'p_mb_biozyme',            name: 'MuscleBlaze Biozyme Whey Protein',      baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 33, baseCalories: 134, baseProtein: 25,  baseCarbs: 4,    baseFats: 2 },
  { id: 'p_mb_whey_energy',        name: 'MuscleBlaze Whey Energy',               baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 120, baseProtein: 22,  baseCarbs: 3,    baseFats: 2 },
  { id: 'p_mb_raw_whey_concen',    name: 'MuscleBlaze Raw Whey Concentrate',      baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 120, baseProtein: 24,  baseCarbs: 2,    baseFats: 2 },
  { id: 'p_mb_whey_isolate',       name: 'MuscleBlaze Whey Isolate',              baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 117, baseProtein: 27,  baseCarbs: 0.5,  baseFats: 0.5 },
  { id: 'p_dymatize_elite',        name: 'Dymatize Elite Whey Protein',           baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 36, baseCalories: 140, baseProtein: 25,  baseCarbs: 5,    baseFats: 2 },
  { id: 'p_dymatize_iso100',       name: 'Dymatize ISO100 Hydrolyzed Whey',       baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 32, baseCalories: 120, baseProtein: 25,  baseCarbs: 1,    baseFats: 0 },
  { id: 'p_on_gold_standard',      name: 'Optimum Nutrition Gold Standard Whey',  baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 120, baseProtein: 24,  baseCarbs: 3,    baseFats: 1 },
  { id: 'p_on_performance',        name: 'Optimum Nutrition Performance Whey',    baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 31, baseCalories: 120, baseProtein: 24,  baseCarbs: 4,    baseFats: 1 },
  { id: 'p_un_prostar',            name: 'Ultimate Nutrition Prostar Whey',       baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 120, baseProtein: 25,  baseCarbs: 2,    baseFats: 1.5 },
  { id: 'p_muscletech_nitrotech',  name: 'MuscleTech NitroTech Whey Gold',        baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 32, baseCalories: 130, baseProtein: 24,  baseCarbs: 3,    baseFats: 2 },
  { id: 'p_isopure_low_carb',      name: 'Isopure Low Carb Whey',                 baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 31, baseCalories: 100, baseProtein: 25,  baseCarbs: 0,    baseFats: 0.5 },
  { id: 'p_myprotein_impact',      name: 'MyProtein Impact Whey',                 baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 25, baseCalories: 103, baseProtein: 21,  baseCarbs: 1,    baseFats: 1.9 },
  { id: 'p_myprotein_isolate',     name: 'MyProtein Whey Isolate',                baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 25, baseCalories: 93,  baseProtein: 23,  baseCarbs: 0.6,  baseFats: 0.1 },
  { id: 'p_avvatar_whey',          name: 'Avvatar Whey Protein',                  baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 117, baseProtein: 25,  baseCarbs: 2,    baseFats: 1 },
  { id: 'p_avvatar_isorich',       name: 'Avvatar Isorich Whey',                  baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 117, baseProtein: 27,  baseCarbs: 0.5,  baseFats: 0.4 },
  { id: 'p_nakpro_whey',           name: 'Nakpro Whey Protein',                   baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 120, baseProtein: 24,  baseCarbs: 2,    baseFats: 2 },
  { id: 'p_nakpro_isolate',        name: 'Nakpro Whey Isolate',                   baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 117, baseProtein: 27,  baseCarbs: 1,    baseFats: 0.5 },
  { id: 'p_asitis_whey',           name: 'AS-IT-IS Whey Protein',                 baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 116, baseProtein: 24,  baseCarbs: 1.5,  baseFats: 1 },
  { id: 'p_gnc_pro_performance',   name: 'GNC Pro Performance Whey',              baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 120, baseProtein: 24,  baseCarbs: 3,    baseFats: 1 },
  { id: 'p_whole_truth_whey',      name: 'The Whole Truth Whey Protein',          baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 33, baseCalories: 130, baseProtein: 27,  baseCarbs: 1.4,  baseFats: 1 },
  { id: 'p_oziva_plant',           name: 'Oziva Plant Protein',                   baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 33, baseCalories: 120, baseProtein: 21,  baseCarbs: 6,    baseFats: 1 },
  { id: 'p_oziva_protein_herbs',   name: 'Oziva Protein and Herbs',               baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 110, baseProtein: 18,  baseCarbs: 7,    baseFats: 1 },
  { id: 'p_nutrabay_pure',         name: 'Nutrabay Pure Whey',                    baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 117, baseProtein: 24,  baseCarbs: 2,    baseFats: 1 },
  { id: 'p_getmymettle_whey',      name: 'GetMyMettle Whey Protein',              baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 120, baseProtein: 24,  baseCarbs: 2,    baseFats: 2 },
  { id: 'p_procrux_whey',          name: 'Procrux Whey Protein',                  baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 116, baseProtein: 24,  baseCarbs: 2,    baseFats: 1 },
  { id: 'p_trunativ_whey',         name: 'Trunativ Whey Protein',                 baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 32, baseCalories: 124, baseProtein: 24,  baseCarbs: 2.5,  baseFats: 1.7 },
  { id: 'p_atom_whey',             name: 'Atom Whey Protein',                     baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 33, baseCalories: 132, baseProtein: 25,  baseCarbs: 4,    baseFats: 1.5 },
  { id: 'p_tata_1mg',              name: 'Tata 1mg Protein Powder',               baseQuantity: 1, baseUnit: 'scoop', gramsPerPiece: 30, baseCalories: 110, baseProtein: 18,  baseCarbs: 5,    baseFats: 1 },

  // ────────────────────────── Oats & Cereals ──────────────────────────
  // Per 100g (raw/dry). Use 40g for a standard serving.
  { id: 'o_yogabar_protein_oats',  name: 'Yogabar Protein Oats',                  baseQuantity: 100, baseUnit: 'grams', baseCalories: 380, baseProtein: 20,  baseCarbs: 55, baseFats: 7.5 },
  { id: 'o_saffola_oats',          name: 'Saffola Oats',                          baseQuantity: 100, baseUnit: 'grams', baseCalories: 389, baseProtein: 13,  baseCarbs: 66, baseFats: 7.5 },
  { id: 'o_quaker_oats',           name: 'Quaker Oats',                           baseQuantity: 100, baseUnit: 'grams', baseCalories: 389, baseProtein: 13,  baseCarbs: 66, baseFats: 7 },
  { id: 'o_bagrrys_oats',          name: 'Bagrrys Oats',                          baseQuantity: 100, baseUnit: 'grams', baseCalories: 388, baseProtein: 13,  baseCarbs: 65, baseFats: 7.5 },
  { id: 'o_true_elements_oats',    name: 'True Elements Oats',                    baseQuantity: 100, baseUnit: 'grams', baseCalories: 379, baseProtein: 13,  baseCarbs: 67, baseFats: 7 },
  { id: 'o_kelloggs_oats',         name: 'Kelloggs Oats',                         baseQuantity: 100, baseUnit: 'grams', baseCalories: 376, baseProtein: 11,  baseCarbs: 67, baseFats: 6 },
  { id: 'o_plain_oats',            name: 'Plain Oats',                            baseQuantity: 100, baseUnit: 'grams', baseCalories: 380, baseProtein: 13,  baseCarbs: 67, baseFats: 7 },
  { id: 'o_masala_oats',           name: 'Masala Oats',                           baseQuantity: 100, baseUnit: 'grams', baseCalories: 370, baseProtein: 13,  baseCarbs: 65, baseFats: 7 },

  // ────────────────────────── Rice ──────────────────────────
  // Cooked is "as eaten"; raw is what you weigh before cooking. Per 100g.
  { id: 'r_white_raw',             name: 'White Rice (Raw)',                      baseQuantity: 100, baseUnit: 'grams', baseCalories: 358, baseProtein: 7.9, baseCarbs: 78.2, baseFats: 0.5 },
  { id: 'r_white_cooked',          name: 'White Rice (Cooked)',                   baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 2.7, baseCarbs: 28,   baseFats: 0.3 },
  { id: 'r_matta_raw',             name: 'Matta Rice (Raw)',                      baseQuantity: 100, baseUnit: 'grams', baseCalories: 360, baseProtein: 8.5, baseCarbs: 77,   baseFats: 1.8 },
  { id: 'r_matta_cooked',          name: 'Matta Rice (Cooked)',                   baseQuantity: 100, baseUnit: 'grams', baseCalories: 140, baseProtein: 3,   baseCarbs: 30,   baseFats: 0.5 },
  { id: 'r_jeerakasala_cooked',    name: 'Jeerakasala Rice (Cooked)',             baseQuantity: 100, baseUnit: 'grams', baseCalories: 132, baseProtein: 2.8, baseCarbs: 28.5, baseFats: 0.4 },
  { id: 'r_brown_cooked',          name: 'Brown Rice (Cooked)',                   baseQuantity: 100, baseUnit: 'grams', baseCalories: 123, baseProtein: 2.7, baseCarbs: 25.6, baseFats: 1 },
  { id: 'r_red_cooked',            name: 'Red Rice (Cooked)',                     baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 2.6, baseCarbs: 27,   baseFats: 0.5 },

  // ────────────────────────── Pulses & Lentils (Raw) ──────────────────────────
  { id: 'l_chickpea_black_raw',    name: 'Black Chickpeas / Kadala (Raw)',        baseQuantity: 100, baseUnit: 'grams', baseCalories: 364, baseProtein: 19,   baseCarbs: 61,   baseFats: 6 },
  { id: 'l_toor_dal_raw',          name: 'Toor Dal / Pigeon Pea (Raw)',           baseQuantity: 100, baseUnit: 'grams', baseCalories: 343, baseProtein: 22,   baseCarbs: 63,   baseFats: 1.5 },
  { id: 'l_moong_dal_raw',         name: 'Moong Dal / Yellow (Raw)',              baseQuantity: 100, baseUnit: 'grams', baseCalories: 348, baseProtein: 24.5, baseCarbs: 60,   baseFats: 1.2 },
  { id: 'l_masoor_dal_raw',        name: 'Masoor Dal / Red Lentil (Raw)',         baseQuantity: 100, baseUnit: 'grams', baseCalories: 352, baseProtein: 24.6, baseCarbs: 60,   baseFats: 1 },
  { id: 'l_urad_dal_raw',          name: 'Urad Dal / Black Gram (Raw)',           baseQuantity: 100, baseUnit: 'grams', baseCalories: 341, baseProtein: 25.2, baseCarbs: 58.9, baseFats: 1.6 },
  { id: 'l_rajma_raw',             name: 'Rajma / Kidney Beans (Raw)',            baseQuantity: 100, baseUnit: 'grams', baseCalories: 333, baseProtein: 23.6, baseCarbs: 60,   baseFats: 0.8 },
  { id: 'l_soya_chunks_raw',       name: 'Soya Chunks (Raw)',                     baseQuantity: 100, baseUnit: 'grams', baseCalories: 345, baseProtein: 52,   baseCarbs: 33,   baseFats: 0.5 },

  // ────────────────────────── Indian Breakfast (Piece-based) ──────────────────────────
  { id: 'b_chapathi',              name: 'Chapathi',                              baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 40,  baseCalories: 119, baseProtein: 3.8, baseCarbs: 23,   baseFats: 1.4 },
  { id: 'b_porotta',               name: 'Kerala Porotta',                        baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 80,  baseCalories: 248, baseProtein: 5.2, baseCarbs: 42,   baseFats: 6.8 },
  { id: 'b_appam',                 name: 'Appam',                                 baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 60,  baseCalories: 120, baseProtein: 2.5, baseCarbs: 23,   baseFats: 1.5 },
  { id: 'b_idiyappam',             name: 'Idiyappam',                             baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 50,  baseCalories: 70,  baseProtein: 1.5, baseCarbs: 15,   baseFats: 0.4 },
  { id: 'b_dosa',                  name: 'Dosa',                                  baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 80,  baseCalories: 134, baseProtein: 3.1, baseCarbs: 25.6, baseFats: 2 },
  { id: 'b_masala_dosa',           name: 'Masala Dosa',                           baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 200, baseCalories: 290, baseProtein: 7,   baseCarbs: 50,   baseFats: 7 },
  { id: 'b_idli',                  name: 'Idli',                                  baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 50,  baseCalories: 70,  baseProtein: 2.3, baseCarbs: 14.5, baseFats: 0.2 },
  { id: 'b_puttu',                 name: 'Puttu',                                 baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 100, baseCalories: 180, baseProtein: 3.5, baseCarbs: 38,   baseFats: 1 },
  { id: 'b_upma',                  name: 'Upma',                                  baseQuantity: 100, baseUnit: 'grams', baseCalories: 132, baseProtein: 3,   baseCarbs: 22,   baseFats: 3.5 },

  // ────────────────────────── Curries & Gravies (per 100g cooked) ──────────────────────────
  { id: 'c_chicken_curry',         name: 'Chicken Curry',                         baseQuantity: 100, baseUnit: 'grams', baseCalories: 180, baseProtein: 12,  baseCarbs: 6,    baseFats: 12 },
  { id: 'c_beef_curry',            name: 'Beef Curry',                            baseQuantity: 100, baseUnit: 'grams', baseCalories: 220, baseProtein: 18,  baseCarbs: 4,    baseFats: 14 },
  { id: 'c_fish_curry',            name: 'Fish Curry',                            baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 14,  baseCarbs: 5,    baseFats: 6 },
  { id: 'c_egg_curry',             name: 'Egg Curry',                             baseQuantity: 100, baseUnit: 'grams', baseCalories: 150, baseProtein: 8,   baseCarbs: 5,    baseFats: 11 },
  { id: 'c_veg_curry',             name: 'Vegetable Curry',                       baseQuantity: 100, baseUnit: 'grams', baseCalories: 110, baseProtein: 3,   baseCarbs: 12,   baseFats: 6 },
  { id: 'c_sambar',                name: 'Sambar',                                baseQuantity: 100, baseUnit: 'grams', baseCalories: 80,  baseProtein: 4,   baseCarbs: 11,   baseFats: 2 },
  { id: 'c_rasam',                 name: 'Rasam',                                 baseQuantity: 100, baseUnit: 'grams', baseCalories: 35,  baseProtein: 1.5, baseCarbs: 6,    baseFats: 0.5 },
  { id: 'c_avial',                 name: 'Avial',                                 baseQuantity: 100, baseUnit: 'grams', baseCalories: 120, baseProtein: 3,   baseCarbs: 9,    baseFats: 8 },
  { id: 'c_thoran',                name: 'Thoran',                                baseQuantity: 100, baseUnit: 'grams', baseCalories: 100, baseProtein: 3,   baseCarbs: 8,    baseFats: 6 },
  { id: 'c_olan',                  name: 'Olan',                                  baseQuantity: 100, baseUnit: 'grams', baseCalories: 90,  baseProtein: 1.5, baseCarbs: 6,    baseFats: 7 },
  { id: 'c_kootu_curry',           name: 'Kootu Curry',                           baseQuantity: 100, baseUnit: 'grams', baseCalories: 110, baseProtein: 4,   baseCarbs: 12,   baseFats: 5 },
  { id: 'c_theeyal',               name: 'Theeyal',                               baseQuantity: 100, baseUnit: 'grams', baseCalories: 130, baseProtein: 3,   baseCarbs: 10,   baseFats: 9 },

  // ────────────────────────── Grilled & Fried (per 100g cooked) ──────────────────────────
  { id: 'g_alfaham',               name: 'Alfaham Chicken',                       baseQuantity: 100, baseUnit: 'grams', baseCalories: 200, baseProtein: 24,  baseCarbs: 2,    baseFats: 11 },
  { id: 'g_shawaya',               name: 'Shawaya Chicken',                       baseQuantity: 100, baseUnit: 'grams', baseCalories: 220, baseProtein: 23,  baseCarbs: 3,    baseFats: 13 },
  { id: 'g_grilled_chicken',       name: 'Grilled Chicken',                       baseQuantity: 100, baseUnit: 'grams', baseCalories: 165, baseProtein: 31,  baseCarbs: 0,    baseFats: 3.6 },
  { id: 'g_tandoori_chicken',      name: 'Tandoori Chicken',                      baseQuantity: 100, baseUnit: 'grams', baseCalories: 170, baseProtein: 26,  baseCarbs: 1.5,  baseFats: 7 },
  { id: 'g_chicken_fry',           name: 'Chicken Fry',                           baseQuantity: 100, baseUnit: 'grams', baseCalories: 260, baseProtein: 22,  baseCarbs: 6,    baseFats: 17 },
  { id: 'g_chicken_roast',         name: 'Chicken Roast',                         baseQuantity: 100, baseUnit: 'grams', baseCalories: 240, baseProtein: 22,  baseCarbs: 5,    baseFats: 14 },
  { id: 'g_beef_fry',              name: 'Beef Fry',                              baseQuantity: 100, baseUnit: 'grams', baseCalories: 280, baseProtein: 25,  baseCarbs: 4,    baseFats: 18 },
  { id: 'g_fish_fry',              name: 'Fish Fry',                              baseQuantity: 100, baseUnit: 'grams', baseCalories: 230, baseProtein: 22,  baseCarbs: 8,    baseFats: 12 },
  { id: 'g_fish_pollichathu',      name: 'Fish Pollichathu',                      baseQuantity: 100, baseUnit: 'grams', baseCalories: 200, baseProtein: 21,  baseCarbs: 5,    baseFats: 10 },

  // ────────────────────────── Combo Dishes (per 100g) ──────────────────────────
  { id: 'd_parotta_beef',          name: 'Parotta and Beef',                      baseQuantity: 100, baseUnit: 'grams', baseCalories: 290, baseProtein: 11,  baseCarbs: 30,   baseFats: 14 },
  { id: 'd_kappa_fish',            name: 'Kappa and Fish Curry',                  baseQuantity: 100, baseUnit: 'grams', baseCalories: 170, baseProtein: 7,   baseCarbs: 22,   baseFats: 6 },
  { id: 'd_kappa_beef',            name: 'Kappa and Beef',                        baseQuantity: 100, baseUnit: 'grams', baseCalories: 220, baseProtein: 11,  baseCarbs: 22,   baseFats: 10 },
  { id: 'd_chicken_biriyani',      name: 'Chicken Biriyani',                      baseQuantity: 100, baseUnit: 'grams', baseCalories: 200, baseProtein: 9,   baseCarbs: 26,   baseFats: 7 },
  { id: 'd_beef_biriyani',         name: 'Beef Biriyani',                         baseQuantity: 100, baseUnit: 'grams', baseCalories: 230, baseProtein: 10,  baseCarbs: 26,   baseFats: 9 },
  { id: 'd_veg_biriyani',          name: 'Veg Biriyani',                          baseQuantity: 100, baseUnit: 'grams', baseCalories: 170, baseProtein: 4,   baseCarbs: 28,   baseFats: 5 },

  // ────────────────────────── Fruits ──────────────────────────
  { id: 'fr_banana_nendran',       name: 'Banana (Nendran)',                      baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 200, baseCalories: 196, baseProtein: 2.2, baseCarbs: 51, baseFats: 0.6 },
  { id: 'fr_banana_robusta',       name: 'Banana (Robusta)',                      baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 120, baseCalories: 107, baseProtein: 1.3, baseCarbs: 27, baseFats: 0.4 },
  { id: 'fr_apple',                name: 'Apple',                                 baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 180, baseCalories: 95,  baseProtein: 0.5, baseCarbs: 25, baseFats: 0.3 },
  { id: 'fr_orange',               name: 'Orange',                                baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 130, baseCalories: 62,  baseProtein: 1.2, baseCarbs: 15, baseFats: 0.2 },
  { id: 'fr_mosambi',              name: 'Mosambi',                               baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 150, baseCalories: 64,  baseProtein: 1.2, baseCarbs: 16, baseFats: 0.2 },
  { id: 'fr_mango',                name: 'Mango',                                 baseQuantity: 100, baseUnit: 'grams', baseCalories: 60, baseProtein: 0.8, baseCarbs: 15, baseFats: 0.4 },
  { id: 'fr_papaya',               name: 'Papaya',                                baseQuantity: 100, baseUnit: 'grams', baseCalories: 43, baseProtein: 0.5, baseCarbs: 11, baseFats: 0.3 },
  { id: 'fr_pineapple',            name: 'Pineapple',                             baseQuantity: 100, baseUnit: 'grams', baseCalories: 50, baseProtein: 0.5, baseCarbs: 13, baseFats: 0.1 },
  { id: 'fr_watermelon',           name: 'Watermelon',                            baseQuantity: 100, baseUnit: 'grams', baseCalories: 30, baseProtein: 0.6, baseCarbs: 7.5, baseFats: 0.2 },
  { id: 'fr_muskmelon',            name: 'Muskmelon',                             baseQuantity: 100, baseUnit: 'grams', baseCalories: 34, baseProtein: 0.8, baseCarbs: 8, baseFats: 0.2 },
  { id: 'fr_guava',                name: 'Guava',                                 baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 165, baseCalories: 112, baseProtein: 4.2, baseCarbs: 24, baseFats: 1.6 },
  { id: 'fr_pomegranate',          name: 'Pomegranate',                           baseQuantity: 100, baseUnit: 'grams', baseCalories: 83, baseProtein: 1.7, baseCarbs: 19, baseFats: 1.2 },
  { id: 'fr_grapes_black',         name: 'Black Grapes',                          baseQuantity: 100, baseUnit: 'grams', baseCalories: 67, baseProtein: 0.6, baseCarbs: 17, baseFats: 0.4 },
  { id: 'fr_grapes_green',         name: 'Green Grapes',                          baseQuantity: 100, baseUnit: 'grams', baseCalories: 69, baseProtein: 0.7, baseCarbs: 18, baseFats: 0.2 },
  { id: 'fr_strawberry',           name: 'Strawberry',                            baseQuantity: 100, baseUnit: 'grams', baseCalories: 32, baseProtein: 0.7, baseCarbs: 7.7, baseFats: 0.3 },
  { id: 'fr_blueberry',            name: 'Blueberry',                             baseQuantity: 100, baseUnit: 'grams', baseCalories: 57, baseProtein: 0.7, baseCarbs: 14, baseFats: 0.3 },
  { id: 'fr_kiwi',                 name: 'Kiwi',                                  baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 75, baseCalories: 46, baseProtein: 0.8, baseCarbs: 11, baseFats: 0.4 },
  { id: 'fr_dragon',               name: 'Dragon Fruit',                          baseQuantity: 100, baseUnit: 'grams', baseCalories: 60, baseProtein: 1.2, baseCarbs: 13, baseFats: 0 },
  { id: 'fr_sapota',               name: 'Sapota',                                baseQuantity: 100, baseUnit: 'grams', baseCalories: 83, baseProtein: 0.4, baseCarbs: 19, baseFats: 1.1 },
  { id: 'fr_custard_apple',        name: 'Custard Apple',                         baseQuantity: 100, baseUnit: 'grams', baseCalories: 94, baseProtein: 2.1, baseCarbs: 24, baseFats: 0.3 },
  { id: 'fr_jackfruit',            name: 'Jackfruit',                             baseQuantity: 100, baseUnit: 'grams', baseCalories: 95, baseProtein: 1.7, baseCarbs: 23, baseFats: 0.6 },

  // ────────────────────────── Vegetables (per 100g raw) ──────────────────────────
  { id: 'v_potato',                name: 'Potato',                                baseQuantity: 100, baseUnit: 'grams', baseCalories: 77, baseProtein: 2,   baseCarbs: 17,  baseFats: 0.1 },
  { id: 'v_onion',                 name: 'Onion',                                 baseQuantity: 100, baseUnit: 'grams', baseCalories: 40, baseProtein: 1.1, baseCarbs: 9,   baseFats: 0.1 },
  { id: 'v_tomato',                name: 'Tomato',                                baseQuantity: 100, baseUnit: 'grams', baseCalories: 18, baseProtein: 0.9, baseCarbs: 3.9, baseFats: 0.2 },
  { id: 'v_carrot',                name: 'Carrot',                                baseQuantity: 100, baseUnit: 'grams', baseCalories: 41, baseProtein: 0.9, baseCarbs: 10,  baseFats: 0.2 },
  { id: 'v_beans',                 name: 'Beans',                                 baseQuantity: 100, baseUnit: 'grams', baseCalories: 31, baseProtein: 1.8, baseCarbs: 7,   baseFats: 0.2 },
  { id: 'v_cabbage',               name: 'Cabbage',                               baseQuantity: 100, baseUnit: 'grams', baseCalories: 25, baseProtein: 1.3, baseCarbs: 6,   baseFats: 0.1 },
  { id: 'v_cauliflower',           name: 'Cauliflower',                           baseQuantity: 100, baseUnit: 'grams', baseCalories: 25, baseProtein: 1.9, baseCarbs: 5,   baseFats: 0.3 },
  { id: 'v_broccoli',              name: 'Broccoli',                              baseQuantity: 100, baseUnit: 'grams', baseCalories: 34, baseProtein: 2.8, baseCarbs: 7,   baseFats: 0.4 },
  { id: 'v_spinach',               name: 'Spinach',                               baseQuantity: 100, baseUnit: 'grams', baseCalories: 23, baseProtein: 2.9, baseCarbs: 3.6, baseFats: 0.4 },
  { id: 'v_amaranth',              name: 'Amaranth Leaves',                       baseQuantity: 100, baseUnit: 'grams', baseCalories: 23, baseProtein: 2.5, baseCarbs: 4,   baseFats: 0.3 },
  { id: 'v_drumstick',             name: 'Drumstick',                             baseQuantity: 100, baseUnit: 'grams', baseCalories: 37, baseProtein: 2.1, baseCarbs: 8,   baseFats: 0.2 },
  { id: 'v_drumstick_leaves',      name: 'Drumstick Leaves',                      baseQuantity: 100, baseUnit: 'grams', baseCalories: 64, baseProtein: 9.4, baseCarbs: 8.3, baseFats: 1.4 },
  { id: 'v_bitter_gourd',          name: 'Bitter Gourd',                          baseQuantity: 100, baseUnit: 'grams', baseCalories: 17, baseProtein: 1,   baseCarbs: 3.7, baseFats: 0.2 },
  { id: 'v_snake_gourd',           name: 'Snake Gourd',                           baseQuantity: 100, baseUnit: 'grams', baseCalories: 18, baseProtein: 0.5, baseCarbs: 3.3, baseFats: 0.3 },
  { id: 'v_ash_gourd',             name: 'Ash Gourd',                             baseQuantity: 100, baseUnit: 'grams', baseCalories: 13, baseProtein: 0.4, baseCarbs: 3,   baseFats: 0.2 },
  { id: 'v_pumpkin',               name: 'Pumpkin',                               baseQuantity: 100, baseUnit: 'grams', baseCalories: 26, baseProtein: 1,   baseCarbs: 6.5, baseFats: 0.1 },
  { id: 'v_cucumber',              name: 'Cucumber',                              baseQuantity: 100, baseUnit: 'grams', baseCalories: 15, baseProtein: 0.7, baseCarbs: 3.6, baseFats: 0.1 },
  { id: 'v_capsicum',              name: 'Capsicum',                              baseQuantity: 100, baseUnit: 'grams', baseCalories: 31, baseProtein: 1,   baseCarbs: 6,   baseFats: 0.3 },
  { id: 'v_green_chilli',          name: 'Green Chilli',                          baseQuantity: 100, baseUnit: 'grams', baseCalories: 40, baseProtein: 1.9, baseCarbs: 8.8, baseFats: 0.4 },
  { id: 'v_garlic',                name: 'Garlic',                                baseQuantity: 100, baseUnit: 'grams', baseCalories: 149,baseProtein: 6.4, baseCarbs: 33,  baseFats: 0.5 },
  { id: 'v_ginger',                name: 'Ginger',                                baseQuantity: 100, baseUnit: 'grams', baseCalories: 80, baseProtein: 1.8, baseCarbs: 18,  baseFats: 0.7 },
  { id: 'v_beetroot',              name: 'Beetroot',                              baseQuantity: 100, baseUnit: 'grams', baseCalories: 43, baseProtein: 1.6, baseCarbs: 10,  baseFats: 0.2 },
  { id: 'v_brinjal',               name: 'Brinjal',                               baseQuantity: 100, baseUnit: 'grams', baseCalories: 25, baseProtein: 1,   baseCarbs: 6,   baseFats: 0.2 },
  { id: 'v_okra',                  name: 'Okra',                                  baseQuantity: 100, baseUnit: 'grams', baseCalories: 33, baseProtein: 1.9, baseCarbs: 7,   baseFats: 0.2 },

  // ────────────────────────── Dairy ──────────────────────────
  { id: 'da_milk_full',            name: 'Milk (Full Cream)',                     baseQuantity: 100, baseUnit: 'ml',    baseCalories: 62, baseProtein: 3.2, baseCarbs: 4.8, baseFats: 3.4 },
  { id: 'da_milk_toned',           name: 'Milk (Toned)',                          baseQuantity: 100, baseUnit: 'ml',    baseCalories: 58, baseProtein: 3.1, baseCarbs: 4.7, baseFats: 3 },
  { id: 'da_curd',                 name: 'Curd',                                  baseQuantity: 100, baseUnit: 'grams', baseCalories: 61, baseProtein: 3.5, baseCarbs: 4.5, baseFats: 3.1 },
  { id: 'da_buttermilk',           name: 'Buttermilk',                            baseQuantity: 100, baseUnit: 'ml',    baseCalories: 40, baseProtein: 3.2, baseCarbs: 5,   baseFats: 0.9 },
  { id: 'da_paneer',               name: 'Paneer',                                baseQuantity: 100, baseUnit: 'grams', baseCalories: 265,baseProtein: 18,  baseCarbs: 1.2, baseFats: 21 },
  { id: 'da_cheese',               name: 'Cheese',                                baseQuantity: 100, baseUnit: 'grams', baseCalories: 402,baseProtein: 25,  baseCarbs: 1.3, baseFats: 33 },

  // ────────────────────────── Eggs ──────────────────────────
  { id: 'e_boiled_egg',            name: 'Boiled Egg',                            baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 50,  baseCalories: 78,  baseProtein: 6.3, baseCarbs: 0.6, baseFats: 5.3 },
  { id: 'e_omelette',              name: 'Omelette',                              baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 60,  baseCalories: 100, baseProtein: 6.5, baseCarbs: 1,   baseFats: 8 },
  { id: 'e_egg_roast',             name: 'Egg Roast',                             baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 100, baseCalories: 180, baseProtein: 9,   baseCarbs: 5,   baseFats: 13 },
  { id: 'e_egg_bhurji',            name: 'Egg Bhurji',                            baseQuantity: 100, baseUnit: 'grams', baseCalories: 165, baseProtein: 11,  baseCarbs: 4,   baseFats: 12 },
  { id: 'e_egg_white_raw',         name: 'Egg White (Raw)',                       baseQuantity: 100, baseUnit: 'grams', baseCalories: 52,  baseProtein: 10.9, baseCarbs: 0.7, baseFats: 0.2 },

  // ────────────────────────── Beverages (per 100ml) ──────────────────────────
  { id: 'bv_tea',                  name: 'Tea (with milk and sugar)',             baseQuantity: 100, baseUnit: 'ml', baseCalories: 30, baseProtein: 1,   baseCarbs: 5,   baseFats: 0.8 },
  { id: 'bv_black_tea',            name: 'Black Tea (no sugar)',                  baseQuantity: 100, baseUnit: 'ml', baseCalories: 1,  baseProtein: 0,   baseCarbs: 0,   baseFats: 0 },
  { id: 'bv_milk_tea',             name: 'Milk Tea',                              baseQuantity: 100, baseUnit: 'ml', baseCalories: 50, baseProtein: 1.7, baseCarbs: 8,   baseFats: 1.5 },
  { id: 'bv_green_tea',            name: 'Green Tea',                             baseQuantity: 100, baseUnit: 'ml', baseCalories: 1,  baseProtein: 0,   baseCarbs: 0,   baseFats: 0 },
  { id: 'bv_lemon_tea',            name: 'Lemon Tea',                             baseQuantity: 100, baseUnit: 'ml', baseCalories: 2,  baseProtein: 0,   baseCarbs: 0.5, baseFats: 0 },
  { id: 'bv_coffee',               name: 'Coffee (with milk and sugar)',          baseQuantity: 100, baseUnit: 'ml', baseCalories: 35, baseProtein: 1,   baseCarbs: 5,   baseFats: 1 },
  { id: 'bv_black_coffee',         name: 'Black Coffee',                          baseQuantity: 100, baseUnit: 'ml', baseCalories: 2,  baseProtein: 0.3, baseCarbs: 0,   baseFats: 0 },
  { id: 'bv_cold_coffee',          name: 'Cold Coffee',                           baseQuantity: 100, baseUnit: 'ml', baseCalories: 80, baseProtein: 2.5, baseCarbs: 12,  baseFats: 2.5 },

  // ────────────────────────── Sweeteners (per teaspoon) ──────────────────────────
  { id: 'sw_sugar',                name: 'Sugar',                                 baseQuantity: 1, baseUnit: 'tsp', gramsPerPiece: 5, baseCalories: 19, baseProtein: 0,   baseCarbs: 5,   baseFats: 0 },
  { id: 'sw_jaggery',              name: 'Jaggery',                               baseQuantity: 1, baseUnit: 'tsp', gramsPerPiece: 5, baseCalories: 19, baseProtein: 0,   baseCarbs: 4.9, baseFats: 0 },
  { id: 'sw_honey',                name: 'Honey',                                 baseQuantity: 1, baseUnit: 'tsp', gramsPerPiece: 7, baseCalories: 21, baseProtein: 0,   baseCarbs: 5.7, baseFats: 0 },

  // ────────────────────────── Nuts & Dried Fruits ──────────────────────────
  { id: 'n_peanuts',               name: 'Peanuts',                               baseQuantity: 100, baseUnit: 'grams', baseCalories: 567, baseProtein: 26, baseCarbs: 16, baseFats: 49 },
  { id: 'n_masala_peanuts',        name: 'Masala Peanuts',                        baseQuantity: 100, baseUnit: 'grams', baseCalories: 540, baseProtein: 22, baseCarbs: 22, baseFats: 38 },
  { id: 'n_roasted_peanuts',       name: 'Roasted Peanuts',                       baseQuantity: 100, baseUnit: 'grams', baseCalories: 585, baseProtein: 24, baseCarbs: 21, baseFats: 49 },
  { id: 'n_cashew',                name: 'Cashew Nuts',                           baseQuantity: 100, baseUnit: 'grams', baseCalories: 553, baseProtein: 18, baseCarbs: 30, baseFats: 44 },
  { id: 'n_almonds',               name: 'Almonds',                               baseQuantity: 100, baseUnit: 'grams', baseCalories: 579, baseProtein: 21, baseCarbs: 22, baseFats: 50 },
  { id: 'n_walnuts',               name: 'Walnuts',                               baseQuantity: 100, baseUnit: 'grams', baseCalories: 654, baseProtein: 15, baseCarbs: 14, baseFats: 65 },
  { id: 'n_dates',                 name: 'Dates',                                 baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 7, baseCalories: 20, baseProtein: 0.2, baseCarbs: 5.3, baseFats: 0 },
  { id: 'n_raisins',               name: 'Raisins',                               baseQuantity: 100, baseUnit: 'grams', baseCalories: 299, baseProtein: 3.1, baseCarbs: 79, baseFats: 0.5 },

  // ────────────────────────── Condiments & Pickles ──────────────────────────
  { id: 'cd_mayo',                 name: 'Mayonnaise',                            baseQuantity: 100, baseUnit: 'grams', baseCalories: 680, baseProtein: 1, baseCarbs: 1.5, baseFats: 75 },
  { id: 'cd_ketchup',              name: 'Ketchup',                               baseQuantity: 100, baseUnit: 'grams', baseCalories: 100, baseProtein: 1, baseCarbs: 24,  baseFats: 0.4 },
  { id: 'cd_coconut_chutney',      name: 'Coconut Chutney',                       baseQuantity: 100, baseUnit: 'grams', baseCalories: 200, baseProtein: 4, baseCarbs: 8,   baseFats: 17 },
  { id: 'cd_mint_chutney',         name: 'Mint Chutney',                          baseQuantity: 100, baseUnit: 'grams', baseCalories: 60,  baseProtein: 2, baseCarbs: 10,  baseFats: 1 },
  { id: 'cd_mango_pickle',         name: 'Mango Pickle',                          baseQuantity: 100, baseUnit: 'grams', baseCalories: 250, baseProtein: 1, baseCarbs: 12,  baseFats: 22 },
  { id: 'cd_lime_pickle',          name: 'Lime Pickle',                           baseQuantity: 100, baseUnit: 'grams', baseCalories: 230, baseProtein: 1, baseCarbs: 14,  baseFats: 19 },

  // ────────────────────────── Bread & Spreads (per slice) ──────────────────────────
  { id: 'br_white_bread',          name: 'White Bread',                           baseQuantity: 1, baseUnit: 'slice', gramsPerPiece: 28, baseCalories: 75, baseProtein: 2.5, baseCarbs: 14, baseFats: 1 },
  { id: 'br_brown_bread',          name: 'Brown Bread',                           baseQuantity: 1, baseUnit: 'slice', gramsPerPiece: 30, baseCalories: 70, baseProtein: 3,   baseCarbs: 13, baseFats: 1 },
  { id: 'br_wheat_bread',          name: 'Whole Wheat Bread',                     baseQuantity: 1, baseUnit: 'slice', gramsPerPiece: 30, baseCalories: 75, baseProtein: 3.5, baseCarbs: 13, baseFats: 1 },
  { id: 'br_jam',                  name: 'Jam',                                   baseQuantity: 100, baseUnit: 'grams', baseCalories: 250, baseProtein: 0.4, baseCarbs: 65, baseFats: 0 },
  { id: 'br_butter',               name: 'Butter',                                baseQuantity: 100, baseUnit: 'grams', baseCalories: 717, baseProtein: 0.9, baseCarbs: 0.1, baseFats: 81 },

  // ────────────────────────── Biscuits (per piece) ──────────────────────────
  { id: 'bi_generic',              name: 'Biscuits (Generic)',                    baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 8, baseCalories: 38, baseProtein: 0.7, baseCarbs: 5.5, baseFats: 1.5 },
  { id: 'bi_marie',                name: 'Marie Biscuit',                         baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 5, baseCalories: 22, baseProtein: 0.4, baseCarbs: 4,   baseFats: 0.5 },
  { id: 'bi_good_day',             name: 'Good Day Biscuit',                      baseQuantity: 1, baseUnit: 'piece', gramsPerPiece: 8, baseCalories: 40, baseProtein: 0.5, baseCarbs: 5,   baseFats: 2 },

  // ────────────────────────── Soft Drinks & Juices ──────────────────────────
  { id: 'sd_soft_drink',           name: 'Soft Drinks',                           baseQuantity: 100, baseUnit: 'ml', baseCalories: 42, baseProtein: 0,   baseCarbs: 10.6, baseFats: 0 },
  { id: 'sd_fruit_juice',          name: 'Fruit Juice (Packaged)',                baseQuantity: 100, baseUnit: 'ml', baseCalories: 50, baseProtein: 0.4, baseCarbs: 12,   baseFats: 0.1 },
  { id: 'sd_tender_coconut',       name: 'Tender Coconut Water',                  baseQuantity: 100, baseUnit: 'ml', baseCalories: 19, baseProtein: 0.7, baseCarbs: 3.7,  baseFats: 0.2 },

  // ────────────────────────── Cooking Ingredients (Raw) ──────────────────────────
  { id: 'ck_chicken_breast_raw',   name: 'Chicken Breast / Skinless (Raw)',       baseQuantity: 100, baseUnit: 'grams', baseCalories: 120, baseProtein: 22.5, baseCarbs: 0,    baseFats: 2.6 },
  { id: 'ck_chicken_thigh_raw',    name: 'Chicken Thigh / Skinless (Raw)',        baseQuantity: 100, baseUnit: 'grams', baseCalories: 135, baseProtein: 19.5, baseCarbs: 0,    baseFats: 5.7 },
  { id: 'ck_egg_whole_raw',        name: 'Egg / Whole (Raw)',                     baseQuantity: 100, baseUnit: 'grams', baseCalories: 143, baseProtein: 12.6, baseCarbs: 0.7,  baseFats: 9.5 },
  { id: 'ck_coconut_grated',       name: 'Coconut (Grated)',                      baseQuantity: 100, baseUnit: 'grams', baseCalories: 354, baseProtein: 3.3,  baseCarbs: 15,   baseFats: 33 },
  { id: 'ck_coconut_oil',          name: 'Coconut Oil',                           baseQuantity: 100, baseUnit: 'grams', baseCalories: 862, baseProtein: 0,    baseCarbs: 0,    baseFats: 100 },
  { id: 'ck_sunflower_oil',        name: 'Sunflower Oil',                         baseQuantity: 100, baseUnit: 'grams', baseCalories: 884, baseProtein: 0,    baseCarbs: 0,    baseFats: 100 },
  { id: 'ck_ghee',                 name: 'Ghee',                                  baseQuantity: 100, baseUnit: 'grams', baseCalories: 898, baseProtein: 0,    baseCarbs: 0,    baseFats: 99.8 },
];
