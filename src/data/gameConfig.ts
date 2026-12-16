// Central game constants. UI and logic both read from here so they never disagree.

export const APP_VERSION = '1.0.0';
export const STORAGE_KEY = `sweet-alchemist-market:v${APP_VERSION.split('.')[0]}`;
export const STATE_SCHEMA_VERSION = 1;

/** Full game length: exactly 75 minutes. */
export const GAME_DURATION_SEC = 4500;
export const GAME_DURATION_MS = GAME_DURATION_SEC * 1000;

export type Grade = 4 | 6;
export const GRADES: Record<Grade, { students: number; tier2Need: number }> = {
  4: { students: 22, tier2Need: 2 },
  6: { students: 30, tier2Need: 3 },
};

export const COINS = {
  silver: { value: 1, stock: 300 },
  gold: { value: 5, stock: 200 },
} as const;
export const GOLD_VALUE = COINS.gold.value;

/** Every student gets the same pack: 1 gold + 1 silver (6 coins), 1 random basic material card, no recipe (recipes only from the shop). */
export const STARTER_PACK = { gold: 1, silver: 1, total: 6, materials: 1, recipes: 0 } as const;

/** Phase boundaries expressed as remaining seconds. */
export const PHASE_AT = {
  market: 3900, // 65:00 → Phase 2
  lastCall: 900, // 15:00 → Phase 3
  closed: 600, // 10:00 → Phase 4
  end: 0,
} as const;

export type PhaseId = 1 | 2 | 3 | 4;

/** Phase for a given remaining second (display seconds, i.e. ceil of ms). */
export function phaseFromRemainingSec(sec: number): PhaseId {
  if (sec > PHASE_AT.market) return 1;
  if (sec > PHASE_AT.lastCall) return 2;
  if (sec > PHASE_AT.closed) return 3;
  return 4;
}

/** "Next phase" button targets: 65:00 → 15:00 → 10:00 → 00:00 */
export const NEXT_PHASE_TARGETS = [PHASE_AT.market, PHASE_AT.lastCall, PHASE_AT.closed, PHASE_AT.end];

export function nextPhaseTargetSec(sec: number): number | null {
  for (const t of NEXT_PHASE_TARGETS) if (sec > t) return t;
  return null;
}

/** Number of rule slides in the opening tutorial. */
export const TUTORIAL_SLIDES = 8;

/** Content-size steps for the teacher's [A−]/[A+] (projector distance). 1 = original design size. */
export const UI_SCALES = [0.9, 1, 1.15, 1.3, 1.5] as const;
export type UiScale = (typeof UI_SCALES)[number];

/** Dashboard geometry on the 1920×1080 stage (px): left nav, then the one visible screen. */
export const LAYOUT = { navW: 156, mainLeft: 188, mainW: 1716, top: 196, bottom: 96 } as const;

export type ScreenId = 'market' | 'craft';
/** Effective zoom of the visible screen: the teacher's size setting, capped where each screen still fits (KO+ID, 1920×1080). */
export const ZOOM_MAX: Record<ScreenId, number> = { market: 1.5, craft: 1.3 };
export function contentZoom(screen: ScreenId, uiScale: number): number {
  return Math.min(uiScale, ZOOM_MAX[screen]);
}
