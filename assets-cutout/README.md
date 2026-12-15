# ORIENTAL MAHJONG 牌素材（承認済み見本からの切り出し）

2026-12-15、むらなかが「いい感じ」と承認した見本画像 tile-sample-1.png / tile-sample-2.png から切り出したもの。新規生成はしていない。

| ファイル | 牌 | 置き場所の目安 |
|---|---|---|
| manzu-1.png | 一萬（虎） | public/assets/tiles/manzu/ |
| pinzu-1.png | 一筒（大芍薬） | public/assets/tiles/pinzu/ |
| souzu-1.png | 一索（パンダ） | public/assets/tiles/souzu/ |
| back.png | 裏面（青いリース） | public/assets/tiles/backs/ |
| honors-east.png | 東（ブルーオニオン） | public/assets/tiles/honors/ |
| honors-chu.png | 中（ブルーオニオン） | public/assets/tiles/honors/ |
| flower-spring.png | 春（ピンク単色） | public/assets/tiles/honors/ |
| pattern-pink-reference.png | ピンク単色の柄見本（牌ではない） | 素材フォルダには入れない |

## 注意

- Run 1 の Antigravity が作った SVG 牌は仮表示。こだわった柄はこの切り出しに残っているので、Antigravity の回数を使って直す必要はない。
- 2枚の見本で牌の縦横比が違う（一萬〜裏面は約0.70、東〜春は約0.77）。そのまま全牌に混ぜると大きさが揃わないので、アプリへ入れる前に、歪ませずに共通キャンバスへ寄せる正規化が1回必要。
- 残りの字牌（南・西・北・白・發）と花牌（夏・秋・冬）は未制作。数牌2〜9はアプリ側で個数を配置する方式（Run 1 で実装済み）。
- contact-sheet.png は確認用の一覧で、素材ではない。
