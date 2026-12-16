// Versioned, validated localStorage persistence. Any corrupt field falls back to its
// default instead of crashing the app.
import { GAME_DURATION_MS, STATE_SCHEMA_VERSION, STORAGE_KEY, TUTORIAL_SLIDES, UI_SCALES, type Grade } from '../data/gameConfig';
import { MATERIAL_IDS, PRICE_MODES, SHOP_ITEM_IDS, type PriceMode, type ShopItemId } from '../data/recipes';
import { defaultManualPrices, type ManualPrices, type Trend } from '../engine/marketEngine';
import { clampRemaining, createTimer, type TimerState } from '../engine/timerEngine';
import type { LangMode } from '../i18n';
import { AWARD_IDS, type AwardId, type LogEntry, type Notice, type PersistedGame } from './types';

export function defaultGame(keep?: Partial<Pick<PersistedGame, 'lang' | 'grade' | 'muted' | 'uiScale'>>): PersistedGame {
  return {
    schema: STATE_SCHEMA_VERSION,
    savedAt: 0,
    lang: keep?.lang ?? 'both',
    grade: keep?.grade ?? 4,
    muted: keep?.muted ?? false,
    timer: createTimer(),
    started: false,
    lastSec: GAME_DURATION_MS / 1000,
    executed: [],
    notices: [],
    manualPrices: defaultManualPrices(),
    priceMemory: {} as Record<ShopItemId, number>,
    trends: {} as Record<ShopItemId, Trend>,
    tutorial: { open: true, slide: 0 },
    awards: { master: '', merchant: '', negotiator: '' },
    awardsRevealed: [],
    view: 'dashboard',
    presentation: false,
    locked: false,
    uiScale: keep?.uiScale ?? 1,
    log: [],
  };
}

/* ---------------- tiny validators ---------------- */
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const oneOf = <T extends string | number>(v: unknown, opts: readonly T[]): v is T => opts.includes(v as T);
const intIn = (v: unknown, lo: number, hi: number): v is number => isNum(v) && Number.isInteger(v) && v >= lo && v <= hi;
const arr = <T>(v: unknown, check: (x: unknown) => x is T, max = 2000): T[] =>
  Array.isArray(v) ? (v.filter(check) as T[]).slice(-max) : [];

const SEC_MAX = GAME_DURATION_MS / 1000;

function vTimer(v: unknown): TimerState {
  if (!isObj(v) || !isBool(v.running) || !isNum(v.anchorRemainingMs)) return createTimer();
  const anchorWallMs = isNum(v.anchorWallMs) ? v.anchorWallMs : null;
  return { running: v.running && anchorWallMs !== null, anchorWallMs, anchorRemainingMs: clampRemaining(v.anchorRemainingMs) };
}

// Saves from the earlier version may still hold investment/news notices and log lines: they are dropped here.
const isNotice = (v: unknown): v is Notice =>
  isObj(v) && isStr(v.uid) && v.kind === 'phase' && isNum(v.atSec) && isBool(v.skipped) &&
  oneOf(v.phase, ['market', 'lastCall', 'closed', 'end'] as const);

const isLog = (v: unknown): v is LogEntry => isObj(v) && isStr(v.uid) && isNum(v.atSec) && v.kind === 'event' && isStr(v.eventId);

function vManual(v: unknown): ManualPrices {
  const d = defaultManualPrices();
  if (!isObj(v)) return d;
  for (const id of MATERIAL_IDS) if (oneOf(v[id], Object.keys(PRICE_MODES) as PriceMode[])) d[id] = v[id] as PriceMode;
  return d;
}

/** Validate an unknown blob into a complete game state. Throws only if it's not an object at all. */
export function sanitize(raw: unknown): PersistedGame {
  if (!isObj(raw) || raw.schema !== STATE_SCHEMA_VERSION) throw new Error('incompatible save');
  const d = defaultGame();
  const grade: Grade = oneOf(raw.grade, [4, 6] as const) ? raw.grade : d.grade;
  const awards = { ...d.awards };
  if (isObj(raw.awards)) for (const a of AWARD_IDS) if (isStr(raw.awards[a])) awards[a] = (raw.awards[a] as string).slice(0, 40);
  const memory = {} as Record<ShopItemId, number>;
  const trends = {} as Record<ShopItemId, Trend>;
  if (isObj(raw.priceMemory)) for (const id of SHOP_ITEM_IDS) if (isNum(raw.priceMemory[id])) memory[id] = raw.priceMemory[id] as number;
  if (isObj(raw.trends)) for (const id of SHOP_ITEM_IDS) if (oneOf(raw.trends[id], ['up', 'down'] as const)) trends[id] = raw.trends[id] as Trend;
  return {
    schema: STATE_SCHEMA_VERSION,
    savedAt: isNum(raw.savedAt) ? raw.savedAt : 0,
    lang: oneOf(raw.lang, ['ko', 'id', 'both'] as LangMode[]) ? raw.lang : d.lang,
    grade,
    muted: isBool(raw.muted) ? raw.muted : d.muted,
    timer: vTimer(raw.timer),
    started: isBool(raw.started) ? raw.started : false,
    lastSec: intIn(raw.lastSec, 0, SEC_MAX) ? raw.lastSec : d.lastSec,
    executed: arr(raw.executed, isStr, 200),
    notices: arr(raw.notices, isNotice, 100),
    manualPrices: vManual(raw.manualPrices),
    priceMemory: memory,
    trends,
    tutorial: isObj(raw.tutorial) && isBool(raw.tutorial.open) && intIn(raw.tutorial.slide, 0, TUTORIAL_SLIDES - 1)
      ? { open: raw.tutorial.open, slide: raw.tutorial.slide }
      : d.tutorial,
    awards,
    awardsRevealed: arr(raw.awardsRevealed, (x): x is AwardId => oneOf(x, AWARD_IDS)),
    view: oneOf(raw.view, ['dashboard', 'awards'] as const) ? raw.view : 'dashboard',
    presentation: isBool(raw.presentation) ? raw.presentation : false,
    locked: isBool(raw.locked) ? raw.locked : false,
    uiScale: oneOf(raw.uiScale, UI_SCALES) ? raw.uiScale : 1,
    log: arr(raw.log, isLog, 60),
  };
}

export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function getStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadGame(storage: StorageLike | null = getStorage()): { game: PersistedGame | null; corrupt: boolean } {
  if (!storage) return { game: null, corrupt: false };
  let text: string | null = null;
  try {
    text = storage.getItem(STORAGE_KEY);
  } catch {
    return { game: null, corrupt: false };
  }
  if (!text) return { game: null, corrupt: false };
  try {
    return { game: sanitize(JSON.parse(text)), corrupt: false };
  } catch {
    return { game: null, corrupt: true };
  }
}

export function saveGame(game: PersistedGame, storage: StorageLike | null = getStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(game));
    return true;
  } catch {
    return false;
  }
}

export function clearGame(storage: StorageLike | null = getStorage()) {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    /* noop */
  }
}
