import { describe, expect, it } from 'vitest';
import { SCHEDULE } from '../data/events';
import { findCrossedEvents, nextUpcomingEvent, shouldBeep } from '../engine/eventScheduler';

const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe('central schedule', () => {
  it('contains exactly the four phase moments', () => {
    expect(SCHEDULE.map((e) => [e.id, e.remainingSeconds])).toEqual([
      ['phase:market', 3900],
      ['phase:lastCall', 900],
      ['phase:closed', 600],
      ['phase:end', 0],
    ]);
  });
});

describe('findCrossedEvents', () => {
  it('fires an event when the clock lands exactly on it', () => {
    expect(ids(findCrossedEvents(SCHEDULE, 3901, 3900, []))).toEqual(['phase:market']);
  });

  it('does not fire before the moment', () => {
    expect(findCrossedEvents(SCHEDULE, 3902, 3901, [])).toEqual([]);
  });

  it('never fires while time is unchanged (paused) or moving backwards', () => {
    expect(findCrossedEvents(SCHEDULE, 3900, 3900, [])).toEqual([]);
    expect(findCrossedEvents(SCHEDULE, 3800, 3960, [])).toEqual([]);
  });

  it('does not re-fire executed events after rewinding and replaying', () => {
    const first = ids(findCrossedEvents(SCHEDULE, 3901, 3899, []));
    expect(first).toEqual(['phase:market']);
    expect(findCrossedEvents(SCHEDULE, 3961, 3899, first)).toEqual([]);
  });

  it('a big forward jump returns every skipped event in game order', () => {
    expect(ids(findCrossedEvents(SCHEDULE, 4500, 600, []))).toEqual(['phase:market', 'phase:lastCall', 'phase:closed']);
  });

  it('fires the end event at 00:00', () => {
    expect(ids(findCrossedEvents(SCHEDULE, 1, 0, []))).toEqual(['phase:end']);
  });
});

describe('helpers', () => {
  it('nextUpcomingEvent', () => {
    expect(nextUpcomingEvent(SCHEDULE, 4500)?.id).toBe('phase:market');
    expect(nextUpcomingEvent(SCHEDULE, 3900)?.id).toBe('phase:lastCall');
    expect(nextUpcomingEvent(SCHEDULE, 0)).toBeNull();
  });
  it('beeps 1–5 s before key moments only', () => {
    expect(shouldBeep([3900], 3905)).toBe(true);
    expect(shouldBeep([3900], 3901)).toBe(true);
    expect(shouldBeep([3900], 3900)).toBe(false);
    expect(shouldBeep([3900], 3906)).toBe(false);
  });
});
