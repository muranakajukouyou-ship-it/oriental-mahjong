import {
  type DifficultyLevel,
  type LearningProgress,
  type MatchRecord,
  type PlayerSettings,
  SAVE_DATA_VERSION,
  type SalonSaveData,
  type SalonStorageAdapter,
  type SavedMatchState,
  type StrategyAttemptRecord,
  type StrategyProblemCategory,
} from './types.ts';

export const STORAGE_KEY = 'oriental_mahjong_salon_save';

export const DEFAULT_PLAYER_SETTINGS: PlayerSettings = {
  playerName: 'Guest Member',
  difficulty: 'beginner',
  beginnerSupport: true,
  soundEnabled: true,
  tileAssist: true,
};

export function createInitialLearningProgress(): LearningProgress {
  return {
    academyCompletedIds: [],
    strategyAttempts: {},
    dailyChallengeCompletedDates: [],
    totalAnswered: 0,
    totalCorrect: 0,
  };
}

export function createInitialSaveData(): SalonSaveData {
  return {
    version: SAVE_DATA_VERSION,
    updatedAt: new Date().toISOString(),
    settings: { ...DEFAULT_PLAYER_SETTINGS },
    activeMatchSlot: null,
    matchRecords: [],
    learningProgress: createInitialLearningProgress(),
  };
}

function isDifficulty(value: unknown): value is DifficultyLevel {
  return value === 'beginner' || value === 'standard' || value === 'master';
}

function sanitizeSettings(raw: unknown): PlayerSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PLAYER_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const rawName = typeof obj.playerName === 'string' ? obj.playerName.trim() : '';

  return {
    playerName: rawName.length > 0 ? rawName.slice(0, 28) : DEFAULT_PLAYER_SETTINGS.playerName,
    difficulty: isDifficulty(obj.difficulty) ? obj.difficulty : DEFAULT_PLAYER_SETTINGS.difficulty,
    beginnerSupport:
      typeof obj.beginnerSupport === 'boolean'
        ? obj.beginnerSupport
        : DEFAULT_PLAYER_SETTINGS.beginnerSupport,
    soundEnabled:
      typeof obj.soundEnabled === 'boolean'
        ? obj.soundEnabled
        : DEFAULT_PLAYER_SETTINGS.soundEnabled,
    tileAssist:
      typeof obj.tileAssist === 'boolean' ? obj.tileAssist : DEFAULT_PLAYER_SETTINGS.tileAssist,
  };
}

function sanitizeMatchSlot(raw: unknown): SavedMatchState | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.matchId !== 'string' || typeof obj.savedAt !== 'string') {
    return null;
  }
  const mode =
    obj.mode === 'tonpuu' || obj.mode === 'hanchan' || obj.mode === 'practice'
      ? obj.mode
      : 'practice';

  return {
    matchId: obj.matchId,
    mode,
    roundLabel: typeof obj.roundLabel === 'string' ? obj.roundLabel : '東一局',
    turnCount: typeof obj.turnCount === 'number' ? obj.turnCount : 0,
    playerScore: typeof obj.playerScore === 'number' ? obj.playerScore : undefined,
    savedAt: obj.savedAt,
    engineSnapshot:
      obj.engineSnapshot && typeof obj.engineSnapshot === 'object'
        ? (obj.engineSnapshot as Record<string, unknown>)
        : null,
  };
}

function sanitizeMatchRecords(raw: unknown): MatchRecord[] {
  if (!Array.isArray(raw)) return [];
  const valid: MatchRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.matchId !== 'string' ||
      typeof obj.playedAt !== 'string' ||
      typeof obj.humanScore !== 'number' ||
      !Array.isArray(obj.standings)
    ) {
      continue;
    }
    valid.push({
      matchId: obj.matchId,
      mode: obj.mode === 'hanchan' ? 'hanchan' : 'tonpuu',
      difficulty: isDifficulty(obj.difficulty) ? obj.difficulty : 'standard',
      playedAt: obj.playedAt,
      humanRank:
        obj.humanRank === 1 || obj.humanRank === 2 || obj.humanRank === 3 || obj.humanRank === 4
          ? obj.humanRank
          : 4,
      humanScore: obj.humanScore,
      roundsPlayed: typeof obj.roundsPlayed === 'number' ? obj.roundsPlayed : 1,
      standings: obj.standings as MatchRecord['standings'],
    });
  }
  return valid.slice(0, 50);
}

function isStrategyCategory(val: unknown): val is StrategyProblemCategory {
  return val === 'discard' || val === 'wait' || val === 'defense' || val === 'daily';
}

function sanitizeLearningProgress(raw: unknown): LearningProgress {
  const fallback = createInitialLearningProgress();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const academyCompletedIds = Array.isArray(obj.academyCompletedIds)
    ? [...new Set(obj.academyCompletedIds.filter((id): id is string => typeof id === 'string'))]
    : [];

  const dailyChallengeCompletedDates = Array.isArray(obj.dailyChallengeCompletedDates)
    ? [
        ...new Set(
          obj.dailyChallengeCompletedDates.filter((d): d is string => typeof d === 'string')
        ),
      ]
    : [];

  const strategyAttempts: Record<string, StrategyAttemptRecord> = {};
  if (obj.strategyAttempts && typeof obj.strategyAttempts === 'object') {
    for (const [key, val] of Object.entries(obj.strategyAttempts as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const item = val as Record<string, unknown>;
      if (typeof item.problemId !== 'string') continue;
      strategyAttempts[key] = {
        problemId: item.problemId,
        category: isStrategyCategory(item.category) ? item.category : 'discard',
        solved: Boolean(item.solved),
        attempts: typeof item.attempts === 'number' ? item.attempts : 1,
        lastCorrect: Boolean(item.lastCorrect),
        lastAnsweredAt:
          typeof item.lastAnsweredAt === 'string'
            ? item.lastAnsweredAt
            : new Date().toISOString(),
      };
    }
  }

  return {
    academyCompletedIds,
    strategyAttempts,
    dailyChallengeCompletedDates,
    totalAnswered: typeof obj.totalAnswered === 'number' ? obj.totalAnswered : 0,
    totalCorrect: typeof obj.totalCorrect === 'number' ? obj.totalCorrect : 0,
  };
}

/**
 * バージョン番号に応じたマイグレーション・正規化を行う。
 * v1 / v2 データからの移行でも設定・中断スロット・戦績を損なわない。
 */
export function migrateSaveData(raw: unknown): SalonSaveData {
  if (!raw || typeof raw !== 'object') {
    return createInitialSaveData();
  }
  const parsed = raw as Record<string, unknown>;
  const rawVersion = typeof parsed.version === 'number' ? parsed.version : 0;

  if (rawVersion > SAVE_DATA_VERSION) {
    return {
      version: SAVE_DATA_VERSION,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      settings: sanitizeSettings(parsed.settings),
      activeMatchSlot: sanitizeMatchSlot(parsed.activeMatchSlot),
      matchRecords: sanitizeMatchRecords(parsed.matchRecords),
      learningProgress: sanitizeLearningProgress(parsed.learningProgress),
    };
  }

  return {
    version: SAVE_DATA_VERSION,
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    settings: sanitizeSettings(parsed.settings),
    activeMatchSlot: sanitizeMatchSlot(parsed.activeMatchSlot),
    matchRecords: sanitizeMatchRecords(parsed.matchRecords),
    learningProgress: sanitizeLearningProgress(parsed.learningProgress),
  };
}

/**
 * ブラウザの localStorage を使った保存実装。
 */
export class LocalStorageSalonAdapter implements SalonStorageAdapter {
  public readonly adapterName = 'localStorage';
  private readonly storageKey: string;

  constructor(storageKey: string = STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  private readRaw(): SalonSaveData {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialSaveData();
    }
    try {
      const json = window.localStorage.getItem(this.storageKey);
      if (!json) {
        const initial = createInitialSaveData();
        this.writeRaw(initial);
        return initial;
      }
      const parsed: unknown = JSON.parse(json);
      return migrateSaveData(parsed);
    } catch {
      return createInitialSaveData();
    }
  }

  private writeRaw(data: SalonSaveData): SalonSaveData {
    const nextData: SalonSaveData = {
      ...data,
      version: SAVE_DATA_VERSION,
      updatedAt: new Date().toISOString(),
    };
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(this.storageKey, JSON.stringify(nextData));
    }
    return nextData;
  }

  async loadAll(): Promise<SalonSaveData> {
    return this.readRaw();
  }

  async saveSettings(settings: PlayerSettings): Promise<SalonSaveData> {
    const current = this.readRaw();
    return this.writeRaw({
      ...current,
      settings: sanitizeSettings(settings),
    });
  }

  async saveMatchSlot(slot: SavedMatchState): Promise<SalonSaveData> {
    const current = this.readRaw();
    return this.writeRaw({
      ...current,
      activeMatchSlot: sanitizeMatchSlot(slot),
    });
  }

  async loadMatchSlot(): Promise<SavedMatchState | null> {
    const current = this.readRaw();
    return current.activeMatchSlot;
  }

  async clearMatchSlot(): Promise<SalonSaveData> {
    const current = this.readRaw();
    return this.writeRaw({
      ...current,
      activeMatchSlot: null,
    });
  }

  async finishMatchAndRecord(record: MatchRecord): Promise<SalonSaveData> {
    const current = this.readRaw();
    const filtered = current.matchRecords.filter((r) => r.matchId !== record.matchId);
    return this.writeRaw({
      ...current,
      activeMatchSlot: null,
      matchRecords: [record, ...filtered].slice(0, 50),
    });
  }

  async markAcademyLessonCompleted(lessonId: string): Promise<SalonSaveData> {
    const current = this.readRaw();
    const prev = current.learningProgress;
    const nextIds = prev.academyCompletedIds.includes(lessonId)
      ? prev.academyCompletedIds
      : [...prev.academyCompletedIds, lessonId];

    return this.writeRaw({
      ...current,
      learningProgress: {
        ...prev,
        academyCompletedIds: nextIds,
      },
    });
  }

  async recordStrategyAttempt(
    problemId: string,
    category: StrategyProblemCategory,
    isCorrect: boolean,
    dailyDateKey?: string
  ): Promise<SalonSaveData> {
    const current = this.readRaw();
    const prev = current.learningProgress;
    const existing = prev.strategyAttempts[problemId];

    const updatedAttempt: StrategyAttemptRecord = {
      problemId,
      category,
      solved: Boolean(existing?.solved) || isCorrect,
      attempts: (existing?.attempts ?? 0) + 1,
      lastCorrect: isCorrect,
      lastAnsweredAt: new Date().toISOString(),
    };

    const nextDailyDates =
      isCorrect &&
      dailyDateKey &&
      !prev.dailyChallengeCompletedDates.includes(dailyDateKey)
        ? [...prev.dailyChallengeCompletedDates, dailyDateKey]
        : prev.dailyChallengeCompletedDates;

    return this.writeRaw({
      ...current,
      learningProgress: {
        ...prev,
        strategyAttempts: {
          ...prev.strategyAttempts,
          [problemId]: updatedAttempt,
        },
        dailyChallengeCompletedDates: nextDailyDates,
        totalAnswered: prev.totalAnswered + 1,
        totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
      },
    });
  }

  async resetAll(): Promise<SalonSaveData> {
    return this.writeRaw(createInitialSaveData());
  }
}
