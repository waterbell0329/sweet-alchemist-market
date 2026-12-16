import { formatSec } from '../engine/timerEngine';
import { useGame } from '../store/gameStore';
import { useT } from '../hooks/useT';
import { logBi } from '../utils/eventText';
import { Bi } from './ui';

/** Bottom LIVE strip: the most recent scheduled moments that already happened. */
export function EventTicker() {
  const log = useGame((s) => s.log);
  const { t } = useT();
  const recent = log
    .slice(-6)
    .reverse()
    .map((e) => ({ e, text: logBi(e) }))
    .filter((x) => x.text)
    .slice(0, 4);

  return (
    <footer className="absolute bottom-3 left-4 right-4 flex h-[68px] items-stretch border-4 border-black bg-choco" style={{ boxShadow: '6px 6px 0 #000' }}>
      <div className="flex flex-none items-center gap-2 bg-coral px-4 font-pixel text-[16px] text-cream">
        <span className="h-[12px] w-[12px] bg-cream" aria-hidden /> LIVE
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-6 overflow-hidden px-4" aria-label={t('tickerLog')}>
        {recent.length === 0 ? (
          <Bi k="tickerEmpty" size="sm" px={[18, 13]} inline className="text-cream/60" weight={500} />
        ) : (
          recent.map(({ e, text }, i) => (
            <span key={e.uid} className={`flex min-w-0 items-center gap-2 ${i === 0 ? 'flex-none' : 'truncate opacity-70'}`}>
              <span className="font-pixel text-[12px] text-gold">{formatSec(e.atSec)}</span>
              <Bi text={text!} size="xs" px={[16, 12]} weight={600} inline className="truncate" />
            </span>
          ))
        )}
      </div>
    </footer>
  );
}
