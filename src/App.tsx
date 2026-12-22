import React, { useCallback, useEffect, useState } from 'react';
import { SalonCrestIcon, SettingsIcon } from './components/SalonIcons';
import { SettingsModal } from './components/SettingsModal';
import { formatRoundLabel, type GameState } from './mahjong/gameEngine.ts';
import { AcademyPage } from './pages/AcademyPage';
import { GalleryPage } from './pages/GalleryPage';
import { HomePage } from './pages/HomePage';
import { PlayRoomPage } from './pages/PlayRoomPage';
import { RecordsPage } from './pages/RecordsPage';
import { RoomPlaceholderPage } from './pages/RoomPlaceholderPage';
import { StrategyPage, type StrategyTab } from './pages/StrategyPage';
import { getRoomById, RoomId } from './rooms/roomConfig';
import {
  DEFAULT_PLAYER_SETTINGS,
  type MatchRecord,
  type PlayerSettings,
  type SalonSaveData,
  salonStorage,
  type SavedMatchState,
  type StrategyProblemCategory,
} from './storage';
import { createInitialLearningProgress } from './storage/localStorageAdapter.ts';

const VALID_ROOMS: RoomId[] = [
  'home',
  'play',
  'academy',
  'strategy',
  'gallery',
  'records',
  'collection',
];

function readRoomFromHash(): RoomId {
  if (typeof window === 'undefined') return 'home';
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  return VALID_ROOMS.includes(raw as RoomId) ? (raw as RoomId) : 'home';
}

export const App: React.FC = () => {
  const [currentRoom, setCurrentRoom] = useState<RoomId>(() => readRoomFromHash());
  const [strategyInitialTab, setStrategyInitialTab] = useState<StrategyTab>('daily');
  const [saveData, setSaveData] = useState<SalonSaveData | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // 初回マウント時に localStorage から保存データを読み込み
  useEffect(() => {
    let active = true;
    salonStorage.loadAll().then((loaded) => {
      if (active) {
        setSaveData(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // ブラウザの戻る／進む（hashchange）に同期
  useEffect(() => {
    const onHashChange = () => {
      setCurrentRoom(readRoomFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = useCallback((room: RoomId) => {
    setCurrentRoom(room);
    const nextHash = room === 'home' ? '#/' : `#/${room}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenDailyChallenge = useCallback(() => {
    setStrategyInitialTab('daily');
    navigateTo('strategy');
  }, [navigateTo]);

  const handleSaveSettings = useCallback(async (nextSettings: PlayerSettings) => {
    const updated = await salonStorage.saveSettings(nextSettings);
    setSaveData(updated);
  }, []);

  const handleResetSettings = useCallback(async () => {
    const updated = await salonStorage.saveSettings({ ...DEFAULT_PLAYER_SETTINGS });
    setSaveData(updated);
  }, []);

  const handlePersistMatch = useCallback(async (state: GameState) => {
    const human = state.players.find((p) => p.isHuman);
    const slot: SavedMatchState = {
      matchId: state.matchId,
      mode: state.mode,
      roundLabel: formatRoundLabel(state.roundIndex, state.honba),
      turnCount: state.turnCount,
      playerScore: human?.score,
      savedAt: new Date().toISOString(),
      engineSnapshot: JSON.parse(JSON.stringify(state)) as Record<string, unknown>,
    };
    const updated = await salonStorage.saveMatchSlot(slot);
    setSaveData(updated);
  }, []);

  const handleCompleteMatch = useCallback(async (record: MatchRecord) => {
    const updated = await salonStorage.finishMatchAndRecord(record);
    setSaveData(updated);
  }, []);

  const handleDiscardSavedSlot = useCallback(async () => {
    const updated = await salonStorage.clearMatchSlot();
    setSaveData(updated);
  }, []);

  const handleMarkAcademyCompleted = useCallback(async (lessonId: string) => {
    const updated = await salonStorage.markAcademyLessonCompleted(lessonId);
    setSaveData(updated);
  }, []);

  const handleRecordStrategyAttempt = useCallback(
    async (
      problemId: string,
      category: StrategyProblemCategory,
      isCorrect: boolean,
      dailyDateKey?: string
    ) => {
      const updated = await salonStorage.recordStrategyAttempt(
        problemId,
        category,
        isCorrect,
        dailyDateKey
      );
      setSaveData(updated);
    },
    []
  );

  const settings = saveData?.settings ?? DEFAULT_PLAYER_SETTINGS;
  const learningProgress =
    saveData?.learningProgress ?? createInitialLearningProgress();
  const activeRoomInfo = currentRoom !== 'home' ? getRoomById(currentRoom) : undefined;

  return (
    <div className="om-app-shell">
      {/* サロン上部ヘッダー */}
      <header className="om-header">
        <div className="om-header-inner">
          <button
            type="button"
            className="om-brand-btn"
            onClick={() => navigateTo('home')}
            aria-label="ORIENTAL MAHJONG エントランスへ戻る"
          >
            <SalonCrestIcon className="om-brand-crest" />
            <span className="om-brand-text">
              <span className="om-brand-title">ORIENTAL MAHJONG</span>
              <span className="om-brand-sub">Private Porcelain Salon</span>
            </span>
          </button>

          <nav className="om-header-nav" aria-label="主要ナビゲーション">
            <button
              type="button"
              className={`om-nav-link ${currentRoom === 'home' ? 'is-active' : ''}`}
              onClick={() => navigateTo('home')}
            >
              ENTRANCE
            </button>
            <button
              type="button"
              className={`om-nav-link ${currentRoom === 'play' ? 'is-active' : ''}`}
              onClick={() => navigateTo('play')}
            >
              PLAY ROOM
            </button>
            <button
              type="button"
              className={`om-nav-link ${currentRoom === 'academy' ? 'is-active' : ''}`}
              onClick={() => navigateTo('academy')}
            >
              ACADEMY
            </button>
            <button
              type="button"
              className={`om-nav-link ${currentRoom === 'strategy' ? 'is-active' : ''}`}
              onClick={() => {
                setStrategyInitialTab('daily');
                navigateTo('strategy');
              }}
            >
              STRATEGY
            </button>
            <button
              type="button"
              className={`om-nav-link ${currentRoom === 'gallery' ? 'is-active' : ''}`}
              onClick={() => navigateTo('gallery')}
            >
              GALLERY
            </button>
            <button
              type="button"
              className={`om-nav-link ${currentRoom === 'records' ? 'is-active' : ''}`}
              onClick={() => navigateTo('records')}
            >
              RECORDS
            </button>
          </nav>

          <div className="om-header-member">
            <span className="om-header-player" title="現在のサロン会員名">
              {settings.playerName}
            </span>
            <button
              type="button"
              className="om-btn om-btn--outline om-btn--sm"
              onClick={() => setIsSettingsOpen(true)}
            >
              <SettingsIcon className="om-btn-icon" />
              会員設定
            </button>
          </div>
        </div>
      </header>

      {/* メインコンテンツ */}
      <main className="om-main">
        {saveData === null ? (
          <div className="om-panel" style={{ textAlign: 'center' }}>
            <p className="om-panel-text">サロンの記録を読み込んでおります…</p>
          </div>
        ) : (
          <>
            {currentRoom === 'home' && (
              <HomePage
                settings={settings}
                learningProgress={learningProgress}
                savedMatchSlot={saveData.activeMatchSlot}
                matchRecordsCount={saveData.matchRecords.length}
                onNavigate={navigateTo}
                onOpenDailyChallenge={handleOpenDailyChallenge}
                onOpenSettings={() => setIsSettingsOpen(true)}
              />
            )}

            {currentRoom === 'play' && (
              <PlayRoomPage
                settings={settings}
                savedMatchSlot={saveData.activeMatchSlot}
                onPersistMatch={handlePersistMatch}
                onCompleteMatch={handleCompleteMatch}
                onDiscardSavedSlot={handleDiscardSavedSlot}
                onBackHome={() => navigateTo('home')}
                onOpenRecords={() => navigateTo('records')}
                onOpenSettings={() => setIsSettingsOpen(true)}
              />
            )}

            {currentRoom === 'academy' && (
              <AcademyPage
                learningProgress={learningProgress}
                tileAssist={settings.tileAssist}
                onMarkCompleted={handleMarkAcademyCompleted}
                onBackHome={() => navigateTo('home')}
              />
            )}

            {currentRoom === 'strategy' && (
              <StrategyPage
                initialTab={strategyInitialTab}
                learningProgress={learningProgress}
                tileAssist={settings.tileAssist}
                onRecordAttempt={handleRecordStrategyAttempt}
                onBackHome={() => navigateTo('home')}
              />
            )}

            {currentRoom === 'gallery' && (
              <GalleryPage
                tileAssist={settings.tileAssist}
                onBackHome={() => navigateTo('home')}
              />
            )}

            {currentRoom === 'records' && (
              <RecordsPage
                records={saveData.matchRecords}
                onBackHome={() => navigateTo('home')}
                onEnterPlayRoom={() => navigateTo('play')}
              />
            )}

            {currentRoom !== 'home' &&
              currentRoom !== 'play' &&
              currentRoom !== 'academy' &&
              currentRoom !== 'strategy' &&
              currentRoom !== 'gallery' &&
              currentRoom !== 'records' &&
              activeRoomInfo && (
                <RoomPlaceholderPage
                  room={activeRoomInfo}
                  onBackHome={() => navigateTo('home')}
                  onOpenSettings={() => setIsSettingsOpen(true)}
                />
              )}
          </>
        )}
      </main>

      {/* フッター */}
      <footer className="om-footer">
        <div className="om-footer-inner">
          <span>ORIENTAL MAHJONG — 美しき牌と、知性を愉しむプライベートサロン。</span>
          <span>Salon Complete · Save Schema v{saveData?.version ?? 3}</span>
        </div>
      </footer>

      {/* 会員設定モーダル */}
      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        updatedAt={saveData?.updatedAt ?? ''}
        adapterName={salonStorage.adapterName}
        onSave={handleSaveSettings}
        onReset={handleResetSettings}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
};

export default App;
