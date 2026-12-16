import { describe, expect, it } from 'vitest';
import { allPrices, computeTrends, defaultManualPrices, effectivePrice } from '../engine/marketEngine';
import { MATERIAL_IDS } from '../data/recipes';

describe('market prices', () => {
  it('all materials default to 2 coins, bundle 5, random recipe 3', () => {
    const p = allPrices(defaultManualPrices());
    for (const m of MATERIAL_IDS) expect(p[m].price).toBe(2);
    expect(p.bundle.price).toBe(5);
    expect(p.recipeGacha.price).toBe(3);
  });

  it('sale / normal / shortage set 1 / 2 / 4', () => {
    const manual = { ...defaultManualPrices(), susu: 'sale' as const, gula: 'shortage' as const };
    expect(effectivePrice('susu', manual)).toEqual({ price: 1, source: 'manual' });
    expect(effectivePrice('gula', manual)).toEqual({ price: 4, source: 'manual' });
    expect(effectivePrice('kakao', manual)).toEqual({ price: 2, source: 'base' });
  });

  it('special items keep their base price', () => {
    const p = allPrices({ ...defaultManualPrices(), susu: 'shortage' });
    expect(p.bundle).toEqual({ price: 5, source: 'base' });
    expect(p.recipeGacha).toEqual({ price: 3, source: 'base' });
  });

  it('trend arrows compare with the previous price', () => {
    const t1 = computeTrends({}, {}, allPrices(defaultManualPrices()));
    expect(t1.trends.kakao).toBeNull();
    const t2 = computeTrends(t1.memory, t1.trends, allPrices({ ...defaultManualPrices(), kakao: 'sale' }));
    expect(t2.trends.kakao).toBe('down');
    const t3 = computeTrends(t2.memory, t2.trends, allPrices({ ...defaultManualPrices(), kakao: 'shortage' }));
    expect(t3.trends.kakao).toBe('up');
  });
});
