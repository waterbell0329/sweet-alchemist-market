import { LAYOUT, contentZoom, phaseFromRemainingSec } from './data/gameConfig';
import { useAudioUnlock } from './hooks/useAudio';
import { useGameClock } from './hooks/useGameClock';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useStageScale } from './hooks/useStageScale';
import { useGame } from './store/gameStore';
import { AwardsScreen } from './components/AwardsScreen';
import { SideNav } from './components/SideNav';
import { CraftingTree } from './components/CraftingTree';
import { EventTicker } from './components/EventTicker';
import { Header } from './components/Header';
import { MarketPanel } from './components/MarketPanel';
import { NoticeHost } from './components/NoticeHost';
import { ConfirmDialog, ShortcutsDialog, ToastHost } from './components/Overlays';
import { TutorialModal } from './components/TutorialModal';

export default function App() {
  useGameClock();
  useKeyboardShortcuts();
  const audio = useAudioUnlock();
  const scale = useStageScale();
  const sec = useGame((s) => s.sec);
  const view = useGame((s) => s.view);
  const lang = useGame((s) => s.lang);
  const screen = useGame((s) => s.screen);
  const uiScale = useGame((s) => s.uiScale);
  const z = contentZoom(screen, uiScale);
  const mainH = 1080 - LAYOUT.top - LAYOUT.bottom;
  const phase = phaseFromRemainingSec(sec);

  return (
    <div className="stage-wrap">
      <div className={`stage ${phase === 3 ? 'phase-lastcall' : ''}`} style={{ transform: `scale(${scale})` }} lang={lang === 'ko' ? 'ko' : 'id'}>
        {phase === 3 && <div className="hazard pointer-events-none absolute inset-x-0 top-0 h-[8px]" aria-hidden />}
        <Header audio={audio} />
        {view === 'dashboard' ? (
          <>
            <SideNav />
            <main className="absolute overflow-hidden" style={{ left: LAYOUT.mainLeft, top: LAYOUT.top, width: LAYOUT.mainW, height: mainH }}>
              {/* Lay out at a smaller logical size, then scale up: everything grows together and still fits. */}
              <div style={{ width: LAYOUT.mainW / z, height: mainH / z, transform: `scale(${z})`, transformOrigin: '0 0' }}>
                {screen === 'market' ? <MarketPanel /> : <CraftingTree w={LAYOUT.mainW / z} h={mainH / z} />}
              </div>
            </main>
            <EventTicker />
          </>
        ) : (
          <AwardsScreen />
        )}
        <TutorialModal />
        <NoticeHost />
        <ShortcutsDialog />
        <ConfirmDialog />
        <ToastHost />
      </div>
    </div>
  );
}
