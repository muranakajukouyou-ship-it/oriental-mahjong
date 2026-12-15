import React from 'react';
import { MahjongTileDefinition, TILE_BACK_ASSET } from '../../mahjong/tileData';
import {
  FlowerPinkPeonySvg,
  HonorBlueOnionSvg,
  Manzu1TigerSvg,
  ManzuNumberSvg,
  Pinzu1PeonySvg,
  PinzuNumberSvg,
  Souzu1PandaSvg,
  SouzuNumberSvg,
  TileBackWreathSvg,
} from './PorcelainMotifs';
import './Tile.css';

export type TileSize = 'hand' | 'river' | 'small';
export type TileFace = 'front' | 'back';

export interface TileProps {
  /** 表示する牌データ。face="back" のときは省略可 */
  tile?: MahjongTileDefinition;
  /** 表・裏 */
  face?: TileFace;
  /** サイズ（手牌用・河用・小表示用） */
  size?: TileSize;
  /** 選択中状態 */
  selected?: boolean;
  /** 薄表示状態 */
  dimmed?: boolean;
  /** リーチ時の横向き表示 */
  riichi?: boolean;
  /** 赤ドラ表示 */
  isRed?: boolean;
  /**
   * 差し替え用PNG画像を有効化する場合に使用（既定はfalse＝ボーンチャイナSVG仮表示）。
   * 画像素材を public/assets/tiles/... に配置後に true へ切り替える。
   */
  useImageAsset?: boolean;
  /** クリック時のコールバック */
  onClick?: () => void;
  /** 補助ツールチップ用の説明表示 */
  title?: string;
  className?: string;
}

function renderTileArtwork(tile: MahjongTileDefinition): React.ReactNode {
  switch (tile.suit) {
    case 'manzu':
      return tile.number === 1 ? (
        <Manzu1TigerSvg />
      ) : (
        <ManzuNumberSvg glyph={tile.glyph} />
      );
    case 'pinzu':
      return tile.number === 1 ? (
        <Pinzu1PeonySvg />
      ) : (
        <PinzuNumberSvg count={tile.number ?? 2} />
      );
    case 'souzu':
      return tile.number === 1 ? (
        <Souzu1PandaSvg />
      ) : (
        <SouzuNumberSvg count={tile.number ?? 2} />
      );
    case 'wind':
    case 'dragon':
      return <HonorBlueOnionSvg glyph={tile.glyph} />;
    case 'flower':
      return <FlowerPinkPeonySvg glyph={tile.glyph} />;
  }
}

export const Tile: React.FC<TileProps> = ({
  tile,
  face = 'front',
  size = 'hand',
  selected = false,
  dimmed = false,
  riichi = false,
  isRed = false,
  useImageAsset = false,
  onClick,
  title,
  className = '',
}) => {
  const isInteractive = typeof onClick === 'function';
  const label =
    face === 'back'
      ? TILE_BACK_ASSET.name
      : tile
        ? `${isRed ? '赤' : ''}${tile.name}（${tile.reading}）`
        : '牌';

  const slotClasses = [
    'om-tile-slot',
    `om-tile-slot--${size}`,
    riichi ? 'om-tile-slot--riichi' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const tileClasses = [
    'om-tile',
    `om-tile--${size}`,
    `om-tile--${face}`,
    selected ? 'is-selected' : '',
    dimmed ? 'is-dimmed' : '',
    riichi ? 'is-riichi' : '',
    isRed && face === 'front' ? 'is-red-dora' : '',
    isInteractive ? 'is-interactive' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const content =
    face === 'back' ? (
      useImageAsset ? (
        <img
          src={TILE_BACK_ASSET.imagePath}
          alt={TILE_BACK_ASSET.name}
          className="om-tile-img"
        />
      ) : (
        <TileBackWreathSvg />
      )
    ) : tile ? (
      useImageAsset ? (
        <img src={tile.imagePath} alt={tile.name} className="om-tile-img" />
      ) : (
        renderTileArtwork(tile)
      )
    ) : null;

  const commonProps = {
    className: tileClasses,
    title: title ?? label,
    'aria-label': label,
  };

  return (
    <span className={slotClasses}>
      {isInteractive ? (
        <button
          type="button"
          {...commonProps}
          aria-pressed={selected}
          onClick={onClick}
        >
          <span className="om-tile-porcelain-rim" aria-hidden="true" />
          {isRed && face === 'front' && (
            <span className="om-tile-red-seal" aria-hidden="true">
              赤
            </span>
          )}
          <span className="om-tile-face">{content}</span>
        </button>
      ) : (
        <span {...commonProps}>
          <span className="om-tile-porcelain-rim" aria-hidden="true" />
          {isRed && face === 'front' && (
            <span className="om-tile-red-seal" aria-hidden="true">
              赤
            </span>
          )}
          <span className="om-tile-face">{content}</span>
        </span>
      )}
    </span>
  );
};
