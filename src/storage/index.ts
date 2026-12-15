import { LocalStorageSalonAdapter } from './localStorageAdapter.ts';
import type {
  DummyDailyChallenge,
  DummySalonProgress,
  SalonStorageAdapter,
} from './types.ts';

export * from './types.ts';
export { DEFAULT_PLAYER_SETTINGS, STORAGE_KEY } from './localStorageAdapter.ts';

/**
 * アプリ全体から参照するストレージサービス。
 * 将来クラウド保存へ移行する際は、ここの実装を CloudStorageAdapter へ差し替える。
 */
export const salonStorage: SalonStorageAdapter = new LocalStorageSalonAdapter();

/**
 * 基礎構築フェーズ用のダミー「今日のチャレンジ」データ。
 * 本実装時には日次生成・保存ロジックへ置き換える。
 */
export const DUMMY_DAILY_CHALLENGE: DummyDailyChallenge = {
  isDummy: true,
  id: 'dummy-challenge-001',
  title: '清一色の聴牌を見極める',
  subtitle: '青磁の間・本日の何切る（基礎フェーズ用ダミー表示）',
  categoryLabel: 'ACADEMY / STRATEGY',
  rewardPoints: 120,
  completedCount: 1,
  targetCount: 3,
};

/**
 * 基礎構築フェーズ用のダミー「ランク・進捗」データ。
 * 本実装時には実績・対局戦績から算出する。
 */
export const DUMMY_SALON_PROGRESS: DummySalonProgress = {
  isDummy: true,
  rankTitle: 'Porcelain Fellow',
  rankGrade: '三級・サロン正会員',
  salonPoints: 680,
  nextRankPoints: 1000,
  porcelainCollectionCount: 38,
  porcelainCollectionTotal: 38,
  academyLessonsCleared: 2,
  academyLessonsTotal: 12,
};
