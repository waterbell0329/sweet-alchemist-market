import type { ScheduledEvent } from '../data/events';
import { SCHEDULE } from '../data/events';
import { translate, type Lang, type TKey } from '../i18n';
import type { BiText } from '../hooks/useT';
import type { LogEntry } from '../store/types';

const both = (fn: (lang: Lang) => string): BiText => ({ id: fn('id'), ko: fn('ko') });

export const eventName = (lang: Lang, e: ScheduledEvent): string => translate(lang, `ev_phase_${e.payload.phase}` as TKey);

export const nextEventBi = (e: ScheduledEvent): BiText => both((l) => translate(l, 'nextEvent', { event: eventName(l, e) }));

export function logBi(entry: LogEntry): BiText | null {
  const e = SCHEDULE.find((x) => x.id === entry.eventId);
  return e ? both((l) => eventName(l, e)) : null;
}
