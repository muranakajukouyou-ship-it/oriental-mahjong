import React, { useEffect, useState } from 'react';
import {
  DEFAULT_PLAYER_SETTINGS,
  DifficultyLevel,
  PlayerSettings,
  SAVE_DATA_VERSION,
} from '../storage';

interface SettingsModalProps {
  isOpen: boolean;
  settings: PlayerSettings;
  updatedAt: string;
  adapterName: string;
  onSave: (next: PlayerSettings) => Promise<void>;
  onReset: () => Promise<void>;
  onClose: () => void;
}

const DIFFICULTY_OPTIONS: { value: DifficultyLevel; label: string; note: string }[] = [
  { value: 'beginner', label: '初級', note: '穏やかな卓風・基礎重視' },
  { value: 'standard', label: '中級', note: '均衡の取れた実戦卓' },
  { value: 'master', label: '上級', note: '手強い読み合い・高難度' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  updatedAt,
  adapterName,
  onSave,
  onReset,
  onClose,
}) => {
  const [draft, setDraft] = useState<PlayerSettings>(settings);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
      setStatusMessage('');
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const normalized: PlayerSettings = {
        ...draft,
        playerName: draft.playerName.trim() || DEFAULT_PLAYER_SETTINGS.playerName,
      };
      await onSave(normalized);
      setDraft(normalized);
      setStatusMessage('会員設定を保存しました。再読み込み後も保持されます。');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    setIsSaving(true);
    try {
      await onReset();
      setStatusMessage('初期設定へ戻しました。');
    } finally {
      setIsSaving(false);
    }
  };

  const formattedTime = updatedAt
    ? new Date(updatedAt).toLocaleString('ja-JP')
    : '未保存';

  return (
    <div
      className="om-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="salon-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="om-modal-card">
        <div className="om-modal-header">
          <div>
            <p className="om-eyebrow">SALON MEMBERSHIP</p>
            <h2 id="salon-settings-title" className="om-modal-title">
              会員設定・プリファレンス
            </h2>
          </div>
          <button
            type="button"
            className="om-btn om-btn--ghost"
            onClick={onClose}
            aria-label="設定を閉じる"
          >
            閉じる
          </button>
        </div>

        <form className="om-settings-form" onSubmit={handleSubmit}>
          <div className="om-field">
            <label htmlFor="om-player-name" className="om-field-label">
              会員名（プレイヤー名）
            </label>
            <input
              id="om-player-name"
              type="text"
              maxLength={28}
              className="om-input"
              value={draft.playerName}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, playerName: e.target.value }))
              }
              placeholder="例：Lady Eleanor"
            />
            <span className="om-field-help">
              サロンのエントランスや今後の対局卓に表示されます。
            </span>
          </div>

          <div className="om-field">
            <span className="om-field-label">想定対局難易度</span>
            <div className="om-segment-group" role="radiogroup" aria-label="想定対局難易度">
              {DIFFICULTY_OPTIONS.map((opt) => {
                const active = draft.difficulty === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`om-segment-btn ${active ? 'is-active' : ''}`}
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, difficulty: opt.value }))
                    }
                  >
                    <span className="om-segment-title">{opt.label}</span>
                    <span className="om-segment-note">{opt.note}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="om-toggle-list">
            <label className="om-toggle-row">
              <div>
                <span className="om-toggle-title">初心者サポート</span>
                <span className="om-toggle-desc">
                  待ち牌ガイド・基本役の案内を表示します（ON/OFF切替）
                </span>
              </div>
              <input
                type="checkbox"
                className="om-checkbox"
                checked={draft.beginnerSupport}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    beginnerSupport: e.target.checked,
                  }))
                }
              />
            </label>

            <label className="om-toggle-row">
              <div>
                <span className="om-toggle-title">牌の読み・解説ツールチップ</span>
                <span className="om-toggle-desc">
                  牌にカーソルを合わせた際に名称と読みを表示します
                </span>
              </div>
              <input
                type="checkbox"
                className="om-checkbox"
                checked={draft.tileAssist}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    tileAssist: e.target.checked,
                  }))
                }
              />
            </label>

            <label className="om-toggle-row">
              <div>
                <span className="om-toggle-title">効果音・打牌音</span>
                <span className="om-toggle-desc">
                  磁器牌の澄んだ打牌音（次フェーズの対局実装時に有効）
                </span>
              </div>
              <input
                type="checkbox"
                className="om-checkbox"
                checked={draft.soundEnabled}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    soundEnabled: e.target.checked,
                  }))
                }
              />
            </label>
          </div>

          {statusMessage && (
            <p className="om-save-notice" role="status">
              {statusMessage}
            </p>
          )}

          <div className="om-modal-footer">
            <div className="om-storage-meta">
              <span>保存先: {adapterName}</span>
              <span>スキーマ v{SAVE_DATA_VERSION}</span>
              <span>最終更新: {formattedTime}</span>
            </div>
            <div className="om-modal-actions">
              <button
                type="button"
                className="om-btn om-btn--ghost"
                onClick={handleReset}
                disabled={isSaving}
              >
                初期値に戻す
              </button>
              <button
                type="submit"
                className="om-btn om-btn--primary"
                disabled={isSaving}
              >
                {isSaving ? '保存中…' : '設定を保存する'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
