import { PHASE_AT } from './gameConfig';

/* ---------------- Central schedule: the four moments the board announces ---------------- */

export type PhaseEventKind = 'market' | 'lastCall' | 'closed' | 'end';

export interface ScheduledEvent {
  id: string;
  remainingSeconds: number;
  priority: number;
  type: 'phase';
  payload: { phase: PhaseEventKind };
}

/** Lower number = handled/shown first when events share the same second. */
export const PRIORITY = { phaseCritical: 0, phase: 1 } as const;

export function buildSchedule(): ScheduledEvent[] {
  const events: ScheduledEvent[] = [
    { id: 'phase:market', remainingSeconds: PHASE_AT.market, priority: PRIORITY.phase, type: 'phase', payload: { phase: 'market' } },
    { id: 'phase:lastCall', remainingSeconds: PHASE_AT.lastCall, priority: PRIORITY.phase, type: 'phase', payload: { phase: 'lastCall' } },
    { id: 'phase:closed', remainingSeconds: PHASE_AT.closed, priority: PRIORITY.phaseCritical, type: 'phase', payload: { phase: 'closed' } },
    { id: 'phase:end', remainingSeconds: PHASE_AT.end, priority: PRIORITY.phaseCritical, type: 'phase', payload: { phase: 'end' } },
  ];
  return events.sort((a, b) => b.remainingSeconds - a.remainingSeconds || a.priority - b.priority);
}

export const SCHEDULE: ScheduledEvent[] = buildSchedule();

/** Seconds at which countdown beeps should lead up to (key moments). */
export const BEEP_TARGETS: number[] = Array.from(new Set(SCHEDULE.map((e) => e.remainingSeconds)));
