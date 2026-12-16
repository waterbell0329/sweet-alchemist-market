import { describe, expect, it } from 'vitest';
import { RECIPE_RULES, recipesForGrade, tier2Need } from '../engine/craftingRules';
import { COINS, GRADES, STARTER_PACK } from '../data/gameConfig';

describe('crafting rules', () => {
  it('tier 2 snacks need 1 card per material in grade 4 and 2 in grade 6', () => {
    expect(tier2Need(4)).toBe(1);
    expect(tier2Need(6)).toBe(2);
    const pairs = { boluMini: ['tepung', 'telur'], waferKrim: ['susu', 'gula'], cokelatBatang: ['kakao', 'susu'], biskuitMentega: ['mentega', 'tepung'] };
    for (const g of [4, 6] as const) {
      const t2 = recipesForGrade(g).filter((x) => x.tier === 2);
      expect(t2.map((r) => r.id)).toEqual(Object.keys(pairs));
      for (const r of t2) {
        expect(r.ingredients).toEqual(pairs[r.id as keyof typeof pairs].map((id) => ({ kind: 'material', id, qty: g === 4 ? 1 : 2 })));
      }
    }
  });

  it('tier 3 special cake needs one of each tier 2 snack in both grades', () => {
    for (const g of [4, 6] as const) {
      const cake = recipesForGrade(g).find((x) => x.tier === 3)!;
      expect(cake.id).toBe('kueSpesial');
      expect(cake.ingredients).toEqual(['boluMini', 'waferKrim', 'cokelatBatang', 'biskuitMentega'].map((id) => ({ kind: 'dessert', id, qty: 1 })));
    }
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
