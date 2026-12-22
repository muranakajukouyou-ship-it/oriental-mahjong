import React, { useMemo } from 'react';
import {
  AcademyIcon,
  CollectionIcon,
  CornerFlourish,
  GalleryIcon,
  PlayRoomIcon,
  RecordsIcon,
  StrategyIcon,
} from '../components/SalonIcons';
import { Tile } from '../components/Tile';
import {
  ACADEMY_LESSONS,
  ALL_STRATEGY_PROBLEMS,
  getDailyChallengeForDate,
  getLocalDateKey,
} from '../mahjong/learningData.ts';
import { getTileById } from '../mahjong/tileData';
import { RoomId, SALON_ROOMS, SalonRoomInfo } from '../rooms/roomConfig';
import {
  type LearningProgress,
  type PlayerSettings,
  type SavedMatchState,
} from '../storage';

interface HomePageProps {
  settings: PlayerSettings;
  learningProgress: LearningProgress;
  savedMatchSlot: SavedMatchState | null;
  matchRecordsCount: number;
  onNavigate: (room: RoomId) => void;
  onOpenDailyChallenge: () => void;
  onOpenSettings: () => void;
}

const DIFFICULTY_LABELS: Record<PlayerSettings['difficulty'], string> = {
  beginner: '初級',
  standard: '中級',
  master: '上級',
};

const MODE_LABELS: Record<string, string> = {
  tonpuu: '東風戦',
  hanchan: '半荘戦',
  practice: '練習卓',
};

function renderRoomIcon(id: SalonRoomInfo['id']) {
  switch (id) {
    case 'play':
      return <PlayRoomIcon className="om-room-icon" />;
    case 'academy':
      return <AcademyIcon className="om-room-icon" />;
    case 'strategy':
      return <StrategyIcon className="om-room-icon" />;
    case 'gallery':
      return <GalleryIcon className="om-room-icon" />;
    case 'records':
      return <RecordsIcon className="om-room-icon" />;
    case 'collection':
      return <CollectionIcon className="om-room-icon" />;
  }
}

export const HomePage: React.FC<HomePageProps> = ({
  settings,
  learningProgress,
  savedMatchSlot,
  matchRecordsCount,
  onNavigate,
  onOpenDailyChallenge,
  onOpenSettings,
}) => {
  const heroTiles = [
    getTileById('manzu-1'),
    getTileById('pinzu-1'),
    getTileById('souzu-1'),
    getTileById('honor-east'),
    getTileById('flower-spring'),
  ];

  const todayKey = useMemo(() => getLocalDateKey(), []);
  const dailyChallenge = useMemo(
    () => getDailyChallengeForDate(todayKey),
    [todayKey]
  );
  const isDailySolved =
    learningProgress.dailyChallengeCompletedDates.includes(todayKey);

  const academyCleared = learningProgress.academyCompletedIds.length;
  const academyTotal = ACADEMY_LESSONS.length;
  const strategySolved = ALL_STRATEGY_PROBLEMS.filter(
    (p) => learningProgress.strategyAttempts[p.id]?.solved
  ).length;
  const strategyTotal = ALL_STRATEGY_PROBLEMS.length;

  // 実際の学習・問題・対局実績からサロンPtとランクを算出
  const salonPoints =
    academyCleared * 60 +
    strategySolved * 50 +
    learningProgress.dailyChallengeCompletedDates.length * 120 +
    matchRecordsCount * 100;

  const rankTier =
    salonPoints >= 1500
      ? { en: 'Grand Master of Porcelain', jp: '一級・名誉会員', next: 2500 }
      : salonPoints >= 600
        ? { en: 'Porcelain Fellow', jp: '二級・サロン正会員', next: 1500 }
        : { en: 'Salon Novice', jp: '三級・サロン会員', next: 600 };

  const rankRatio = Math.min(100, Math.round((salonPoints / rankTier.next) * 100));

  return (
    <div className="om-home">
      {/* 洋館エントランス・ヒーロー */}
      <section className="om-entrance-hero" aria-label="サロンエントランス">
        <CornerFlourish className="om-flourish om-flourish--tl" />
        <CornerFlourish className="om-flourish om-flourish--tr" />
        <CornerFlourish className="om-flourish om-flourish--bl" />
        <CornerFlourish className="om-flourish om-flourish--br" />

        <div className="om-entrance-copy">
          <p className="om-eyebrow">PRIVATE ENGLISH-CHINOISERIE SALON</p>
          <h1 className="om-hero-title">ORIENTAL MAHJONG</h1>
          <p className="om-hero-catchphrase">
            美しき牌と、知性を愉しむプライベートサロン。
          </p>
          <div className="om-hero-actions">
            {savedMatchSlot ? (
              <button
                type="button"
                className="om-btn om-btn--win"
                onClick={() => onNavigate('play')}
              >
                続きから再開する（{savedMatchSlot.roundLabel}）
              </button>
            ) : (
              <button
                type="button"
                className="om-btn om-btn--primary"
                onClick={() => onNavigate('play')}
              >
                PLAY ROOM で対局する
              </button>
            )}
            <button
              type="button"
              className="om-btn om-btn--secondary"
              onClick={() => onNavigate('academy')}
            >
              ACADEMY で学ぶ
            </button>
            <button
              type="button"
              className="om-btn om-btn--outline"
              onClick={onOpenSettings}
            >
              会員設定
            </button>
          </div>
        </div>

        {/* 深緑の卓布アクセント上に代表牌を陳列 */}
        <div className="om-entrance-showcase" aria-label="サロンの代表磁器牌">
          <div className="om-felt-tray">
            <div className="om-felt-tiles">
              {heroTiles.map((tile) =>
                tile ? (
                  <Tile key={tile.id} tile={tile} size="river" />
                ) : null
              )}
              <Tile face="back" size="river" />
            </div>
            <p className="om-felt-caption">
              Bone China Porcelain Series —{' '}
              <span className="om-nowrap">虎</span>・
              <span className="om-nowrap">芍薬</span>・
              <span className="om-nowrap">パンダ</span>・
              <span className="om-nowrap">ブルーオニオン</span>・
              <span className="om-nowrap">花牌</span>・
              <span className="om-nowrap">花輪裏</span>
            </p>
          </div>
        </div>
      </section>

      {/* 中断中の対局がある場合の「続きから」案内バナー */}
      {savedMatchSlot && (
        <section className="om-panel om-resume-banner" aria-label="中断中の対局再開">
          <div className="om-resume-info">
            <span className="om-badge om-badge--muted">AUTO SAVED · 中断中</span>
            <h2 className="om-panel-title">
              中断された対局の「続きから」再開できます
            </h2>
            <p className="om-panel-text">
              {MODE_LABELS[savedMatchSlot.mode] ?? '対局'} ／ {savedMatchSlot.roundLabel} ／
              第{savedMatchSlot.turnCount}打
              {typeof savedMatchSlot.playerScore === 'number'
                ? ` ／ 持ち点 ${savedMatchSlot.playerScore.toLocaleString()}点`
                : ''}
              （保存日時: {new Date(savedMatchSlot.savedAt).toLocaleString('ja-JP')}）
            </p>
          </div>
          <button
            type="button"
            className="om-btn om-btn--win"
            onClick={() => onNavigate('play')}
          >
            続きから対局へ戻る →
          </button>
        </section>
      )}

      {/* デイリーチャレンジ（日付決定） & 会員学習・対局進捗 */}
      <section className="om-ledger-grid" aria-label="今日のチャレンジと会員進捗">
        <article className="om-panel om-ledger-card">
          <div className="om-panel-head">
            <div>
              <p className="om-eyebrow">DAILY CHALLENGE · {dailyChallenge.dateKey}</p>
              <h2 className="om-panel-title">今日のチャレンジ</h2>
            </div>
            <span className={`om-badge ${isDailySolved ? 'om-badge--ok' : 'om-badge--muted'}`}>
              {isDailySolved ? '本日達成済み' : dailyChallenge.categoryLabel}
            </span>
          </div>
          <p className="om-challenge-title">{dailyChallenge.problem.title}</p>
          <p className="om-panel-text">{dailyChallenge.problem.situation}</p>
          <div className="om-progress-block">
            <div className="om-progress-meta">
              <span>達成状況: {isDailySolved ? '1 / 1（クリア）' : '0 / 1（未挑戦）'}</span>
              <span>報酬 +{dailyChallenge.rewardPoints} pt</span>
            </div>
            <div className="om-progress-track" aria-hidden="true">
              <div
                className="om-progress-fill om-progress-fill--rose"
                style={{ width: isDailySolved ? '100%' : '0%' }}
              />
            </div>
          </div>
          <div className="om-daily-action-row">
            <button
              type="button"
              className="om-btn om-btn--primary om-btn--sm"
              onClick={onOpenDailyChallenge}
            >
              {isDailySolved ? '今日の問題を復習する →' : '今日のチャレンジに挑戦 →'}
            </button>
          </div>
        </article>

        <article className="om-panel om-ledger-card">
          <div className="om-panel-head">
            <div>
              <p className="om-eyebrow">MEMBER RANK &amp; PROGRESS</p>
              <h2 className="om-panel-title">ランク・学習進捗</h2>
            </div>
            <span className="om-badge">{salonPoints} pt</span>
          </div>

          <div className="om-member-summary">
            <div>
              <span className="om-member-name">{settings.playerName}</span>
              <span className="om-member-rank">
                {rankTier.en}（{rankTier.jp}）
              </span>
            </div>
            <div className="om-member-pills">
              <span className="om-pill">難易度: {DIFFICULTY_LABELS[settings.difficulty]}</span>
              <span className={`om-pill ${settings.beginnerSupport ? 'om-pill--active' : ''}`}>
                初心者サポート: {settings.beginnerSupport ? 'ON' : 'OFF'}
              </span>
            </div>
          </div>

          <div className="om-progress-block">
            <div className="om-progress-meta">
              <span>ACADEMY修了: {academyCleared} / {academyTotal}</span>
              <span>STRATEGY正解: {strategySolved} / {strategyTotal}問</span>
              <span>完了対局: {matchRecordsCount}戦</span>
            </div>
            <div className="om-progress-track" aria-hidden="true">
              <div className="om-progress-fill" style={{ width: `${rankRatio}%` }} />
            </div>
          </div>

          <p className="om-slot-note">
            対局自動セーブ:{' '}
            {savedMatchSlot
              ? `${savedMatchSlot.roundLabel}（${savedMatchSlot.turnCount}打・保存済み）`
              : '中断中の対局はありません'}
          </p>
        </article>
      </section>

      {/* 洋館の6つの部屋 */}
      <section className="om-rooms-section" aria-label="サロンの各部屋">
        <div className="om-section-heading">
          <p className="om-eyebrow">ROOMS OF THE MANOR</p>
          <h2 className="om-section-title">洋館の各室へ</h2>
          <p className="om-section-sub">
            PLAY ROOM で対局を、ACADEMY で基礎と役の理由を、STRATEGY で何切る・待ち・守備を、GALLERY で全牌の意匠をお愉しみいただけます。
          </p>
        </div>

        <div className="om-rooms-grid">
          {SALON_ROOMS.map((room) => (
            <button
              key={room.id}
              type="button"
              className={`om-room-card ${room.isReady ? 'is-open' : ''}`}
              onClick={() => onNavigate(room.id)}
            >
              <div className="om-room-card-top">
                <span className="om-room-emblem">{renderRoomIcon(room.id)}</span>
                <span className={`om-room-status ${room.isReady ? 'is-ready' : ''}`}>
                  {room.id === 'play' && savedMatchSlot
                    ? '続きから再開可'
                    : room.isReady
                      ? '公開中'
                      : '準備中'}
                </span>
              </div>
              <p className="om-room-wing">{room.wingLabel}</p>
              <h3 className="om-room-english">{room.englishName}</h3>
              <p className="om-room-japanese">{room.japaneseName}</p>
              <p className="om-room-desc">{room.description}</p>
              <span className="om-room-enter">
                {room.id === 'play' && savedMatchSlot ? '続きから入る →' : '部屋へ入る →'}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
