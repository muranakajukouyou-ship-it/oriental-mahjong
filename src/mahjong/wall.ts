/**
 * 136枚の牌インスタンス・山・王牌・配牌・ツモ・ドラ表示を管理する純粋モジュール。
 * 牌種インデックス (kind: 0..33) はプロジェクト直下の mahjong.ts と完全互換。
 *   0-8:   萬子 1-9 (一萬..九萬)
 *   9-17:  筒子 1-9 (一筒..九筒)
 *   18-26: 索子 1-9 (一索..九索)
 *   27-30: 風牌     (東, 南, 西, 北)
 *   31-33: 三元牌   (白, 發, 中)
 */

export interface TileInstance {
  /** 136枚中の一意ID (0..135) */
  uid: number;
  /** 牌種 (0..33) */
  kind: number;
  /** 赤ドラかどうか (五萬・五筒・五索 各1枚) */
  isRed: boolean;
}

export interface WallState {
  /** ツモ山（先頭 index 0 から順にツモる） */
  liveWall: TileInstance[];
  /** 王牌14枚（嶺上牌4枚 + ドラ表示5枚 + 裏ドラ表示5枚） */
  deadWall: TileInstance[];
  /** 公開されている表ドラ表示枚数 (初期1、カンごとに+1、最大5) */
  doraIndicatorCount: number;
  /** 嶺上ツモ使用回数 (0..4) */
  rinshanUsed: number;
}

export const TOTAL_TILE_COUNT = 136;
export const DEAD_WALL_SIZE = 14;
export const MAX_DORA_INDICATORS = 5;

const RED_FIVE_KINDS = new Set([4, 13, 22]); // 五萬(4), 五筒(13), 五索(22)

/**
 * 136枚の牌を生成する。
 * 各牌種4枚ずつ、五萬・五筒・五索は1枚目のみ isRed = true。
 */
export function createDeck136(): TileInstance[] {
  const deck: TileInstance[] = [];
  let uid = 0;
  for (let kind = 0; kind < 34; kind++) {
    for (let copy = 0; copy < 4; copy++) {
      deck.push({
        uid,
        kind,
        isRed: copy === 0 && RED_FIVE_KINDS.has(kind),
      });
      uid++;
    }
  }
  return deck;
}

/**
 * Fisher-Yates シャッフル（非破壊・新配列返却）。
 */
export function shuffleDeck(
  deck: readonly TileInstance[],
  rng: () => number = Math.random
): TileInstance[] {
  const arr = deck.map((t) => ({ ...t }));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * 136枚をシャッフルし、王牌14枚と4家×13枚の配牌＋残りのツモ山を構築する。
 */
export function createWallAndDeal(rng: () => number = Math.random): {
  wall: WallState;
  hands: [TileInstance[], TileInstance[], TileInstance[], TileInstance[]];
} {
  const shuffled = shuffleDeck(createDeck136(), rng);
  // 末尾14枚を王牌、先頭122枚から52枚を4家へ配る
  const deadWall = shuffled.slice(TOTAL_TILE_COUNT - DEAD_WALL_SIZE);
  const liveAll = shuffled.slice(0, TOTAL_TILE_COUNT - DEAD_WALL_SIZE);

  const hands: [TileInstance[], TileInstance[], TileInstance[], TileInstance[]] = [
    sortTiles(liveAll.slice(0, 13)),
    sortTiles(liveAll.slice(13, 26)),
    sortTiles(liveAll.slice(26, 39)),
    sortTiles(liveAll.slice(39, 52)),
  ];

  const liveWall = liveAll.slice(52); // 残り70枚

  return {
    wall: {
      liveWall,
      deadWall,
      doraIndicatorCount: 1,
      rinshanUsed: 0,
    },
    hands,
  };
}

/**
 * 牌種→赤ドラ優先順で手牌を整列する。
 */
export function sortTiles(tiles: readonly TileInstance[]): TileInstance[] {
  return [...tiles].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind - b.kind;
    if (a.isRed !== b.isRed) return a.isRed ? 1 : -1;
    return a.uid - b.uid;
  });
}

/**
 * 通常ツモを1枚引く。山が空なら tile: null を返す。
 */
export function drawFromLiveWall(wall: WallState): {
  tile: TileInstance | null;
  wall: WallState;
} {
  if (wall.liveWall.length === 0) {
    return { tile: null, wall };
  }
  const [tile, ...rest] = wall.liveWall;
  return {
    tile,
    wall: {
      ...wall,
      liveWall: rest,
    },
  };
}

/**
 * カン時の嶺上ツモを引く。
 * 136枚総数を保存するため、deadWall から嶺上牌を1枚取り出し、
 * liveWall 末尾から1枚を deadWall へ補充して王牌14枚を維持する（壁が足りない場合はそのまま取る）。
 */
export function drawRinshanTile(wall: WallState): {
  tile: TileInstance | null;
  wall: WallState;
} {
  if (wall.rinshanUsed >= 4 || wall.deadWall.length === 0) {
    return { tile: null, wall };
  }
  const rinshanTile = wall.deadWall[0];
  const remainingDead = wall.deadWall.slice(1);
  if (wall.liveWall.length > 0) {
    const replenish = wall.liveWall[wall.liveWall.length - 1];
    const nextLive = wall.liveWall.slice(0, -1);
    return {
      tile: rinshanTile,
      wall: {
        ...wall,
        liveWall: nextLive,
        deadWall: [...remainingDead, replenish],
        rinshanUsed: wall.rinshanUsed + 1,
      },
    };
  }
  return {
    tile: rinshanTile,
    wall: {
      ...wall,
      deadWall: remainingDead,
      rinshanUsed: wall.rinshanUsed + 1,
    },
  };
}

/**
 * 新ドラ表示牌を1枚めくる（最大5枚）。
 */
export function revealNextDoraIndicator(wall: WallState): WallState {
  if (wall.doraIndicatorCount >= MAX_DORA_INDICATORS) {
    return wall;
  }
  return {
    ...wall,
    doraIndicatorCount: wall.doraIndicatorCount + 1,
  };
}

/**
 * 現在公開されている表ドラ表示牌の一覧を返す。
 * deadWall のうち嶺上補充の末尾ズレに影響されない固定オフセットを参照する。
 * (インデックス 4 - rinshanUsed ではなく、安全に王牌の4番目以降をドラ表示領域とする)
 */
export function getVisibleDoraIndicators(wall: WallState): TileInstance[] {
  // deadWall: [0..3-rinshanUsed: 嶺上], [4..8: 表ドラ5枠], [9..13: 裏ドラ5枠]
  // 嶺上補充で先頭が1つ抜けて末尾に追加されるため、
  // 表ドラ領域開始位置 = Math.max(0, 4 - wall.rinshanUsed)
  const start = Math.max(0, 4 - wall.rinshanUsed);
  return wall.deadWall.slice(start, start + wall.doraIndicatorCount);
}

/**
 * リーチ和了時の裏ドラ表示牌の一覧を返す（表ドラと同数）。
 */
export function getUraDoraIndicators(wall: WallState): TileInstance[] {
  const start = Math.max(0, 9 - wall.rinshanUsed);
  return wall.deadWall.slice(start, start + wall.doraIndicatorCount);
}

/**
 * ドラ表示牌の牌種(0..33)から実際のドラ牌種(0..33)を算出する。
 */
export function doraKindFromIndicator(indicatorKind: number): number {
  if (indicatorKind < 9) return (indicatorKind + 1) % 9;
  if (indicatorKind < 18) return 9 + ((indicatorKind - 9 + 1) % 9);
  if (indicatorKind < 27) return 18 + ((indicatorKind - 18 + 1) % 9);
  if (indicatorKind < 31) return 27 + ((indicatorKind - 27 + 1) % 4);
  return 31 + ((indicatorKind - 31 + 1) % 3);
}

/**
 * 和了手牌に含まれる表ドラ・赤ドラ・裏ドラ枚数を数える。
 */
export function countDoraInTiles(
  tiles: readonly TileInstance[],
  doraIndicators: readonly TileInstance[],
  uraIndicators: readonly TileInstance[]
): { dora: number; redDora: number; uraDora: number } {
  const doraKinds = doraIndicators.map((ind) => doraKindFromIndicator(ind.kind));
  const uraKinds = uraIndicators.map((ind) => doraKindFromIndicator(ind.kind));

  let dora = 0;
  let redDora = 0;
  let uraDora = 0;

  for (const tile of tiles) {
    if (tile.isRed) redDora++;
    for (const dk of doraKinds) {
      if (tile.kind === dk) dora++;
    }
    for (const uk of uraKinds) {
      if (tile.kind === uk) uraDora++;
    }
  }

  return { dora, redDora, uraDora };
}

/**
 * TileInstance 配列から 34種カウント配列を生成する。
 */
export function countsFromInstances(tiles: readonly TileInstance[]): number[] {
  const c = new Array<number>(34).fill(0);
  for (const t of tiles) {
    c[t.kind]++;
  }
  return c;
}

/**
 * kind(0..33) を Run 1 の tileData ID (manzu-1..honor-chun) へ変換する。
 */
export function kindToTileDataId(kind: number): string {
  if (kind >= 0 && kind < 9) return `manzu-${kind + 1}`;
  if (kind >= 9 && kind < 18) return `pinzu-${kind - 8}`;
  if (kind >= 18 && kind < 27) return `souzu-${kind - 17}`;
  const honorIds = [
    'honor-east',
    'honor-south',
    'honor-west',
    'honor-north',
    'honor-haku',
    'honor-hatsu',
    'honor-chun',
  ];
  return honorIds[kind - 27] ?? 'honor-east';
}
