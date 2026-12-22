export type RoomId =
  | 'home'
  | 'play'
  | 'academy'
  | 'strategy'
  | 'gallery'
  | 'records'
  | 'collection';

export interface SalonRoomInfo {
  id: Exclude<RoomId, 'home'>;
  englishName: string;
  japaneseName: string;
  wingLabel: string;
  description: string;
  placeholderLead: string;
  plannedFeatures: string[];
  isReady: boolean;
}

export const SALON_ROOMS: SalonRoomInfo[] = [
  {
    id: 'play',
    englishName: 'PLAY ROOM',
    japaneseName: '対局',
    wingLabel: 'South Parlor',
    description: '深緑の卓を囲み、品格ある思考で競う本サロンの主室。',
    placeholderLead: '対局ルールと自動セーブ機能を備えた対局室を現在設えております。',
    plannedFeatures: [
      '東風戦・半荘戦（AI同卓）',
      '初心者サポート（待ち牌・ガイド表示切替）',
      '対局の自動セーブ・中断再開（手番ごとに保存）',
    ],
    isReady: true,
  },
  {
    id: 'academy',
    englishName: 'ACADEMY',
    japaneseName: '麻雀教室',
    wingLabel: 'East Library',
    description: '牌の種類から基本の役・聴牌まで、順を追って学べる書斎。',
    placeholderLead: '初心者向けにルールと役の理由・実例を学び、理解度チェックで定着を確認できます。',
    plannedFeatures: [
      '牌の基礎・4面子1雀頭・役が必要な理由・フリテン解説',
      '主要役の実例手牌とエンジンによる翻・符・点数実測',
      '理解度チェックと学習進捗の自動保存',
    ],
    isReady: true,
  },
  {
    id: 'strategy',
    englishName: 'STRATEGY',
    japaneseName: '戦術研究室',
    wingLabel: 'Study Room',
    description: '牌効率・押し引き・何切る問題で読みの精度を磨く研究室。',
    placeholderLead: '何切る・待ち牌・安全牌の問題を麻雀エンジンの判定と照合しながら演習できます。',
    plannedFeatures: [
      '日付で決まるデイリーチャレンジ（毎日更新）',
      '何切る・待ち牌・安全牌（現物・字牌・筋・壁）の実戦問題',
      'エンジン判定に基づく詳細解説と成績保存',
    ],
    isReady: true,
  },
  {
    id: 'gallery',
    englishName: 'GALLERY',
    japaneseName: '磁器コレクション',
    wingLabel: 'Porcelain Conservatory',
    description: 'ボーンチャイナ調の全38種＋裏面を鑑賞できる展示室。',
    placeholderLead: '全牌の意匠・サイズ別表示・リーチ横向き等の状態を実際にご覧いただけます。',
    plannedFeatures: [
      '全34種＋花牌4種＋裏面の高精細一覧表示',
      '手牌・河・小サイズおよび選択／薄表示／リーチ横向き切替',
      '各牌の図柄解説と差し替え画像パスの確認',
    ],
    isReady: true,
  },
  {
    id: 'records',
    englishName: 'RECORDS',
    japaneseName: '戦績・分析',
    wingLabel: 'Archive Wing',
    description: '対局履歴・和了率・放銃率など知性の軌跡を編む記録室。',
    placeholderLead: '対局の終局ごとに自動記録された戦績アーカイブをご覧いただけます。',
    plannedFeatures: [
      '順位分布・平均着順・対局履歴の記録',
      '東風戦・半荘戦ごとの最終点数と4家順位表',
      'サロンランク進捗との連携',
    ],
    isReady: true,
  },
  {
    id: 'collection',
    englishName: 'COLLECTION ROOM',
    japaneseName: 'カスタマイズ',
    wingLabel: 'Dressing Salon',
    description: '牌背の意匠や卓のクロス、サロンの設えを調える私室。',
    placeholderLead: '卓布・牌背コレクションの着せ替え機能を準備中です（会員設定はヘッダーより随時変更可能です）。',
    plannedFeatures: [
      '牌背面デザイン・卓クロスの切替',
      'チャレンジ達成で解放される磁器コレクション管理',
      '会員プロフィールとプレイスタイル設定',
    ],
    isReady: false,
  },
];

export function getRoomById(id: RoomId): SalonRoomInfo | undefined {
  return SALON_ROOMS.find((room) => room.id === id);
}
