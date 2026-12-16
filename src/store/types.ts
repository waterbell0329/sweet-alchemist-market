import type { Grade, UiScale } from '../data/gameConfig';
import type { PhaseEventKind } from '../data/events';
import type { ShopItemId } from '../data/recipes';
import type { ManualPrices, Trend } from '../engine/marketEngine';
import type { TimerState } from '../engine/timerEngine';
import type { LangMode, Params, TKey } from '../i18n';

export interface Notice {
  uid: string;
  kind: 'phase';
  phase: PhaseEventKind;
  /** Game second (remaining) of the scheduled moment. */
  atSec: number;
  /** True when the clock jumped over the moment instead of running through it. */
  skipped: boolean;
}

export type LogEntry = { uid: string; kind: 'event'; eventId: string; atSec: number };

export type AwardId = 'master' | 'merchant' | 'negotiator';
export const AWARD_IDS: AwardId[] = ['master', 'merchant', 'negotiator'];

export interface PersistedGame {
  schema: 1;
  savedAt: number;
  lang: LangMode;
  grade: Grade;
  muted: boolean;
  timer: TimerState;
  started: boolean;
  lastSec: number;
  executed: string[];
  notices: Notice[];
  manualPrices: ManualPrices;
  priceMemory: Record<ShopItemId, number>;
  trends: Record<ShopItemId, Trend>;
  tutorial: { open: boolean; slide: number };
  awards: Record<AwardId, string>;
  awardsRevealed: AwardId[];
  view: 'dashboard' | 'awards';
  presentation: boolean;
  locked: boolean;
  /** Content zoom (see UI_SCALES). Survives reset like lang/grade. */
  uiScale: UiScale;
  log: LogEntry[];
}

export interface Toast {
  uid: string;
  key: TKey;
  params?: Params;
  /** Params that are themselves translation keys (re-translated on language change). */
  keyParams?: Record<string, TKey>;
  tone: 'info' | 'success' | 'danger';
}

export interface ConfirmRequest {
  titleKey: TKey;
  bodyKey: TKey;
  params?: Params;
  keyParams?: Record<string, TKey>;
  confirmKey?: TKey;
  danger?: boolean;
  onConfirm: () => void;
  /** Optional second confirmation step (used for full reset). */
  next?: Omit<ConfirmRequest, 'onConfirm' | 'next'>;
}
