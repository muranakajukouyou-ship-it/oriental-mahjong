/**
 * Versioned storage schema and cloud-ready storage adapter interface
 * for ORIENTAL MAHJONG.
 */

export const SAVE_DATA_VERSION = 3 as const;

export type DifficultyLevel = 'beginner' | 'standard' | 'master';

export interface PlayerSettings {
  /** 表示名（サロン会員名） */
  playerName: string;
  /** 想定対局難易度 */
  difficulty: DifficultyLevel;
  /** 初心者サポート（待ち牌・ガイド補助） */
  beginnerSupport: boolean;
  /** 効果音・打牌音 */
  soundEnabled: boolean;
  /** 牌名・読みのツールチップ補助 */
  tileAssist: boolean;
}

/**
 * 対局の自動セーブ・中断再開用スロット型。
 */
export interface SavedMatchState {
  matchId: string;
  mode: 'tonpuu' | 'hanchan' | 'practice';
  roundLabel: string;
  turnCount: number;
  playerScore?: number;
  savedAt: string;
  /** 対局ロジック側の純粋状態スナップショット（JSONシリアライズ済み GameState） */
  engineSnapshot: Record<string, unknown> | null;
}

export interface MatchStandingRecord {
  rank: 1 | 2 | 3 | 4;
  name: string;
  isHuman: boolean;
  styleLabel: string;
  score: number;
}

/**
 * 対局終了時に保存する戦績レコード。
 */
export interface MatchRecord {
  matchId: string;
  mode: 'tonpuu' | 'hanchan';
  difficulty: DifficultyLevel;
  playedAt: string;
  humanRank: 1 | 2 | 3 | 4;
  humanScore: number;
  roundsPlayed: number;
  standings: MatchStandingRecord[];
}

export type StrategyProblemCategory = 'discard' | 'wait' | 'defense' | 'daily';

export interface StrategyAttemptRecord {
  problemId: string;
  category: StrategyProblemCategory;
  solved: boolean;
  attempts: number;
  lastCorrect: boolean;
  lastAnsweredAt: string;
}

/**
 * 学習（ACADEMY）・戦術問題（STRATEGY）・デイリーチャレンジの進捗と成績。
 */
export interface LearningProgress {
  academyCompletedIds: string[];
  strategyAttempts: Record<string, StrategyAttemptRecord>;
  dailyChallengeCompletedDates: string[];
  totalAnswered: number;
  totalCorrect: number;
}

/**
 * 永続化データのルート構造。
 * マイグレーションに備えて必ず version を保持する。
 */
export interface SalonSaveData {
  version: number;
  updatedAt: string;
  settings: PlayerSettings;
  /** 自動セーブ・中断再開用スロット */
  activeMatchSlot: SavedMatchState | null;
  /** 終了した対局の戦績一覧（新しい順） */
  matchRecords: MatchRecord[];
  /** 学習・問題成績 */
  learningProgress: LearningProgress;
}

/**
 * ダミーデータ型：今日のチャレンジ（Run 1/2 互換用に型を残す）
 */
export interface DummyDailyChallenge {
  readonly isDummy: true;
  id: string;
  title: string;
  subtitle: string;
  categoryLabel: string;
  rewardPoints: number;
  completedCount: number;
  targetCount: number;
}

/**
 * ダミーデータ型：サロンのランク・進捗（Run 1/2 互換用に型を残す）
 */
export interface DummySalonProgress {
  readonly isDummy: true;
  rankTitle: string;
  rankGrade: string;
  salonPoints: number;
  nextRankPoints: number;
  porcelainCollectionCount: number;
  porcelainCollectionTotal: number;
  academyLessonsCleared: number;
  academyLessonsTotal: number;
}

/**
 * 保存処理の抽象インターフェース。
 * localStorage 実装をクラウド保存（API / DB）実装へ差し替えられるよう非同期メソッドで統一する。
 */
export interface SalonStorageAdapter {
  readonly adapterName: string;
  loadAll(): Promise<SalonSaveData>;
  saveSettings(settings: PlayerSettings): Promise<SalonSaveData>;
  saveMatchSlot(slot: SavedMatchState): Promise<SalonSaveData>;
  loadMatchSlot(): Promise<SavedMatchState | null>;
  clearMatchSlot(): Promise<SalonSaveData>;
  finishMatchAndRecord(record: MatchRecord): Promise<SalonSaveData>;
  markAcademyLessonCompleted(lessonId: string): Promise<SalonSaveData>;
  recordStrategyAttempt(
    problemId: string,
    category: StrategyProblemCategory,
    isCorrect: boolean,
    dailyDateKey?: string
  ): Promise<SalonSaveData>;
  resetAll(): Promise<SalonSaveData>;
}
