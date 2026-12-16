import { BASE_PRICES, MATERIAL_IDS, PRICE_MODES, SHOP_ITEM_IDS, type MaterialId, type PriceMode, type ShopItemId } from '../data/recipes';

export type ManualPrices = Record<MaterialId, PriceMode>;

export const defaultManualPrices = (): ManualPrices =>
  Object.fromEntries(MATERIAL_IDS.map((id) => [id, 'normal'])) as ManualPrices;

export interface PriceInfo {
  price: number;
  source: 'manual' | 'base';
}

/** Priority: teacher manual setting (materials only) → base price. */
export function effectivePrice(item: ShopItemId, manual: ManualPrices): PriceInfo {
  if ((MATERIAL_IDS as string[]).includes(item)) {
    const mode = manual[item as MaterialId];
    return { price: PRICE_MODES[mode], source: mode === 'normal' ? 'base' : 'manual' };
  }
  return { price: BASE_PRICES[item], source: 'base' };
}

export function allPrices(manual: ManualPrices): Record<ShopItemId, PriceInfo> {
  return Object.fromEntries(SHOP_ITEM_IDS.map((id) => [id, effectivePrice(id, manual)])) as Record<ShopItemId, PriceInfo>;
}

export type Trend = 'up' | 'down' | null;

/** Compares current prices with the last remembered ones and records direction of change. */
export function computeTrends(
  memory: Partial<Record<ShopItemId, number>>,
  trends: Partial<Record<ShopItemId, Trend>>,
  prices: Record<ShopItemId, PriceInfo>,
): { memory: Record<ShopItemId, number>; trends: Record<ShopItemId, Trend>; changed: boolean } {
  let changed = false;
  const nextMem = {} as Record<ShopItemId, number>;
  const nextTrends = {} as Record<ShopItemId, Trend>;
  for (const id of SHOP_ITEM_IDS) {
    const prev = memory[id];
    const now = prices[id].price;
    nextMem[id] = now;
    if (prev === undefined || prev === now) nextTrends[id] = trends[id] ?? null;
    else {
      nextTrends[id] = now > prev ? 'up' : 'down';
      changed = true;
    }
    if (prev === undefined) changed = true;
  }
  return { memory: nextMem, trends: nextTrends, changed };
}
