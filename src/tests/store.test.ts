import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEY, ZOOM_MAX, contentZoom } from '../data/gameConfig';
import { createGameStore, type GameStore } from '../store/gameStore';
import { allPrices } from '../engine/marketEngine';
import type { StorageLike } from '../store/persistence';

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

let now = 0;
const clock = () => now;

function make(storage: StorageLike | null = null) {
  return createGameStore({ clock, storage, autoSave: false, playSounds: false }) as GameStore;
}

/** Advance wall time with the clock running, ticking each second like the real loop. */
function run(store: GameStore, seconds: number) {
  for (let i = 0; i < seconds; i++) {
    now += 1000;
    store.getState().tick();
  }
}

beforeEach(() => {
  now = 1_000_000;
});

describe('game store — timeline', () => {
  it('starts at 75:00 in phase 1 with the tutorial open', () => {
    const store = make();
    const s = store.getState();
    expect(s.sec).toBe(4500);
    expect(s.tutorial.open).toBe(true);
    expect(s.lang).toBe('both');
  });

  it('pausing stops time', () => {
    const store = make();
    store.getState().start();
    run(store, 10);
    store.getState().pause();
    run(store, 100);
    expect(store.getState().sec).toBe(4490);
  });

  it('reaching 65:00 opens the market (and nothing else is scheduled there)', () => {
    const store = make();
    store.getState().start();
    run(store, 600);
    const s = store.getState();
    expect(s.sec).toBe(3900);
    expect(s.notices.map((n) => n.phase)).toEqual(['market']);
    expect(s.notices.every((n) => !n.skipped)).toBe(true);
  });

  it('a wall-clock gap (background tab) is applied in one tick with no drift', () => {
    const store = make();
    store.getState().start();
    now += 123_400;
    store.getState().tick();
    expect(store.getState().sec).toBe(4500 - 123);
  });

  it('jumping forward queues every skipped moment; rewinding does not re-fire them', () => {
    const store = make();
    store.getState().jumpNextPhase(); // → 65:00
    store.getState().jumpNextPhase(); // → 15:00
    const s = store.getState();
    expect(s.sec).toBe(900);
    expect(s.notices.map((n) => n.phase)).toEqual(['market', 'lastCall']);
    expect(s.notices.every((n) => n.skipped)).toBe(true);
    const count = s.executed.length;
    store.getState().adjust(+60); // rewind to 16:00
    store.getState().adjust(-60); // forward again through 15:00
    expect(store.getState().executed.length).toBe(count);
    expect(store.getState().notices).toHaveLength(2);
  });

  it('timer stops at 00:00 and fires the end event', () => {
    const store = make();
    store.getState().jumpTo(3);
    store.getState().start();
    run(store, 10);
    const s = store.getState();
    expect(s.sec).toBe(0);
    expect(s.timer.running).toBe(false);
    expect(s.notices[s.notices.length - 1]).toMatchObject({ kind: 'phase', phase: 'end' });
  });

  it('the end card can open the awards', () => {
    const store = make();
    store.getState().jumpTo(0);
    const end = store.getState().notices.find((n) => n.phase === 'end')!;
    store.getState().acknowledgeNotice(end.uid, 'openAwards');
    expect(store.getState().view).toBe('awards');
    expect(store.getState().notices.some((n) => n.uid === end.uid)).toBe(false);
  });
});

describe('game store — shop prices', () => {
  it('the teacher sets a material to sale / shortage and the trend arrow follows', () => {
    const store = make();
    store.getState().setPriceMode('kakao', 'sale');
    let s = store.getState();
    expect(allPrices(s.manualPrices).kakao.price).toBe(1);
    expect(s.trends.kakao).toBe('down');
    store.getState().setPriceMode('kakao', 'shortage');
    s = store.getState();
    expect(allPrices(s.manualPrices).kakao.price).toBe(4);
    expect(s.trends.kakao).toBe('up');
  });

  it('price buttons respect the lock', () => {
    const store = make();
    store.getState().setLocked(true);
    expect(store.getState().setPriceMode('susu', 'sale')).toBe(false);
    expect(store.getState().manualPrices.susu).toBe('normal');
  });
});

describe('game store — persistence', () => {
  it('restores the saved class paused, without fast-forwarding closed-browser time', () => {
    const storage = new MemoryStorage();
    const a = createGameStore({ clock, storage, autoSave: true, playSounds: false }) as GameStore;
    a.getState().setLang('id');
    a.getState().setGrade(6);
    a.getState().setPriceMode('mentega', 'shortage');
    a.getState().start();
    run(a, 125);
    a.flush!();
    now += 3_600_000; // browser closed for an hour
    const b = make(storage);
    const s = b.getState();
    expect(s.timer.running).toBe(false);
    expect(s.sec).toBe(4500 - 125);
    expect(s.lang).toBe('id');
    expect(s.grade).toBe(6);
    expect(s.manualPrices.mentega).toBe('shortage');
    expect(s.toasts[0].key).toBe('toastRestored');
  });

  it('corrupt storage falls back to a fresh game', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '{not json');
    const s = make(storage).getState();
    expect(s.sec).toBe(4500);
    expect(s.toasts[0].key).toBe('toastCorrupt');
  });

  it('a save from the earlier version (investment/news) still loads, minus those parts', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schema: 1,
        lang: 'ko',
        grade: 6,
        lastSec: 3300,
        timer: { running: false, anchorWallMs: null, anchorRemainingMs: 3_300_000 },
        notices: [
          { uid: 'a', kind: 'roundDraw', round: 1, atSec: 3300, skipped: false },
          { uid: 'b', kind: 'news', newsId: 'cocoaHarvest', atSec: 2400, skipped: false },
          { uid: 'c', kind: 'phase', phase: 'market', atSec: 3900, skipped: true },
        ],
        activeNews: [{ uid: 'x', newsId: 'cheeseShortage', seq: 1, activatedAtSec: 1500, expiresAtSec: null }],
        rounds: [{ mode: 'index' }],
        draws: [],
        awards: { master: 'A', investor: 'B', merchant: 'C', negotiator: 'D' },
        log: [{ uid: 'l', kind: 'news', newsId: 'cocoaHarvest', atSec: 2400 }],
      }),
    );
    const s = make(storage).getState();
    expect(s.lang).toBe('ko');
    expect(s.sec).toBe(3300);
    expect(s.notices.map((n) => n.uid)).toEqual(['c']);
    expect(s.awards).toEqual({ master: 'A', merchant: 'C', negotiator: 'D' });
    expect(s.log).toEqual([]);
  });

  it('reset keeps language/grade/mute/size but clears the game', () => {
    const store = make();
    store.getState().setLang('ko');
    store.getState().setPriceMode('susu', 'sale');
    store.getState().jumpTo(900);
    store.getState().resetGame();
    const s = store.getState();
    expect(s.lang).toBe('ko');
    expect(s.sec).toBe(4500);
    expect(s.notices).toHaveLength(0);
    expect(s.manualPrices.susu).toBe('normal');
  });
});

describe('game store — screens', () => {
  it('starts on the market and switches between the two screens', () => {
    const st = make();
    expect(st.getState().screen).toBe('market');
    st.getState().setScreen('craft');
    expect(st.getState().screen).toBe('craft');
  });

  it('the market-open card button goes to the market screen', () => {
    const st = make();
    st.getState().setScreen('craft');
    st.getState().jumpTo(3900);
    const n = st.getState().notices[0];
    st.getState().setScreen('market');
    st.getState().acknowledgeNotice(n.uid);
    expect(st.getState().screen).toBe('market');
    expect(st.getState().notices).toHaveLength(0);
  });
});

describe('game store — content size', () => {
  it('steps through the size levels, stops at both ends, and survives a reset', () => {
    const st = make();
    expect(st.getState().uiScale).toBe(1);
    expect(st.getState().stepScale(-1)).toBe(true);
    expect(st.getState().stepScale(-1)).toBe(false);
    expect(st.getState().uiScale).toBe(0.9);
    for (let i = 0; i < 4; i++) st.getState().stepScale(1);
    expect(st.getState().uiScale).toBe(1.5);
    expect(st.getState().stepScale(1)).toBe(false);
    st.getState().resetGame();
    expect(st.getState().uiScale).toBe(1.5);
  });

  it('caps each screen where it still fits', () => {
    expect(contentZoom('market', 1)).toBe(1);
    expect(contentZoom('market', 0.9)).toBe(0.9);
    expect(contentZoom('market', 1.5)).toBe(ZOOM_MAX.market);
    expect(contentZoom('craft', 1.5)).toBe(ZOOM_MAX.craft);
  });
});
