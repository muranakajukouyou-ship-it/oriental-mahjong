export type TileSuit = 'manzu' | 'pinzu' | 'souzu' | 'wind' | 'dragon' | 'flower';

export type TileCategoryLabel =
  | '萬子'
  | '筒子'
  | '索子'
  | '風牌'
  | '三元牌'
  | '花牌';

export interface MahjongTileDefinition {
  /** 一意の牌ID (例: manzu-1, honor-east, flower-spring) */
  id: string;
  /** 正式名 (例: 一萬, 東, 春) */
  name: string;
  /** 読み仮名 */
  reading: string;
  /** 種類 (内部識別子) */
  suit: TileSuit;
  /** 種類 (日本語表記) */
  category: TileCategoryLabel;
  /** 数牌の数字 1〜9。字牌・花牌は null */
  number: number | null;
  /** 表示文字（字牌・花牌・萬子漢数字など） */
  glyph: string;
  /** 将来の差し替え用画像パス（public配下相対） */
  imagePath: string;
  /** ボーンチャイナ意匠メモ */
  motifDescription: string;
  /** コレクション用の解説 */
  salonNote: string;
}

const KANJI_NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'] as const;

export const TILE_BACK_ASSET = {
  id: 'tile-back-wreath',
  name: '牌裏面（青白磁花輪文様）',
  imagePath: '/assets/tiles/backs/back-wreath.png',
  motifDescription: '青地に芍薬と矢車菊の花リース・金彩縁取り',
} as const;

const MANZU_TILES: MahjongTileDefinition[] = KANJI_NUMERALS.map((kanji, idx) => {
  const num = idx + 1;
  return {
    id: `manzu-${num}`,
    name: `${kanji}萬`,
    reading: ['イーワン', 'リャンワン', 'サンワン', 'スーワン', 'ウーワン', 'ローワン', 'チーワン', 'パーワン', 'キューワン'][idx],
    suit: 'manzu',
    category: '萬子',
    number: num,
    glyph: kanji,
    imagePath: `/assets/tiles/manzu/manzu-${num}.png`,
    motifDescription:
      num === 1
        ? '藍縞の虎と芍薬・金彩縁取り'
        : `漢数字「${kanji}萬」と四隅のミントン風大輪芍薬フレーム`,
    salonNote:
      num === 1
        ? '一萬には勇壮でありながら気品ある藍色の虎と大輪の芍薬を配しました。'
        : `数え間違いを防ぐため「${kanji}」と「萬」を明瞭に据え、四隅を大振りの芍薬で飾りました。`,
  };
});

const PINZU_TILES: MahjongTileDefinition[] = KANJI_NUMERALS.map((kanji, idx) => {
  const num = idx + 1;
  return {
    id: `pinzu-${num}`,
    name: `${kanji}筒`,
    reading: ['イーピン', 'リャンピン', 'サンピン', 'スーピン', 'ウーピン', 'ローピン', 'チーピン', 'パーピン', 'キューピン'][idx],
    suit: 'pinzu',
    category: '筒子',
    number: num,
    glyph: `${num}`,
    imagePath: `/assets/tiles/pinzu/pinzu-${num}.png`,
    motifDescription:
      num === 1
        ? '金彩円枠の大芍薬と四隅の藍・桃芍薬'
        : `プログラム配置による正確な${num}個の芍薬メダリオン`,
    salonNote:
      num === 1
        ? 'サロンの象徴となる一筒。金彩の円窓に大輪のダスティローズ芍薬を描いています。'
        : `筒子 ${num} の図柄はアプリ側で正確に ${num} 個の芍薬メダリオンを幾何配置しています。`,
  };
});

const SOUZU_TILES: MahjongTileDefinition[] = KANJI_NUMERALS.map((kanji, idx) => {
  const num = idx + 1;
  return {
    id: `souzu-${num}`,
    name: `${kanji}索`,
    reading: ['イーソー', 'リャンソー', 'サンソー', 'スーソー', 'ウーソー', 'ローソー', 'チーソー', 'パーソー', 'キューソー'][idx],
    suit: 'souzu',
    category: '索子',
    number: num,
    glyph: `${num}`,
    imagePath: `/assets/tiles/souzu/souzu-${num}.png`,
    motifDescription:
      num === 1
        ? '芍薬に囲まれたパンダ・英国シノワズリ画風'
        : `プログラム配置による正確な${num}本の花枝`,
    salonNote:
      num === 1
        ? '東洋の珍獣パンダを、手描き陶磁器の落ち着いた筆致で花園の中に据えました。'
        : `索子 ${num} は視認性を損なわないよう正確に ${num} 本の花枝を配置しています。`,
  };
});

const WIND_TILES: MahjongTileDefinition[] = [
  {
    id: 'honor-east',
    name: '東',
    reading: 'トン',
    suit: 'wind',
    category: '風牌',
    number: null,
    glyph: '東',
    imagePath: '/assets/tiles/honors/honor-east.png',
    motifDescription: 'ブルーオニオン風の藍単色唐草フレーム',
    salonNote: 'マイセンのブルーオニオンを想起させる藍一色の唐草文様で囲んだ風牌。',
  },
  {
    id: 'honor-south',
    name: '南',
    reading: 'ナン',
    suit: 'wind',
    category: '風牌',
    number: null,
    glyph: '南',
    imagePath: '/assets/tiles/honors/honor-south.png',
    motifDescription: 'ブルーオニオン風の藍単色唐草フレーム',
    salonNote: '落ち着いた藍の柘榴・唐草が白いボーンチャイナに映える南風牌。',
  },
  {
    id: 'honor-west',
    name: '西',
    reading: 'シャー',
    suit: 'wind',
    category: '風牌',
    number: null,
    glyph: '西',
    imagePath: '/assets/tiles/honors/honor-west.png',
    motifDescription: 'ブルーオニオン風の藍単色唐草フレーム',
    salonNote: '繊細な藍染付の文様を周囲に巡らせた西風牌。',
  },
  {
    id: 'honor-north',
    name: '北',
    reading: 'ペー',
    suit: 'wind',
    category: '風牌',
    number: null,
    glyph: '北',
    imagePath: '/assets/tiles/honors/honor-north.png',
    motifDescription: 'ブルーオニオン風の藍単色唐草フレーム',
    salonNote: '静謐な冬の風を思わせる藍単色唐草の北風牌。',
  },
];

const DRAGON_TILES: MahjongTileDefinition[] = [
  {
    id: 'honor-haku',
    name: '白',
    reading: 'ハク',
    suit: 'dragon',
    category: '三元牌',
    number: null,
    glyph: '白',
    imagePath: '/assets/tiles/honors/honor-haku.png',
    motifDescription: 'ブルーオニオン風の藍単色唐草と白磁余白',
    salonNote: 'ボーンチャイナの乳白色そのものを主役とし、藍の唐草額縁だけで仕立てた白牌。',
  },
  {
    id: 'honor-hatsu',
    name: '發',
    reading: 'ハツ',
    suit: 'dragon',
    category: '三元牌',
    number: null,
    glyph: '發',
    imagePath: '/assets/tiles/honors/honor-hatsu.png',
    motifDescription: 'ブルーオニオン風の藍単色唐草フレーム',
    salonNote: '典雅な筆致と藍単色唐草が調和する三元牌「發」。',
  },
  {
    id: 'honor-chun',
    name: '中',
    reading: 'チュン',
    suit: 'dragon',
    category: '三元牌',
    number: null,
    glyph: '中',
    imagePath: '/assets/tiles/honors/honor-chun.png',
    motifDescription: 'ブルーオニオン風の藍単色唐草フレーム',
    salonNote: '藍一色の唐草フレームの中央に凛とした「中」を据えた三元牌。',
  },
];

const FLOWER_TILES: MahjongTileDefinition[] = [
  {
    id: 'flower-spring',
    name: '春',
    reading: 'ハル（花牌）',
    suit: 'flower',
    category: '花牌',
    number: null,
    glyph: '春',
    imagePath: '/assets/tiles/honors/flower-spring.png',
    motifDescription: 'ピンク単色の手描き風芍薬唐草',
    salonNote: 'ダスティローズ単色で優美な芍薬と蔓草を描いた季節の花牌「春」。',
  },
  {
    id: 'flower-summer',
    name: '夏',
    reading: 'ナツ（花牌）',
    suit: 'flower',
    category: '花牌',
    number: null,
    glyph: '夏',
    imagePath: '/assets/tiles/honors/flower-summer.png',
    motifDescription: 'ピンク単色の手描き風芍薬唐草',
    salonNote: '盛夏の庭園を想わせる薔薇色の芍薬文様で飾った花牌「夏」。',
  },
  {
    id: 'flower-autumn',
    name: '秋',
    reading: 'アキ（花牌）',
    suit: 'flower',
    category: '花牌',
    number: null,
    glyph: '秋',
    imagePath: '/assets/tiles/honors/flower-autumn.png',
    motifDescription: 'ピンク単色の手描き風芍薬唐草',
    salonNote: '落ち着いた紅梅色の濃淡で花弁を描き出した花牌「秋」。',
  },
  {
    id: 'flower-winter',
    name: '冬',
    reading: 'フユ（花牌）',
    suit: 'flower',
    category: '花牌',
    number: null,
    glyph: '冬',
    imagePath: '/assets/tiles/honors/flower-winter.png',
    motifDescription: 'ピンク単色の手描き風芍薬唐草',
    salonNote: '温室に咲く冬牡丹のように気高いピンク単色花柄の花牌「冬」。',
  },
];

/** 標準34種の牌データ（萬子9 + 筒子9 + 索子9 + 風牌4 + 三元牌3） */
export const STANDARD_TILES: MahjongTileDefinition[] = [
  ...MANZU_TILES,
  ...PINZU_TILES,
  ...SOUZU_TILES,
  ...WIND_TILES,
  ...DRAGON_TILES,
];

/** 花牌4種（春夏秋冬） */
export const FLOWER_TILE_LIST: MahjongTileDefinition[] = FLOWER_TILES;

/** 全38種の牌データ（標準34種 + 花牌4種） */
export const ALL_TILES: MahjongTileDefinition[] = [
  ...STANDARD_TILES,
  ...FLOWER_TILE_LIST,
];

export const TILE_GROUPS: {
  key: 'manzu' | 'pinzu' | 'souzu' | 'honors' | 'flowers';
  title: string;
  subtitle: string;
  tiles: MahjongTileDefinition[];
}[] = [
  {
    key: 'manzu',
    title: 'MANZU — 萬子（一萬〜九萬）',
    subtitle: '一萬は藍縞の虎と芍薬、二〜九萬は明瞭な漢数字と四隅の大輪芍薬フレーム。',
    tiles: MANZU_TILES,
  },
  {
    key: 'pinzu',
    title: 'PINZU — 筒子（一筒〜九筒）',
    subtitle: '一筒は金彩円枠の大芍薬、二〜九筒はアプリ側で正確な個数の芍薬メダリオンを配置。',
    tiles: PINZU_TILES,
  },
  {
    key: 'souzu',
    title: 'SOUZU — 索子（一索〜九索）',
    subtitle: '一索は花間のパンダ、二〜九索はアプリ側で正確な本数の花枝を描画。',
    tiles: SOUZU_TILES,
  },
  {
    key: 'honors',
    title: 'HONORS — 字牌（風牌・三元牌）',
    subtitle: 'マイセン・ブルーオニオン風の藍単色唐草文様と古典的筆致の文字。',
    tiles: [...WIND_TILES, ...DRAGON_TILES],
  },
  {
    key: 'flowers',
    title: 'FLOWERS — 花牌（春夏秋冬）',
    subtitle: 'ピンク単色の大振りな手描き芍薬文様で仕立てた四季の花牌。',
    tiles: FLOWER_TILES,
  },
];

export function getTileById(id: string): MahjongTileDefinition | undefined {
  return ALL_TILES.find((tile) => tile.id === id);
}
