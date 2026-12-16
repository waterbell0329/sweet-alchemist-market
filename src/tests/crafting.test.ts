import { describe, expect, it } from 'vitest';
import { RECIPE_RULES, recipesForGrade, tier2Need } from '../engine/craftingRules';
import { COINS, GRADES, STARTER_PACK } from '../data/gameConfig';

describe('crafting rules', () => {
  it('tier 2 needs 2 mini snacks in grade 4 and 3 in grade 6', () => {
    expect(tier2Need(4)).toBe(2);
    expect(tier2Need(6)).toBe(3);
    for (const g of [4, 6] as const) {
      const r = recipesForGrade(g);
      const bar = r.find((x) => x.id === 'bigChocoBar')!;
      const box = r.find((x) => x.id === 'cookieBox')!;
      expect(bar.ingredients).toEqual([{ kind: 'dessert', id: 'milkChoco', qty: g === 4 ? 2 : 3 }, { kind: 'material', id: 'susu', qty: 1 }]);
      expect(box.ingredients).toEqual([{ kind: 'dessert', id: 'butterCookie', qty: g === 4 ? 2 : 3 }, { kind: 'material', id: 'kakao', qty: 2 }]);
    }
  });

  it('tier 3 needs both tier 2 desserts, 2 cheese and the legendary recipe', () => {
    const cake = recipesForGrade(4).find((x) => x.tier === 3)!;
    expect(cake.recipeCard).toBe('legendary');
    expect(cake.ingredients).toEqual([
      { kind: 'dessert', id: 'bigChocoBar', qty: 1 },
      { kind: 'dessert', id: 'cookieBox', qty: 1 },
      { kind: 'material', id: 'keju', qty: 2 },
    ]);
  });

  it('recipes are unlimited and not consumed', () => {
    expect(RECIPE_RULES.unlimitedUse).toBe(true);
    expect(RECIPE_RULES.consumedOnUse).toBe(false);
  });

  it('everyone gets the same starter pack: 1 gold + 1 silver = 6 coins, 1 material, no recipe', () => {
    expect(STARTER_PACK.gold * COINS.gold.value + STARTER_PACK.silver * COINS.silver.value).toBe(STARTER_PACK.total);
    expect(STARTER_PACK).toMatchObject({ gold: 1, silver: 1, total: 6, materials: 1, recipes: 0 });
    // the coin stock covers the largest class
    expect(STARTER_PACK.gold * GRADES[6].students).toBeLessThanOrEqual(COINS.gold.stock);
    expect(STARTER_PACK.silver * GRADES[6].students).toBeLessThanOrEqual(COINS.silver.stock);
  });
});
