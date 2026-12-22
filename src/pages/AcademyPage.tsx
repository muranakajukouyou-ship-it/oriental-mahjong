import React, { useMemo, useState } from 'react';
import { ArrowLeftIcon } from '../components/SalonIcons';
import { Tile } from '../components/Tile';
import {
  ACADEMY_LESSONS,
  type AcademyCategory,
  checkAcademyQuizAnswer,
  evaluateAcademyExample,
} from '../mahjong/learningData.ts';
import { getTileById } from '../mahjong/tileData.ts';
import { kindToTileDataId } from '../mahjong/wall.ts';
import type { LearningProgress } from '../storage';

interface AcademyPageProps {
  learningProgress: LearningProgress;
  tileAssist: boolean;
  onMarkCompleted: (lessonId: string) => Promise<void>;
  onBackHome: () => void;
}

type LessonFilter = 'all' | AcademyCategory;

export const AcademyPage: React.FC<AcademyPageProps> = ({
  learningProgress,
  tileAssist,
  onMarkCompleted,
  onBackHome,
}) => {
  const [filter, setFilter] = useState<LessonFilter>('all');
  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    ACADEMY_LESSONS[0].id
  );
  const [selectedQuizValue, setSelectedQuizValue] = useState<string>('');
  const [quizFeedback, setQuizFeedback] = useState<{
    isCorrect: boolean;
    detail: string;
    explanation: string;
  } | null>(null);

  const visibleLessons = useMemo(() => {
    if (filter === 'all') return ACADEMY_LESSONS;
    return ACADEMY_LESSONS.filter((l) => l.category === filter);
  }, [filter]);

  const activeLesson = useMemo(
    () =>
      ACADEMY_LESSONS.find((l) => l.id === selectedLessonId) ?? ACADEMY_LESSONS[0],
    [selectedLessonId]
  );

  const exampleEvaluation = useMemo(
    () => evaluateAcademyExample(activeLesson),
    [activeLesson]
  );

  const completedCount = learningProgress.academyCompletedIds.length;
  const totalLessons = ACADEMY_LESSONS.length;
  const isLessonCompleted = learningProgress.academyCompletedIds.includes(
    activeLesson.id
  );

  const selectLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    setSelectedQuizValue('');
    setQuizFeedback(null);
  };

  const handleSubmitQuiz = async () => {
    if (!selectedQuizValue) return;
    const res = checkAcademyQuizAnswer(activeLesson, selectedQuizValue);
    setQuizFeedback({
      isCorrect: res.isCorrect,
      detail: res.detail,
      explanation: activeLesson.quiz.explanation,
    });
    if (res.isCorrect) {
      await onMarkCompleted(activeLesson.id);
    }
  };

  const activeIdx = ACADEMY_LESSONS.findIndex((l) => l.id === activeLesson.id);
  const nextLesson =
    activeIdx >= 0 && activeIdx + 1 < ACADEMY_LESSONS.length
      ? ACADEMY_LESSONS[activeIdx + 1]
      : null;

  return (
    <div className="om-academy-page">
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
          <p className="om-eyebrow">EAST LIBRARY</p>
          <h1 className="om-page-title">
            ACADEMY — <span className="om-nowrap">麻雀教室</span>
          </h1>
        </div>
      </div>

      {/* 学習進捗バー */}
      <section className="om-panel om-learning-summary" aria-label="学習進捗">
        <div className="om-control-row">
          <div className="om-filter-tabs" role="tablist" aria-label="講座カテゴリー">
            {(
              [
                { key: 'all', label: `すべて（${ACADEMY_LESSONS.length}）` },
                { key: 'rules', label: '基本ルール（3）' },
                { key: 'yaku', label: '主な役（5）' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={filter === tab.key}
                className={`om-tab-btn ${filter === tab.key ? 'is-active' : ''}`}
                onClick={() => {
                  setFilter(tab.key);
                  const first =
                    tab.key === 'all'
                      ? ACADEMY_LESSONS[0]
                      : ACADEMY_LESSONS.find((l) => l.category === tab.key);
                  if (first) selectLesson(first.id);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="om-learning-progress-pill">
            <span className="om-pill om-pill--active">
              修了済みレッスン: {completedCount} / {totalLessons}
            </span>
          </div>
        </div>
      </section>

      <div className="om-academy-layout">
        {/* レッスン目次 */}
        <aside className="om-panel om-lesson-sidebar" aria-label="レッスン一覧">
          <p className="om-eyebrow">CURRICULUM</p>
          <h2 className="om-panel-title">カリキュラム</h2>
          <div className="om-lesson-list">
            {visibleLessons.map((lesson) => {
              const done = learningProgress.academyCompletedIds.includes(lesson.id);
              const active = lesson.id === activeLesson.id;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  className={`om-lesson-item ${active ? 'is-active' : ''}`}
                  onClick={() => selectLesson(lesson.id)}
                >
                  <span className="om-lesson-item-top">
                    <span className="om-lesson-cat">
                      {lesson.category === 'rules' ? 'ルール' : '役'}
                    </span>
                    <span className={`om-lesson-done ${done ? 'is-done' : ''}`}>
                      {done ? '修了' : '未修了'}
                    </span>
                  </span>
                  <strong className="om-lesson-item-title">{lesson.title}</strong>
                </button>
              );
            })}
          </div>
        </aside>

        {/* レッスン本文＋実例＋ミニクイズ */}
        <article className="om-panel om-lesson-detail">
          <div className="om-panel-head">
            <div>
              <p className="om-eyebrow">
                {activeLesson.category === 'rules'
                  ? 'FUNDAMENTAL RULES'
                  : 'ESSENTIAL YAKU'}
              </p>
              <h2 className="om-lesson-heading">{activeLesson.title}</h2>
              <p className="om-lesson-sub">{activeLesson.subtitle}</p>
            </div>
            <span className={`om-badge ${isLessonCompleted ? 'om-badge--ok' : ''}`}>
              {isLessonCompleted ? '修了済み' : '学習中'}
            </span>
          </div>

          <div className="om-why-box">
            <h3 className="om-subhead">なぜこのルール・役になっているのか</h3>
            {activeLesson.whyParagraphs.map((para, idx) => (
              <p key={idx} className="om-why-para">
                {para}
              </p>
            ))}
          </div>

          {/* 実例手牌（エンジン実測） */}
          <div className="om-example-box">
            <h3 className="om-subhead">手牌の実例（麻雀エンジン実測）</h3>
            <div className="om-felt-tray om-felt-tray--compact">
              <div className="om-felt-tiles">
                {activeLesson.exampleHand14.map((kind, idx) => {
                  const def = getTileById(kindToTileDataId(kind));
                  return (
                    <Tile
                      key={`${activeLesson.id}-ex-${idx}`}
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
            <p className="om-panel-text">{activeLesson.exampleNote}</p>
            <div className="om-engine-readout">
              {exampleEvaluation.isValid ? (
                <>
                  <span className="om-pill om-pill--active">
                    エンジン判定: 和了成立
                  </span>
                  {exampleEvaluation.yakus.map((y, i) => (
                    <span key={`${y.id}-${i}`} className="om-yaku-chip">
                      {y.name} {y.isYakuman ? '役満' : `${y.han}翻`}
                    </span>
                  ))}
                  <span className="om-pill">
                    {exampleEvaluation.han}翻 {exampleEvaluation.fu}符 ·{' '}
                    {exampleEvaluation.scoreDisplay}
                  </span>
                </>
              ) : (
                <span className="om-badge om-badge--muted">
                  エンジン判定: 役なしのため和了不可
                </span>
              )}
            </div>
          </div>

          {/* 確認ミニクイズ */}
          <div className="om-quiz-box">
            <h3 className="om-subhead">理解度チェック</h3>
            <p className="om-quiz-prompt">{activeLesson.quiz.prompt}</p>

            <div className="om-felt-tray om-felt-tray--compact">
              <div className="om-felt-tiles">
                {activeLesson.quiz.handKinds.map((kind, idx) => {
                  const def = getTileById(kindToTileDataId(kind));
                  return (
                    <Tile
                      key={`${activeLesson.id}-q-${idx}`}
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

            <div className="om-quiz-choices">
              {(activeLesson.quiz.candidateChoices ?? []).map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  className={`om-quiz-choice-btn ${
                    selectedQuizValue === choice.value ? 'is-selected' : ''
                  }`}
                  onClick={() => setSelectedQuizValue(choice.value)}
                >
                  {choice.label}
                </button>
              ))}
            </div>

            <div className="om-quiz-actions">
              <button
                type="button"
                className="om-btn om-btn--primary"
                disabled={!selectedQuizValue}
                onClick={handleSubmitQuiz}
              >
                答え合わせする
              </button>
              {nextLesson && (
                <button
                  type="button"
                  className="om-btn om-btn--secondary"
                  onClick={() => selectLesson(nextLesson.id)}
                >
                  次のレッスンへ →
                </button>
              )}
            </div>

            {quizFeedback && (
              <div
                className={`om-feedback-box ${
                  quizFeedback.isCorrect ? 'is-correct' : 'is-wrong'
                }`}
                role="status"
              >
                <strong>
                  {quizFeedback.isCorrect
                    ? '正解です！このレッスンを修了として保存しました。'
                    : 'もう一度考えてみましょう。'}
                </strong>
                <p className="om-feedback-detail">{quizFeedback.detail}</p>
                <p className="om-feedback-exp">{quizFeedback.explanation}</p>
              </div>
            )}
          </div>
        </article>
      </div>
    </div>
  );
};
