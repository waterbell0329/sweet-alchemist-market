# Sweet Alchemist Market — Classroom Command Center

이미 완성되어 동작하는 프로젝트. 처음부터 다시 만들지 말고 이 코드를 기준으로 이어서 작업한다.

**게임 규칙은 `docs/GAME_RULES.md`가 기준 문서다.** 규칙을 설명하거나 바꾸기 전에 먼저 읽고, 규칙을 바꾸면 그 문서도 같이 고친다. 여러 사람(각자의 AI)이 같은 저장소에서 작업하므로 작업 전 `git pull`, 가능하면 브랜치 → PR로 올린다.

## 개요
- 인도네시아 스마랑 초등학교 4학년(22명)·6학년(30명) 대상 75분 오프라인 경제 보드게임의 교실 전광판 SPA
- 앱은 시간(단계 안내)·시세·연출만 담당. 학생별 코인 잔액·레시피 소유는 추적하지 않음 (교사가 실물 확인)
- 2026-12-16 규칙 단순화로 **투자(가챠)와 경제 뉴스는 삭제**, 스타터팩은 1종(금1+은1=6코인, 재료 1장 랜덤, 레시피 0)
- 서버/DB/인터넷 없이 동작, 상태는 localStorage 저장
- 스택: React 18 + TypeScript + Vite 5 + Tailwind 3 + Zustand 5 + lucide-react + canvas-confetti + Vitest, 효과음은 Web Audio 합성

## 상태
- `npm test`: 7개 파일, 50개 테스트 통과
- `npm run build`, `npm run build:single` 성공. `dist-single/index.html`은 file://로도 동작
- 1920×1080 확인 완료: 대시보드(시세·제작 × 5단계 크기 × 3언어), 튜토리얼 8장, 이벤트 카드 4종, 시상식. 콘솔 에러 0
- 미확인: 실제 기기 효과음 청취

## 구조
```
src/
├── data/        gameConfig(시간·학년·스타터팩·레이아웃), recipes, events(단계 4개 일정)
├── engine/      timerEngine, eventScheduler, marketEngine, craftingRules, soundEngine
├── i18n/        ko.ts(키 원본), id.ts(Record<TKey,Entry>로 키 강제), index.ts(translate, 복수형, 누락 감지)
├── store/       gameStore.ts(createGameStore 팩토리 + 싱글톤, applyClock), persistence.ts, types.ts
├── hooks/       useGameClock(200ms), useKeyboardShortcuts, useAudioUnlock, useStageScale, useTeacherActions, useT
├── components/  Header, GameTimer, TimelineBar, SideNav, MarketPanel, MaterialPriceRow, CraftingTree, RecipeCard,
│                NoticeHost, TutorialModal, AwardsScreen, EventTicker, Overlays, ErrorBoundary, ui.tsx
├── utils/       eventText.ts, confetti.ts
└── tests/       timer, scheduler, market, i18n, crafting, store, persistence
```

## 핵심 설계 (깨뜨리지 말 것)
1. **타이머**: `{running, anchorWallMs, anchorRemainingMs}` 앵커 방식(드리프트 없음). 표시 초는 ceil. 범위 0~4500 클램프.
2. **이벤트 스케줄러**: 일정은 단계 4개(65:00 마켓 오픈, 15:00 마지막 교환, 10:00 마감, 00:00 종료)뿐. `findCrossedEvents(prevSec, curSec, executed)`는 하강 교차만 발동. 실행 ID 저장, 재발동 없음. 점프로 건너뛴 순간은 `skipped: true`로 notice 큐에 쌓임.
3. **notice 큐**: NoticeHost는 큐 맨 앞 하나만 표시. [나중에]는 `snoozedNotice` 사용.
4. **가격**: 수동 설정(sale 1 / normal 2 / shortage 4, 기본 재료 6종만) > 기본가. 변화 방향은 `computeTrends`로 ▲▼ 표시.
5. **복원 규칙**: 새로고침 시 항상 일시정지, savedAt 시점의 남은 시간으로 복귀(지나간 시간 진행 안 함). 저장 키 `sweet-alchemist-market:v1`, 타이머 동작 중 1초 단위 저장. 이전 버전 저장(투자·뉴스 필드)은 `sanitize`가 그 부분만 버리고 읽음.
6. **화면**: 1920×1080 `.stage`를 transform scale로 맞춤. 모달은 top 196px 아래(타이머 항상 보이게).
7. **화면 구성**: 왼쪽 세로 메뉴 `SideNav`(시세/제작, 키 1·2, `screen` 상태는 비저장) + 그 오른쪽에 한 화면만 표시. 크기는 `LAYOUT`(gameConfig) 상수.
   **크기 조절**: `uiScale`(저장, 리셋에도 유지) 단계 `UI_SCALES` 0.9/1/1.15/1.3/1.5, 메뉴 하단 −/+ 버튼과 `[` `]` 키. 헤더·메뉴·카드는 고정, 내용 화면만 확대: App이 논리 크기(mainW/z × mainH/z)로 그린 뒤 `transform: scale(z)`. 실제 배율은 `contentZoom(screen, uiScale)` = uiScale을 화면별 상한 `ZOOM_MAX`(시세 1.5, 제작 1.3)로 자름. 제작 화면은 티어 3줄 가로 배치이고 슬롯 크기를 논리 크기에서 계산(`CraftingTree w/h`). 레이아웃 바꾸면 5단계×2화면×3언어 넘침 검사 필요.
8. **이벤트 카드**(`NoticeHost`): 단계 순간마다 화면 중앙에 큰 카드 1장 + 다음 단계 주 버튼(Enter도 같은 동작, `sam:primary` 이벤트). 마켓 오픈[시세 보기]·마지막 교환·마감은 12초 뒤 자동 닫힘(진행 바 표시), 종료[시상식]는 버튼 대기. 점프로 건너뛴 순간은 카드 없이 소비(종료 제외).
9. **튜토리얼**: 규칙 설명 8장(`TUTORIAL_SLIDES`). 슬라이드 수를 바꾸면 이 상수만 고치면 됨(키보드·저장 검증이 참조).
   **규칙 원칙(사용자 지시)**: 학생에게 설명하는 규칙은 원래 제품이 다루는 규칙만. 앱 데이터·기존 문구에 없는 규칙(거래 예절, 시상 기준, 레시피 대여료, 생활 약속 등)을 지어내지 말 것.
10. **줄바꿈**: `index.css`에서 한국어 `word-break: keep-all`, Bi 글자 `text-wrap: balance`, 병기 모드 한국어 보조 글자는 `inline-block`(줄 중간에서 갈라지지 않음). 픽셀 글꼴에는 →가 없으니 화살표는 일반 글꼴 span으로.

## 코딩 규칙 / 함정
- UI 문자열은 `ko.ts`와 `id.ts` 양쪽에 같은 키로 추가 (i18n 테스트가 키·플레이스홀더 일치 검사). JSX 하드코딩 금지.
- 표시는 `<Bi k=... p=... />`. 병기 모드는 인니어 크게, 한국어 작게. 언어별로 다른 파라미터는 `kp`(keyParams).
- `btn-${tone}`, `coin-${kind}`처럼 런타임 생성 클래스는 tailwind.config.js safelist에 등록 (아니면 빌드에서 제거됨).
- React StrictMode 금지 (이펙트가 두 번 실행되면 효과음·폭죽이 겹침).
- 테스트는 `createGameStore({clock, storage, autoSave:false, playSounds:false})`로 스토어 주입.
- 디버그 훅: `window.__samStore`, `window.__i18nMissing`

## 사용자가 정한 해석
- +1분/−1분은 남은 시간 기준 (+1분이면 시계가 늘어남)
- 시상식은 언제든 열 수 있고, 10:00 이후 버튼 강조

## 명령어
`npm install` / `npm run dev` / `npm test` / `npm run build` / `npm run preview` / `npm run build:single`

## 작업 방식
- 시작 전 README.md를 읽고 `npm test` 통과 확인
- 기능을 바꾸면 관련 테스트 추가/수정
- 레이아웃을 바꾸면 1920×1080 넘침 확인 (가능하면 스크린샷)
- 끝나면 `npm run build:single`로 교실용 HTML 재생성
- 답변은 한국어로, 짧고 실용적으로, 표 위주로
