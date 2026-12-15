import React from 'react';
import {
  AcademyIcon,
  ArrowLeftIcon,
  CollectionIcon,
  CornerFlourish,
  PlayRoomIcon,
  RecordsIcon,
  StrategyIcon,
} from '../components/SalonIcons';
import { SalonRoomInfo } from '../rooms/roomConfig';

interface RoomPlaceholderPageProps {
  room: SalonRoomInfo;
  onBackHome: () => void;
  onOpenSettings: () => void;
}

function renderLargeEmblem(id: SalonRoomInfo['id']) {
  switch (id) {
    case 'play':
      return <PlayRoomIcon className="om-placeholder-icon" />;
    case 'academy':
      return <AcademyIcon className="om-placeholder-icon" />;
    case 'strategy':
      return <StrategyIcon className="om-placeholder-icon" />;
    case 'records':
      return <RecordsIcon className="om-placeholder-icon" />;
    case 'collection':
      return <CollectionIcon className="om-placeholder-icon" />;
    default:
      return null;
  }
}

export const RoomPlaceholderPage: React.FC<RoomPlaceholderPageProps> = ({
  room,
  onBackHome,
  onOpenSettings,
}) => {
  return (
    <div className="om-placeholder-page">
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
          <p className="om-eyebrow">{room.wingLabel}</p>
          <h1 className="om-page-title">
            {room.englishName} — {room.japaneseName}
          </h1>
        </div>
      </div>

      <section className="om-panel om-placeholder-card">
        <CornerFlourish className="om-flourish om-flourish--tl" />
        <CornerFlourish className="om-flourish om-flourish--tr" />

        <div className="om-placeholder-emblem">{renderLargeEmblem(room.id)}</div>
        <span className="om-badge">PREPARING — 準備中</span>
        <h2 className="om-placeholder-title">{room.japaneseName}は現在設え中です</h2>
        <p className="om-placeholder-lead">{room.placeholderLead}</p>

        <div className="om-placeholder-roadmap">
          <h3 className="om-roadmap-heading">今後の公開予定</h3>
          <ul className="om-roadmap-list">
            {room.plannedFeatures.map((feat) => (
              <li key={feat}>{feat}</li>
            ))}
          </ul>
        </div>

        <div className="om-placeholder-actions">
          <button
            type="button"
            className="om-btn om-btn--primary"
            onClick={onBackHome}
          >
            エントランスへ戻る
          </button>
          {room.id === 'collection' && (
            <button
              type="button"
              className="om-btn om-btn--secondary"
              onClick={onOpenSettings}
            >
              会員設定を開く
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
