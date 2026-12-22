import React, { useMemo, useState } from 'react';
import { tileName } from '../../mahjong.ts';
import { ArrowLeftIcon } from '../components/SalonIcons';
import { Tile } from '../components/Tile';
import {
  ALL_STRATEGY_PROBLEMS,
  type DefenseEvaluationResult,
  type DiscardEvaluationResult,
  evaluateDefenseAnswer,
  evaluateDiscardAnswer,
  evaluateWaitAnswer,
  getDailyChallengeForDate,
  getLocalDateKey,
  STRATEGY_DEFENSE_PROBLEMS,
  STRATEGY_DISCARD_PROBLEMS,
  STRATEGY_WAIT_PROBLEMS,
  type StrategyDefenseProblem,
  type StrategyDiscardProblem,
  type StrategyProblem,
  type StrategyWaitProblem,
  type WaitEvaluationResult,
} from '../mahjong/learningData.ts';
import { getTileById } from '../mahjong/tileData.ts';
import { kindToTileDataId } from '../mahjong/wall.ts';
import type { LearningProgress, StrategyProblemCategory } from '../storage';

export type StrategyTab = 'daily' | 'discard' | 'wait' | 'defense';

interface StrategyPageProps {
  initialTab?: StrategyTab;
  learningProgress: LearningProgress;
  tileAssist: boolean;
  onRecordAttempt: (
    problemId: string,
    category: StrategyProblemCategory,
    isCorrect: boolean,
    dailyDateKey?: string
  ) => Promise<void>;
  onBackHome: () => void;
}

const SUIT_SELECTOR_GROUPS: { label: string; kinds: number[] }[] = [
  { label: '萬子', kinds: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
  { label: '筒子', kinds: [9, 10, 11, 12, 13, 14, 15, 16, 17] },
  { label: '索子', kinds: [18, 19, 20, 21, 22, 23, 24, 25, 26] },
  { label: '字牌', kinds: [27, 28, 29, 30, 31, 32, 33] },
];

export const StrategyPage: React.FC<StrategyPageProps> = ({
  initialTab = 'daily',
  learningProgress,
  tileAssist,
  onRecordAttempt,
  onBackHome,
}) => {
  const [activeTab, setActiveTab] = useState<StrategyTab>(initialTab);
  const [discardIndex, setDiscardIndex] = useState(0);
  const [waitIndex, setWaitIndex] = useState(0);
  const [defenseIndex, setDefenseIndex] = useState(0);

  const [selectedKind, setSelectedKind] = useState<number | null>(null);
  const [selectedWaitKinds, setSelectedWaitKinds] = useState<number[]>([]);
  const [showHint, setShowHint] = useState(false);

  const [discardFeedback, setDiscardFeedback] =
    useState<DiscardEvaluationResult | null>(null);
  const [waitFeedback, setWaitFeedback] = useState<WaitEvaluationResult | null>(
    null
  );
  const [defenseFeedback, setDefenseFeedback] =
    useState<DefenseEvaluationResult | null>(null);

  const todayKey = useMemo(() => getLocalDateKey(), []);
  const dailyChallenge = useMemo(
    () => getDailyChallengeForDate(todayKey),
    [todayKey]
  );
  const isDailyDone =
    learningProgress.dailyChallengeCompletedDates.includes(todayKey);

  const currentProblem: StrategyProblem = useMemo(() => {
    if (activeTab === 'daily') return dailyChallenge.problem;
    if (activeTab === 'discard') return STRATEGY_DISCARD_PROBLEMS[discardIndex];
    if (activeTab === 'wait') return STRATEGY_WAIT_PROBLEMS[waitIndex];
    return STRATEGY_DEFENSE_PROBLEMS[defenseIndex];
  }, [activeTab, dailyChallenge.problem, discardIndex, waitIndex, defenseIndex]);

  const resetInteraction = () => {
    setSelectedKind(null);
    setSelectedWaitKinds([]);
    setShowHint(false);
    setDiscardFeedback(null);
    setWaitFeedback(null);
    setDefenseFeedback(null);
  };

  const handleTabChange = (tab: StrategyTab) => {
    setActiveTab(tab);
    resetInteraction();
  };

  const solvedProblemsCount = ALL_STRATEGY_PROBLEMS.filter(
    (p) => learningProgress.strategyAttempts[p.id]?.solved
  ).length;
  const accuracyPct =
    learningProgress.totalAnswered > 0
      ? Math.round(
          (learningProgress.totalCorrect / learningProgress.totalAnswered) * 100
        )
      : 0;

  const handleAnswerDiscard = async (prob: StrategyDiscardProblem) => {
    if (selectedKind === null) return;
    const res = evaluateDiscardAnswer(prob, selectedKind);
    setDiscardFeedback(res);
    await onRecordAttempt(
      prob.id,
      activeTab === 'daily' ? 'daily' : 'discard',
      res.isCorrect,
      activeTab === 'daily' ? todayKey : undefined
    );
  };

  const handleAnswerWait = async (prob: StrategyWaitProblem) => {
    if (selectedWaitKinds.length === 0) return;
    const res = evaluateWaitAnswer(prob, selectedWaitKinds);
    setWaitFeedback(res);
    await onRecordAttempt(
      prob.id,
      activeTab === 'daily' ? 'daily' : 'wait',
      res.isCorrect,
      activeTab === 'daily' ? todayKey : undefined
    );
  };

  const handleAnswerDefense = async (prob: StrategyDefenseProblem) => {
    if (selectedKind === null) return;
    const res = evaluateDefenseAnswer(prob, selectedKind);
    setDefenseFeedback(res);
    await onRecordAttempt(
      prob.id,
      activeTab === 'daily' ? 'daily' : 'defense',
      res.isCorrect,
      activeTab === 'daily' ? todayKey : undefined
    );
  };

  const toggleWaitKind = (kind: number) => {
    setSelectedWaitKinds((prev) =>
      prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind]
    );
  };

  const listForSubtab =
    activeTab === 'discard'
      ? STRATEGY_DISCARD_PROBLEMS
      : activeTab === 'wait'
        ? STRATEGY_WAIT_PROBLEMS
        : activeTab === 'defense'
          ? STRATEGY_DEFENSE_PROBLEMS
          : [];

  const currentIdxInList =
    activeTab === 'discard'
      ? discardIndex
      : activeTab === 'wait'
        ? waitIndex
        : defenseIndex;

  const setListIndex = (idx: number) => {
    if (activeTab === 'discard') setDiscardIndex(idx);
    else if (activeTab === 'wait') setWaitIndex(idx);
    else if (activeTab === 'defense') setDefenseIndex(idx);
    resetInteraction();
  };

  const attemptStats = learningProgress.strategyAttempts[currentProblem.id];

  return (
    <div className="om-strategy-page">
      <div className="om-page-topbar">
        <button
          type="button"
          className="om-btn om-btn--secondary"
          onClick={onBackHome}
        >
          <ArrowLeftIcon className="om-btn-icon" />
          エントランスへ戻る
        </button>
        <div className="om-page-heading">
          <p className="om-eyebrow">STUDY ROOM</p>
          <h1 className="om-page-title">
            STRATEGY — <span className="om-nowrap">戦術研究室</span>
          </h1>
        </div>
      </div>

      {/* 成績サマリー＆カテゴリタブ */}
      <section className="om-panel om-strategy-bar" aria-label="問題カテゴリーと成績">
        <div className="om-control-row">
          <div className="om-filter-tabs" role="tablist" aria-label="問題種別">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'daily'}
              className={`om-tab-btn ${activeTab === 'daily' ? 'is-active' : ''}`}
              onClick={() => handleTabChange('daily')}
            >
              デイリーチャレンジ（{todayKey}）
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'discard'}
              className={`om-tab-btn ${activeTab === 'discard' ? 'is-active' : ''}`}
              onClick={() => handleTabChange('discard')}
            >
              何切る（{STRATEGY_DISCARD_PROBLEMS.length}）
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'wait'}
              className={`om-tab-btn ${activeTab === 'wait' ? 'is-active' : ''}`}
              onClick={() => handleTabChange('wait')}
            >
              待ち牌（{STRATEGY_WAIT_PROBLEMS.length}）
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'defense'}
              className={`om-tab-btn ${activeTab === 'defense' ? 'is-active' : ''}`}
              onClick={() => handleTabChange('defense')}
            >
              安全牌（{STRATEGY_DEFENSE_PROBLEMS.length}）
            </button>
          </div>

          <div className="om-member-pills">
            <span className="om-pill">
              クリア問題: {solvedProblemsCount} / {ALL_STRATEGY_PROBLEMS.length}
            </span>
            <span className="om-pill">
              正答率: {accuracyPct}%（{learningProgress.totalCorrect}/
              {learningProgress.totalAnswered}）
            </span>
            <span className={`om-pill ${isDailyDone ? 'om-pill--active' : ''}`}>
              本日デイリー: {isDailyDone ? '達成済み' : '未挑戦'}
            </span>
          </div>
        </div>

        {/* 問題番号切替 */}
        {listForSubtab.length > 0 && (
          <div className="om-problem-pills">
            {listForSubtab.map((prob, idx) => {
              const solved = learningProgress.strategyAttempts[prob.id]?.solved;
              return (
                <button
                  key={prob.id}
                  type="button"
                  className={`om-chip-btn ${
                    currentIdxInList === idx ? 'is-active' : ''
                  }`}
                  onClick={() => setListIndex(idx)}
                >
                  第{idx + 1}問 {solved ? '✓' : ''}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 問題カード本体 */}
      <article className="om-panel om-problem-card">
        <div className="om-panel-head">
          <div>
            <p className="om-eyebrow">
              {activeTab === 'daily'
                ? `DAILY CHALLENGE · ${dailyChallenge.dateKey} (${dailyChallenge.categoryLabel})`
                : currentProblem.category === 'discard'
                  ? 'DISCARD EFFICIENCY'
                  : currentProblem.category === 'wait'
                    ? 'WAIT RECOGNITION'
                    : 'DEFENSIVE SAFETY'}
            </p>
            <h2 className="om-panel-title">{currentProblem.title}</h2>
          </div>
          <div className="om-member-pills">
            {attemptStats?.solved && (
              <span className="om-badge om-badge--ok">正解済み</span>
            )}
            {activeTab === 'daily' && isDailyDone && (
              <span className="om-badge om-badge--ok">本日達成済み</span>
            )}
          </div>
        </div>

        <p className="om-problem-situation">{currentProblem.situation}</p>

        {/* 安全牌問題の場況（河・ドラ表示） */}
        {currentProblem.category === 'defense' && (
          <div className="om-defense-context">
            <div className="om-defense-row">
              <span className="om-defense-label">リーチ者の河（捨て牌）:</span>
              <div className="om-river-row">
                {currentProblem.riichiRiverKinds.map((k, idx) => {
                  const def = getTileById(kindToTileDataId(k));
                  return (
                    <Tile
                      key={`rr-${idx}`}
                      tile={def}
                      size="river"
                      riichi={idx === currentProblem.riichiRiverKinds.length - 1}
                      title={
                        def && tileAssist
                          ? `${def.name}（${def.reading}）`
                          : def?.name
                      }
                    />
                  );
                })}
              </div>
            </div>
            <div className="om-defense-row">
              <span className="om-defense-label">他家の河に見えている牌:</span>
              <div className="om-river-row">
                {currentProblem.otherRiverKinds.map((k, idx) => {
                  const def = getTileById(kindToTileDataId(k));
                  return (
                    <Tile
                      key={`or-${idx}`}
                      tile={def}
                      size="river"
                      title={
                        def && tileAssist
                          ? `${def.name}（${def.reading}）`
                          : def?.name
                      }
                    />
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 手牌表示エリア */}
        <div className="om-felt-tray om-felt-tray--compact">
          <div className="om-felt-tiles">
            {(currentProblem.category === 'wait'
              ? currentProblem.hand13
              : currentProblem.hand14
            ).map((kind, idx) => {
              const def = getTileById(kindToTileDataId(kind));
              const isSelectable = currentProblem.category !== 'wait';
              const isSelected = isSelectable && selectedKind === kind;
              return (
                <Tile
                  key={`${currentProblem.id}-h-${idx}`}
                  tile={def}
                  size="hand"
                  selected={isSelected}
                  onClick={
                    isSelectable ? () => setSelectedKind(kind) : undefined
                  }
                  title={
                    def && tileAssist
                      ? `${def.name}（${def.reading}）`
                      : def?.name
                  }
                />
              );
            })}
          </div>
        </div>

        {/* 待ち牌問題の34種選択グリッド */}
        {currentProblem.category === 'wait' && (
          <div className="om-wait-selector" aria-label="待ち牌を選択">
            <p className="om-wait-selector-note">
              アガれる待ち牌をすべてクリックして選択してください（選択中:{' '}
              {selectedWaitKinds.length > 0
                ? selectedWaitKinds
                    .slice()
                    .sort((a, b) => a - b)
                    .map((k) => tileName(k))
                    .join('・')
                : 'なし'}
              ）
            </p>
            <div className="om-wait-groups">
              {SUIT_SELECTOR_GROUPS.map((grp) => (
                <div key={grp.label} className="om-wait-group-row">
                  <span className="om-wait-group-label">{grp.label}</span>
                  <div className="om-wait-group-tiles">
                    {grp.kinds.map((k) => {
                      const def = getTileById(kindToTileDataId(k));
                      const active = selectedWaitKinds.includes(k);
                      return (
                        <Tile
                          key={`pick-${k}`}
                          tile={def}
                          size="small"
                          selected={active}
                          onClick={() => toggleWaitKind(k)}
                          title={def?.name}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 操作・ヒントボタン */}
        <div className="om-problem-actions">
          {currentProblem.category === 'discard' && (
            <button
              type="button"
              className="om-btn om-btn--primary"
              disabled={selectedKind === null}
              onClick={() => handleAnswerDiscard(currentProblem)}
            >
              {selectedKind !== null
                ? `「${tileName(selectedKind)}」を切って答え合わせ`
                : '手牌から1枚選択してください'}
            </button>
          )}

          {currentProblem.category === 'wait' && (
            <button
              type="button"
              className="om-btn om-btn--primary"
              disabled={selectedWaitKinds.length === 0}
              onClick={() => handleAnswerWait(currentProblem)}
            >
              選択した待ち牌で答え合わせ
            </button>
          )}

          {currentProblem.category === 'defense' && (
            <button
              type="button"
              className="om-btn om-btn--primary"
              disabled={selectedKind === null}
              onClick={() => handleAnswerDefense(currentProblem)}
            >
              {selectedKind !== null
                ? `「${tileName(selectedKind)}」の安全度を答え合わせ`
                : '手牌から1枚選択してください'}
            </button>
          )}

          <button
            type="button"
            className="om-btn om-btn--ghost"
            onClick={() => setShowHint((v) => !v)}
          >
            {showHint ? 'ヒントを隠す' : 'ヒントを見る'}
          </button>

          {listForSubtab.length > 0 && (
            <button
              type="button"
              className="om-btn om-btn--secondary"
              onClick={() =>
                setListIndex((currentIdxInList + 1) % listForSubtab.length)
              }
            >
              次の問題へ →
            </button>
          )}
        </div>

        {showHint && (
          <p className="om-hint-box">ヒント：{currentProblem.hint}</p>
        )}

        {/* 何切るフィードバック */}
        {discardFeedback && (
          <div
            className={`om-feedback-box ${
              discardFeedback.isCorrect ? 'is-correct' : 'is-wrong'
            }`}
            role="status"
          >
            <strong>
              {discardFeedback.isCorrect
                ? '正解！（エンジン最善打牌と一致）'
                : '惜しい！別の選択がより広くなります'}
            </strong>
            <p className="om-feedback-detail">{discardFeedback.explanation}</p>
            <div className="om-feedback-tiles">
              <span>エンジンの最善候補:</span>
              {discardFeedback.bestKinds.map((k) => (
                <Tile
                  key={`best-d-${k}`}
                  tile={getTileById(kindToTileDataId(k))}
                  size="small"
                />
              ))}
            </div>
          </div>
        )}

        {/* 待ち牌フィードバック */}
        {waitFeedback && (
          <div
            className={`om-feedback-box ${
              waitFeedback.isCorrect ? 'is-correct' : 'is-wrong'
            }`}
            role="status"
          >
            <strong>
              {waitFeedback.isCorrect
                ? '正解！（すべての待ち牌を正確に特定）'
                : '不正解 — 正しい待ち牌を確認しましょう'}
            </strong>
            <p className="om-feedback-detail">{waitFeedback.explanation}</p>
            <div className="om-feedback-tiles">
              <span>正解の待ち牌:</span>
              {waitFeedback.engineWaits.map((k) => (
                <Tile
                  key={`best-w-${k}`}
                  tile={getTileById(kindToTileDataId(k))}
                  size="small"
                />
              ))}
            </div>
          </div>
        )}

        {/* 安全牌フィードバック */}
        {defenseFeedback && (
          <div
            className={`om-feedback-box ${
              defenseFeedback.isCorrect ? 'is-correct' : 'is-wrong'
            }`}
            role="status"
          >
            <strong>
              {defenseFeedback.isCorrect
                ? '正解！（守備評価エンジンと一致）'
                : 'より安全な候補があります'}
            </strong>
            <p className="om-feedback-detail">{defenseFeedback.explanation}</p>
            <div className="om-defense-ranking">
              {defenseFeedback.topAssessments.map((item) => (
                <div key={item.kind} className="om-defense-rank-row">
                  <span className="om-pill">
                    {item.tileLabel}（安全度 {item.safetyScore}）
                  </span>
                  <span>{item.reason}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </article>
    </div>
  );
};
