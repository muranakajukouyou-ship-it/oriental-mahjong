import React, { useMemo, useState } from 'react';
import { ArrowLeftIcon } from '../components/SalonIcons';
import { Tile, TileSize } from '../components/Tile';
import {
  ALL_TILES,
  MahjongTileDefinition,
  TILE_BACK_ASSET,
  TILE_GROUPS,
} from '../mahjong/tileData';

interface GalleryPageProps {
  tileAssist: boolean;
  onBackHome: () => void;
}

type GalleryFilter = 'all' | 'manzu' | 'pinzu' | 'souzu' | 'honors' | 'flowers';

const FILTER_TABS: { key: GalleryFilter; label: string }[] = [
  { key: 'all', label: 'すべて（38種＋裏面）' },
  { key: 'manzu', label: '萬子（9）' },
  { key: 'pinzu', label: '筒子（9）' },
  { key: 'souzu', label: '索子（9）' },
  { key: 'honors', label: '字牌（7）' },
  { key: 'flowers', label: '花牌（4）' },
];

export const GalleryPage: React.FC<GalleryPageProps> = ({
  tileAssist,
  onBackHome,
}) => {
  const [filter, setFilter] = useState<GalleryFilter>('all');
  const [tileSize, setTileSize] = useState<TileSize>('hand');
  const [previewSelected, setPreviewSelected] = useState(false);
  const [previewDimmed, setPreviewDimmed] = useState(false);
  const [previewRiichi, setPreviewRiichi] = useState(false);
  const [previewBack, setPreviewBack] = useState(false);
  const [inspectedTile, setInspectedTile] = useState<MahjongTileDefinition>(
    ALL_TILES[0]
  );

  const visibleGroups = useMemo(() => {
    if (filter === 'all') return TILE_GROUPS;
    return TILE_GROUPS.filter((g) => g.key === filter);
  }, [filter]);

  return (
    <div className="om-gallery">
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
          <p className="om-eyebrow">PORCELAIN CONSERVATORY</p>
          <h1 className="om-page-title">
            GALLERY — <span className="om-nowrap">磁器コレクション</span>
          </h1>
        </div>
      </div>

      {/* 選択中の牌インスペクター */}
      <section className="om-panel om-inspector" aria-label="牌の詳細プレビュー">
        <div className="om-inspector-stage">
          <div className="om-felt-tray om-felt-tray--inspector">
            <div className="om-inspector-pair">
              <div className="om-inspector-slot">
                <Tile tile={inspectedTile} size="hand" />
                <span className="om-inspector-sub">通常（手牌）</span>
              </div>
              <div className="om-inspector-slot">
                <Tile tile={inspectedTile} size="hand" selected />
                <span className="om-inspector-sub">選択中</span>
              </div>
              <div className="om-inspector-slot">
                <Tile tile={inspectedTile} size="hand" dimmed />
                <span className="om-inspector-sub">薄表示</span>
              </div>
              <div className="om-inspector-slot">
                <Tile tile={inspectedTile} size="river" riichi />
                <span className="om-inspector-sub">リーチ横（河）</span>
              </div>
              <div className="om-inspector-slot">
                <Tile face="back" size="river" />
                <span className="om-inspector-sub">裏面</span>
              </div>
            </div>
          </div>
        </div>

        <div className="om-inspector-details">
          <div className="om-inspector-badges">
            <span className="om-pill om-pill--active">{inspectedTile.category}</span>
            <span className="om-pill">ID: {inspectedTile.id}</span>
            {inspectedTile.number !== null && (
              <span className="om-pill">数字: {inspectedTile.number}</span>
            )}
          </div>
          <h2 className="om-inspector-name">
            {inspectedTile.name}
            <span className="om-inspector-reading">（{inspectedTile.reading}）</span>
          </h2>
          <p className="om-inspector-motif">{inspectedTile.motifDescription}</p>
          <p className="om-panel-text">{inspectedTile.salonNote}</p>
          <p className="om-asset-path">
            差し替え画像パス: <code>public{inspectedTile.imagePath}</code>
          </p>
        </div>
      </section>

      {/* 一覧表示コントロール */}
      <section className="om-panel om-gallery-controls" aria-label="表示切替コントロール">
        <div className="om-control-row">
          <div className="om-filter-tabs" role="tablist" aria-label="牌の種類フィルター">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={filter === tab.key}
                className={`om-tab-btn ${filter === tab.key ? 'is-active' : ''}`}
                onClick={() => setFilter(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="om-size-tabs" role="group" aria-label="牌サイズ切替">
            {(
              [
                { key: 'hand', label: '手牌用' },
                { key: 'river', label: '河用' },
                { key: 'small', label: '小表示用' },
              ] as const
            ).map((sz) => (
              <button
                key={sz.key}
                type="button"
                className={`om-tab-btn ${tileSize === sz.key ? 'is-active' : ''}`}
                onClick={() => setTileSize(sz.key)}
              >
                {sz.label}
              </button>
            ))}
          </div>
        </div>

        <div className="om-state-toggles">
          <span className="om-state-label">一覧の状態プレビュー:</span>
          <button
            type="button"
            className={`om-chip-btn ${previewSelected ? 'is-active' : ''}`}
            aria-pressed={previewSelected}
            onClick={() => setPreviewSelected((v) => !v)}
          >
            選択中
          </button>
          <button
            type="button"
            className={`om-chip-btn ${previewDimmed ? 'is-active' : ''}`}
            aria-pressed={previewDimmed}
            onClick={() => setPreviewDimmed((v) => !v)}
          >
            薄表示
          </button>
          <button
            type="button"
            className={`om-chip-btn ${previewRiichi ? 'is-active' : ''}`}
            aria-pressed={previewRiichi}
            onClick={() => setPreviewRiichi((v) => !v)}
          >
            リーチ横向き
          </button>
          <button
            type="button"
            className={`om-chip-btn ${previewBack ? 'is-active' : ''}`}
            aria-pressed={previewBack}
            onClick={() => setPreviewBack((v) => !v)}
          >
            裏面表示
          </button>
        </div>
      </section>

      {/* 全牌グループ一覧 */}
      <div className="om-gallery-groups">
        {visibleGroups.map((group) => (
          <section key={group.key} className="om-panel om-tile-group">
            <div className="om-group-header">
              <h3 className="om-group-title">{group.title}</h3>
              <p className="om-group-sub">{group.subtitle}</p>
            </div>
            <div className={`om-tile-grid om-tile-grid--${tileSize}`}>
              {group.tiles.map((tile) => {
                const isInspected = inspectedTile.id === tile.id;
                return (
                  <div
                    key={tile.id}
                    className={`om-gallery-cell ${isInspected ? 'is-inspected' : ''}`}
                  >
                    <Tile
                      tile={tile}
                      face={previewBack ? 'back' : 'front'}
                      size={tileSize}
                      selected={previewSelected || isInspected}
                      dimmed={previewDimmed}
                      riichi={previewRiichi}
                      title={
                        tileAssist
                          ? `${tile.name}（${tile.reading}）— ${tile.motifDescription}`
                          : tile.name
                      }
                      onClick={() => setInspectedTile(tile)}
                    />
                    <span className="om-cell-caption">{tile.name}</span>
                  </div>
                );
              })}
            </div>
          </section>
        ))}

        {/* 裏面専用展示 */}
        <section className="om-panel om-tile-group" aria-label="牌の裏面デザイン">
          <div className="om-group-header">
            <h3 className="om-group-title">TILE BACK — 牌の裏面（3サイズ比較）</h3>
            <p className="om-group-sub">
              {TILE_BACK_ASSET.motifDescription}（画像パス: <code>public{TILE_BACK_ASSET.imagePath}</code>）
            </p>
          </div>
          <div className="om-back-showcase">
            <div className="om-gallery-cell">
              <Tile face="back" size="hand" />
              <span className="om-cell-caption">手牌サイズ</span>
            </div>
            <div className="om-gallery-cell">
              <Tile face="back" size="river" />
              <span className="om-cell-caption">河サイズ</span>
            </div>
            <div className="om-gallery-cell">
              <Tile face="back" size="small" />
              <span className="om-cell-caption">小表示サイズ</span>
            </div>
            <div className="om-gallery-cell">
              <Tile face="back" size="river" riichi />
              <span className="om-cell-caption">横向き（伏せ/リーチ）</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
