export type MaterialId = 'tepung' | 'telur' | 'susu' | 'gula' | 'mentega' | 'kakao';
export type ShopItemId = MaterialId | 'bundle' | 'recipeGacha';
export type DessertId = 'boluMini' | 'waferKrim' | 'cokelatBatang' | 'biskuitMentega' | 'kueSpesial';
export type PriceMode = 'sale' | 'normal' | 'shortage';

// Recipe set v3 (2026-12-16): 6 material cards (Tier 1) → 4 real snacks (Tier 2) → special cake (Tier 3).
export const MATERIALS: { id: MaterialId; emoji: string }[] = [
  { id: 'tepung', emoji: '🌾' },
  { id: 'telur', emoji: '🥚' },
  { id: 'susu', emoji: '🥛' },
  { id: 'gula', emoji: '🧊' },
  { id: 'mentega', emoji: '🧈' },
  { id: 'kakao', emoji: '🫘' },
];
export const MATERIAL_IDS: MaterialId[] = MATERIALS.map((m) => m.id);
export const MATERIAL_EMOJI: Record<MaterialId, string> = Object.fromEntries(MATERIALS.map((m) => [m.id, m.emoji])) as Record<
  MaterialId,
  string
>;

export const PRICE_MODES: Record<PriceMode, number> = { sale: 1, normal: 2, shortage: 4 };
export const PRICE_MODE_ORDER: PriceMode[] = ['sale', 'normal', 'shortage'];

export const BASE_PRICES: Record<ShopItemId, number> = {
  tepung: 2,
  telur: 2,
  susu: 2,
  gula: 2,
  mentega: 2,
  kakao: 2,
  bundle: 5,
  recipeGacha: 3,
};
export const SHOP_ITEM_IDS: ShopItemId[] = [...MATERIAL_IDS, 'bundle', 'recipeGacha'];
export const SPECIAL_ITEMS: { id: 'bundle' | 'recipeGacha'; emoji: string }[] = [
  { id: 'bundle', emoji: '🎁' },
  { id: 'recipeGacha', emoji: '📜' },
];

export const DESSERT_EMOJI: Record<DessertId, string> = {
  boluMini: '🍰',
  waferKrim: '🧇',
  cokelatBatang: '🍫',
  biskuitMentega: '🍪',
  kueSpesial: '🎂',
};

/** 'gradeNeed' = material cards per ingredient for the class (grade 4: 1, grade 6: 2). */
export type IngredientQty = number | 'gradeNeed';
export type Ingredient =
  | { kind: 'material'; id: MaterialId; qty: IngredientQty }
  | { kind: 'dessert'; id: DessertId; qty: IngredientQty };

export interface Recipe {
  id: DessertId;
  tier: 2 | 3;
  ingredients: Ingredient[];
}

const mat = (id: MaterialId): Ingredient => ({ kind: 'material', id, qty: 'gradeNeed' });
const snack = (id: DessertId): Ingredient => ({ kind: 'dessert', id, qty: 1 });

export const RECIPES: Recipe[] = [
  { id: 'boluMini', tier: 2, ingredients: [mat('tepung'), mat('telur')] },
  { id: 'waferKrim', tier: 2, ingredients: [mat('susu'), mat('gula')] },
  { id: 'cokelatBatang', tier: 2, ingredients: [mat('kakao'), mat('susu')] },
  { id: 'biskuitMentega', tier: 2, ingredients: [mat('mentega'), mat('tepung')] },
  { id: 'kueSpesial', tier: 3, ingredients: [snack('boluMini'), snack('waferKrim'), snack('cokelatBatang'), snack('biskuitMentega')] },
];
