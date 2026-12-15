import React from 'react';
import { ArrowLeftIcon } from '../components/SalonIcons';
import type { MatchRecord } from '../storage';

interface RecordsPageProps {
  records: MatchRecord[];
  onBackHome: () => void;
  onEnterPlayRoom: () => void;
}

const MODE_LABELS: Record<MatchRecord['mode'], string> = {
  tonpuu: '東風戦',
  hanchan: '半荘戦',
};

const DIFFICULTY_LABELS: Record<MatchRecord['difficulty'], string> = {
  beginner: '初級',
  standard: '中級',
  master: '上級',
};

export const RecordsPage: React.FC<RecordsPageProps> = ({
  records,
  onBackHome,
  onEnterPlayRoom,
}) => {
  const totalMatches = records.length;
  const topFinishes = records.filter((r) => r.humanRank === 1).length;
  const avgRank =
    totalMatches > 0
      ? (records.reduce((sum, r) => sum + r.humanRank, 0) / totalMatches).toFixed(2)
      : '—';
  const bestScore =
    totalMatches > 0
      ? Math.max(...records.map((r) => r.humanScore)).toLocaleString()
      : '—';

  return (
    <div className="om-records-page">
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
          <p className="om-eyebrow">ARCHIVE WING</p>
          <h1 className="om-page-title">
            RECORDS — <span className="om-nowrap">戦績・分析</span>
          </h1>
        </div>
      </div>

      {/* 集計サマリー */}
      <section className="om-panel om-records-summary" aria-label="戦績サマリー">
        <div className="om-stat-grid">
          <div className="om-stat-box">
            <span className="om-stat-label">完了対局数</span>
            <strong className="om-stat-value">{totalMatches} 局戦</strong>
          </div>
          <div className="om-stat-box">
            <span className="om-stat-label">トップ獲得回数</span>
            <strong className="om-stat-value">{topFinishes} 回</strong>
          </div>
          <div className="om-stat-box">
            <span className="om-stat-label">平均順位</span>
            <strong className="om-stat-value">{avgRank} 位</strong>
          </div>
          <div className="om-stat-box">
            <span className="om-stat-label">最高持ち点</span>
            <strong className="om-stat-value">{bestScore} 点</strong>
          </div>
        </div>
      </section>

      {/* 履歴リスト */}
      <section className="om-panel" aria-label="対局履歴">
        <div className="om-panel-head">
          <div>
            <p className="om-eyebrow">MATCH LEDGER</p>
            <h2 className="om-panel-title">対局記録台帳</h2>
          </div>
          <button
            type="button"
            className="om-btn om-btn--primary om-btn--sm"
            onClick={onEnterPlayRoom}
          >
            PLAY ROOM へ
          </button>
        </div>

        {records.length === 0 ? (
          <p className="om-panel-text">
            まだ完了した対局記録はありません。PLAY ROOM で東風戦または半荘戦を終局まで打つと、ここに戦績が記録されます。
          </p>
        ) : (
          <div className="om-records-list">
            {records.map((rec) => (
              <article key={rec.matchId} className="om-record-card">
                <div className="om-record-head">
                  <div className="om-record-meta">
                    <span className={`om-rank-pill om-rank-pill--${rec.humanRank}`}>
                      {rec.humanRank}位
                    </span>
                    <span className="om-pill">{MODE_LABELS[rec.mode]}</span>
                    <span className="om-pill">
                      難易度: {DIFFICULTY_LABELS[rec.difficulty]}
                    </span>
                    <span className="om-record-score">
                      {rec.humanScore.toLocaleString()} 点
                    </span>
                  </div>
                  <span className="om-record-date">
                    {new Date(rec.playedAt).toLocaleString('ja-JP')}
                  </span>
                </div>

                <div className="om-record-standings">
                  {rec.standings.map((st) => (
                    <div
                      key={`${rec.matchId}-${st.rank}`}
                      className={`om-standing-chip ${st.isHuman ? 'is-human' : ''}`}
                    >
                      <span>
                        {st.rank}位 {st.name}（{st.styleLabel}）
                      </span>
                      <strong>{st.score.toLocaleString()}</strong>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
