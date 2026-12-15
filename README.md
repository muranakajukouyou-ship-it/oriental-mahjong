# ORIENTAL MAHJONG

> 美しき牌と、知性を愉しむプライベートサロン。

英国洋館 × シノワズリ × ボーンチャイナの世界観で構築する麻雀総合アプリ（対局・学習・戦術・コレクション）の土台プロジェクトです。

## 技術スタック
- React + Vite + TypeScript（追加外部パッケージ不使用）

## セットアップと起動
```bash
npm install
npm run dev
```

ビルド確認:
```bash
npm run build
```

## ディレクトリ構成
- `src/mahjong/tileData.ts` — 全34種＋花牌4種＋裏面の牌データ定義
- `src/components/Tile/` — 牌表示コンポーネント（表/裏、サイズ3種、選択/薄表示/リーチ横向き対応、数牌2〜9のプログラム描画）
- `src/storage/` — クラウド移行を見据えたストレージ抽象インターフェースと `localStorage` 実装（バージョン管理・設定保存・対局自動セーブスロット）
- `src/pages/` — エントランス（ホーム）、GALLERY、各部屋の画面
- `public/assets/tiles/` — 差し替え用牌画像素材の配置先
- `docs/rules.md` — 麻雀細則の「要確認」リスト

## 牌画像の配置とファイル名規則
`public/assets/tiles/` 配下に、種類ごとのサブディレクトリを設けています。  
現在アプリ上ではボーンチャイナ調の仮表示（SVG）を行っており、後から高精細な画像素材をそのまま差し替えられる設計です。

### ディレクトリと命名規則
| 種類 | 配置ディレクトリ | ファイル名規則 | 例 |
| --- | --- | --- | --- |
| 萬子（1〜9） | `public/assets/tiles/manzu/` | `manzu-{1..9}.png` | `manzu-1.png`（虎） |
| 筒子（1〜9） | `public/assets/tiles/pinzu/` | `pinzu-{1..9}.png` | `pinzu-1.png`（大芍薬） |
| 索子（1〜9） | `public/assets/tiles/souzu/` | `souzu-{1..9}.png` | `souzu-1.png`（パンダ） |
| 風牌（東南西北） | `public/assets/tiles/honors/` | `honor-{east\|south\|west\|north}.png` | `honor-east.png` |
| 三元牌（白發中） | `public/assets/tiles/honors/` | `honor-{haku\|hatsu\|chun}.png` | `honor-chun.png` |
| 花牌（春夏秋冬） | `public/assets/tiles/honors/` | `flower-{spring\|summer\|autumn\|winter}.png` | `flower-spring.png` |
| 牌の裏面 | `public/assets/tiles/backs/` | `back-wreath.png` | `back-wreath.png` |

※ 数牌 2〜9 については、数え間違いを防ぐためアプリ側で正確な個数（萬子の漢数字、筒子の芍薬メダリオン、索子の花枝）を配置・描画します。花フレーム等の装飾素材のみ差し替える場合も上記命名に準じます。
