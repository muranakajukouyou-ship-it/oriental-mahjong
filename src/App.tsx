import React, { useCallback, useEffect, useState } from 'react';
import { SalonCrestIcon, SettingsIcon } from './components/SalonIcons';
import { SettingsModal } from './components/SettingsModal';
import { GalleryPage } from './pages/GalleryPage';
import { HomePage } from './pages/HomePage';
import { RoomPlaceholderPage } from './pages/RoomPlaceholderPage';
import { getRoomById, RoomId } from './rooms/roomConfig';
import {
  DEFAULT_PLAYER_SETTINGS,
  DUMMY_DAILY_CHALLENGE,
  DUMMY_SALON_PROGRESS,
  PlayerSettings,
  SalonSaveData,
  salonStorage,
} from './storage';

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

  const handleSaveSettings = useCallback(async (nextSettings: PlayerSettings) => {
    const updated = await salonStorage.saveSettings(nextSettings);
    setSaveData(updated);
  }, []);

  const handleResetSettings = useCallback(async () => {
    const updated = await salonStorage.saveSettings({ ...DEFAULT_PLAYER_SETTINGS });
    setSaveData(updated);
  }, []);

  const settings = saveData?.settings ?? DEFAULT_PLAYER_SETTINGS;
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
              className={`om-nav-link ${currentRoom === 'gallery' ? 'is-active' : ''}`}
              onClick={() => navigateTo('gallery')}
            >
              GALLERY
            </button>
            <button
              type="button"
              className={`om-nav-link ${currentRoom === 'play' ? 'is-active' : ''}`}
              onClick={() => navigateTo('play')}
            >
              PLAY ROOM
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
        {currentRoom === 'home' && (
          <HomePage
            settings={settings}
            dailyChallenge={DUMMY_DAILY_CHALLENGE}
            progress={DUMMY_SALON_PROGRESS}
            savedMatchSlot={saveData?.activeMatchSlot ?? null}
            onNavigate={navigateTo}
            onOpenSettings={() => setIsSettingsOpen(true)}
          />
        )}

        {currentRoom === 'gallery' && (
          <GalleryPage
            tileAssist={settings.tileAssist}
            onBackHome={() => navigateTo('home')}
          />
        )}

        {currentRoom !== 'home' &&
          currentRoom !== 'gallery' &&
          activeRoomInfo && (
            <RoomPlaceholderPage
              room={activeRoomInfo}
              onBackHome={() => navigateTo('home')}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />
          )}
      </main>

      {/* フッター */}
      <footer className="om-footer">
        <div className="om-footer-inner">
          <span>ORIENTAL MAHJONG — 美しき牌と、知性を愉しむプライベートサロン。</span>
          <span>Foundation Phase · Save Schema v{saveData?.version ?? 1}</span>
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
