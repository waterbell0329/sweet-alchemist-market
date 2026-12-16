import { useStore } from 'zustand';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { UI_SCALES, nextPhaseTargetSec, type ScreenId, type Grade } from '../data/gameConfig';
import { BEEP_TARGETS, SCHEDULE } from '../data/events';
import { type MaterialId, type PriceMode } from '../data/recipes';
import { findCrossedEvents, shouldBeep } from '../engine/eventScheduler';
import { allPrices, computeTrends } from '../engine/marketEngine';
import { sound } from '../engine/soundEngine';
import { getRemainingMs, pauseTimer, setRemaining, startTimer, toDisplaySec } from '../engine/timerEngine';
import { nextLangMode, type LangMode, type Params, type TKey } from '../i18n';
import { defaultGame, getStorage, loadGame, saveGame, type StorageLike } from './persistence';
import type { AwardId, ConfirmRequest, LogEntry, PersistedGame, Toast } from './types';

export type Screen = ScreenId;

export interface Transient {
  /** Current display second (remaining). */
  sec: number;
  toasts: Toast[];
  confirm: ConfirmRequest | null;
  /** Which dashboard screen is shown (one at a time). Not persisted: a reload starts on the market. */
  screen: Screen;
  shortcutsOpen: boolean;
  awardShowing: AwardId | null;
  /** Notice the teacher postponed ("later"); hidden until a new notice arrives or the bell is pressed. */
  snoozedNotice: string | null;
}

export interface Actions {
  tick(): void;
  start(): void;
  pause(): void;
  toggleRun(): void;
  adjust(deltaSec: number): boolean;
  jumpTo(sec: number): void;
  jumpNextPhase(): boolean;
  resetGame(): void;
  setLang(l: LangMode): void;
  cycleLang(): void;
  setGrade(g: Grade): boolean;
  setMuted(m: boolean): void;
  setPriceMode(item: MaterialId, mode: PriceMode): boolean;
  acknowledgeNotice(uid: string, action?: 'openAwards'): void;
  setTutorial(p: Partial<PersistedGame['tutorial']>): void;
  setAward(id: AwardId, value: string): void;
  revealAward(id: AwardId): boolean;
  closeAwardShow(): void;
  setView(v: PersistedGame['view']): void;
  setScreen(s: Screen): void;
  togglePresentation(): void;
  /** Step content zoom up (+1) or down (−1) through UI_SCALES; returns false at either end. */
  stepScale(dir: 1 | -1): boolean;
  setLocked(l: boolean): void;
  toast(key: TKey, params?: Params, tone?: Toast['tone'], keyParams?: Record<string, TKey>): void;
  dismissToast(uid: string): void;
  askConfirm(req: ConfirmRequest | null): void;
  setShortcuts(open: boolean): void;
  snoozeNotice(uid: string | null): void;
}

export type GameState = PersistedGame & Transient & Actions;

export interface StoreOptions {
  clock?: () => number;
  storage?: StorageLike | null;
  autoSave?: boolean;
  playSounds?: boolean;
}

let uidCounter = 0;
export const makeUid = (prefix = 'u'): string =>
  `${prefix}-${Date.now().toString(36)}-${(uidCounter++).toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

const PERSIST_KEYS: (keyof PersistedGame)[] = [
  'schema', 'savedAt', 'lang', 'grade', 'muted', 'timer', 'started', 'lastSec', 'executed', 'notices', 'manualPrices',
  'priceMemory', 'trends', 'tutorial', 'awards', 'awardsRevealed', 'view', 'presentation', 'locked', 'uiScale', 'log',
];

export function pickPersisted(s: GameState | PersistedGame): PersistedGame {
  const out = {} as Record<string, unknown>;
  for (const k of PERSIST_KEYS) out[k] = (s as unknown as Record<string, unknown>)[k];
  return out as unknown as PersistedGame;
}

/* ------------------------------------------------------------------------------------ */
/* Pure clock application: queue the scheduled moments crossed between lastSec and       */
/* newSec. Used by live ticks and by manual time jumps.                                    */
/* ------------------------------------------------------------------------------------ */
export function applyClock(s: PersistedGame, newSec: number, live: boolean): Partial<PersistedGame> {
  const crossed = findCrossedEvents(SCHEDULE, s.lastSec, newSec, s.executed);
  if (!crossed.length) return { lastSec: newSec };
  const executed = [...s.executed];
  const notices = [...s.notices];
  const log: LogEntry[] = [...s.log];
  for (const e of crossed) {
    executed.push(e.id);
    notices.push({ uid: makeUid('n'), kind: 'phase', phase: e.payload.phase, atSec: e.remainingSeconds, skipped: !live });
    log.push({ uid: makeUid('l'), kind: 'event', eventId: e.id, atSec: e.remainingSeconds });
  }
  return { lastSec: newSec, executed, notices, log: log.slice(-60) };
}

export function createGameStore(opts: StoreOptions = {}): StoreApi<GameState> {
  const clock = opts.clock ?? (() => Date.now());
  const storage = opts.storage === undefined ? getStorage() : opts.storage;
  const play = (n: Parameters<typeof sound.play>[0]) => {
    if (opts.playSounds !== false) sound.play(n);
  };

  // ---------- restore ----------
  const loaded = loadGame(storage);
  let initial: PersistedGame = loaded.game ?? defaultGame();
  const restored = !!loaded.game && loaded.game.started;
  if (loaded.game) {
    // Safety: always come back paused at the moment of the last save. Time that passed while
    // the browser was closed is NOT fast-forwarded.
    const rem = getRemainingMs(initial.timer, initial.savedAt || clock());
    initial = { ...initial, timer: setRemaining({ ...initial.timer, running: false }, rem, clock()) };
  }
  const initSec = toDisplaySec(initial.timer.anchorRemainingMs);
  initial = { ...initial, ...applyClock(initial, initSec, false) };
  {
    const trend = computeTrends(initial.priceMemory, initial.trends, allPrices(initial.manualPrices));
    initial = { ...initial, priceMemory: trend.memory, trends: trend.trends };
  }
  sound.setMuted(initial.muted);

  const store = createStore<GameState>()((set, get) => {
    const toast = (key: TKey, params?: Params, tone: Toast['tone'] = 'info', keyParams?: Record<string, TKey>) => {
      const t: Toast = { uid: makeUid('t'), key, params, tone, keyParams };
      set((s) => ({ toasts: [...s.toasts.slice(-3), t] }));
    };
    const guardLocked = (): boolean => {
      if (get().locked) {
        toast('err_locked_controls', undefined, 'danger');
        return true;
      }
      return false;
    };
    /** Move the clock to an absolute remaining-ms, processing any crossed events. */
    const moveTo = (remainingMs: number) => {
      const s = get();
      const now = clock();
      const timer = setRemaining(s.timer, remainingMs, now);
      const sec = toDisplaySec(getRemainingMs(timer, now));
      set({ timer, sec, ...applyClock(s, sec, false) });
    };

    return {
      ...initial,
      sec: initSec,
      toasts: restored ? [{ uid: makeUid('t'), key: 'toastRestored', tone: 'info' }] : loaded.corrupt ? [{ uid: makeUid('t'), key: 'toastCorrupt', tone: 'danger' }] : [],
      confirm: null,
      screen: 'market' as Screen,
      shortcutsOpen: false,
      awardShowing: null,
      snoozedNotice: null,

      tick() {
        const s = get();
        const now = clock();
        let timer = s.timer;
        const rem = getRemainingMs(timer, now);
        if (timer.running && rem <= 0) timer = pauseTimer(timer, now);
        const sec = toDisplaySec(rem);
        if (sec === s.sec && timer === s.timer) return;
        const patch = applyClock(s, sec, true);
        if (s.timer.running && sec < s.sec && shouldBeep(BEEP_TARGETS, sec)) play('beep');
        set({ ...patch, timer, sec });
      },
      start() {
        const s = get();
        const now = clock();
        if (getRemainingMs(s.timer, now) <= 0) return;
        set({ timer: startTimer(s.timer, now), started: true });
      },
      pause() {
        set((s) => ({ timer: pauseTimer(s.timer, clock()) }));
      },
      toggleRun() {
        if (get().timer.running) get().pause();
        else get().start();
      },
      adjust(deltaSec) {
        if (guardLocked()) return false;
        const s = get();
        moveTo(getRemainingMs(s.timer, clock()) + deltaSec * 1000);
        return true;
      },
      jumpTo(sec) {
        moveTo(sec * 1000);
      },
      jumpNextPhase() {
        if (guardLocked()) return false;
        const target = nextPhaseTargetSec(get().sec);
        if (target === null) return false;
        moveTo(target * 1000);
        return true;
      },
      resetGame() {
        const s = get();
        const fresh = defaultGame({ lang: s.lang, grade: s.grade, muted: s.muted, uiScale: s.uiScale });
        const sec = toDisplaySec(fresh.timer.anchorRemainingMs);
        set({ ...fresh, ...applyClock(fresh, sec, false), sec, confirm: null, awardShowing: null });
      },
      setLang(lang) {
        set({ lang });
      },
      cycleLang() {
        set((s) => ({ lang: nextLangMode(s.lang) }));
      },
      setGrade(grade) {
        if (guardLocked()) return false;
        set({ grade });
        return true;
      },
      setMuted(muted) {
        sound.setMuted(muted);
        set({ muted });
      },
      setPriceMode(item, mode) {
        if (guardLocked()) return false;
        const s = get();
        const manualPrices = { ...s.manualPrices, [item]: mode };
        const trend = computeTrends(s.priceMemory, s.trends, allPrices(manualPrices));
        set({ manualPrices, priceMemory: trend.memory, trends: trend.trends });
        return true;
      },
      acknowledgeNotice(uid, action) {
        const s = get();
        if (!s.notices.some((x) => x.uid === uid)) return;
        const patch: Partial<GameState> = { notices: s.notices.filter((x) => x.uid !== uid) };
        if (action === 'openAwards') patch.view = 'awards';
        set(patch);
      },
      setTutorial(p) {
        set((s) => ({ tutorial: { ...s.tutorial, ...p } }));
      },
      setAward(id, value) {
        set((s) => ({ awards: { ...s.awards, [id]: value.slice(0, 40) } }));
      },
      revealAward(id) {
        const s = get();
        if (!s.awards[id].trim()) {
          toast('winnerEmpty', undefined, 'danger');
          return false;
        }
        set({ awardShowing: id, awardsRevealed: s.awardsRevealed.includes(id) ? s.awardsRevealed : [...s.awardsRevealed, id] });
        return true;
      },
      closeAwardShow() {
        set({ awardShowing: null });
      },
      setView(view) {
        set({ view });
      },
      setScreen(screen) {
        set({ screen });
      },
      stepScale(dir) {
        const i = UI_SCALES.indexOf(get().uiScale) + dir;
        if (i < 0 || i >= UI_SCALES.length) return false;
        set({ uiScale: UI_SCALES[i] });
        return true;
      },
      togglePresentation() {
        set((s) => ({ presentation: !s.presentation }));
      },
      setLocked(locked) {
        set({ locked });
      },
      toast,
      dismissToast(uid) {
        set((s) => ({ toasts: s.toasts.filter((t) => t.uid !== uid) }));
      },
      askConfirm(confirm) {
        set({ confirm });
      },
      setShortcuts(shortcutsOpen) {
        set({ shortcutsOpen });
      },
      snoozeNotice(snoozedNotice) {
        set({ snoozedNotice });
      },
    };
  });

  // ---------- autosave (throttled) ----------
  if (opts.autoSave !== false && storage) {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastSnapshot: PersistedGame | null = null;
    const flush = () => {
      timer = null;
      const snap = pickPersisted(store.getState());
      // Avoid writes when nothing persisted changed (sec ticks alone are transient).
      // While the clock runs, save every flush so a refresh restores the latest second.
      if (!snap.timer.running && lastSnapshot && PERSIST_KEYS.every((k) => k === 'savedAt' || lastSnapshot![k] === snap[k])) return;
      lastSnapshot = snap;
      saveGame({ ...snap, savedAt: clock() }, storage);
    };
    store.subscribe(() => {
      if (!timer) timer = setTimeout(flush, 1000);
    });
    (store as StoreApi<GameState> & { flush?: () => void }).flush = () => {
      if (timer) clearTimeout(timer);
      lastSnapshot = null;
      flush();
    };
  }
  return store;
}

export type GameStore = StoreApi<GameState> & { flush?: () => void };

/* Singleton used by the app (tests create their own stores). */
let appStore: GameStore | null = null;
export function getAppStore(): GameStore {
  if (!appStore) appStore = createGameStore();
  return appStore;
}

export function useGame<T>(selector: (s: GameState) => T): T {
  return useStore(getAppStore(), selector);
}
