# ちゃとらの しっぽみち

`しっぽみち.html` をダブルクリックすると遊べます(Chrome / Edge / Safari の新しい版。通信不要)。
ドラッグで回り込み、ホイールまたは2本指で拡大、右上「ぜんたい」で盤面全景。

| ファイル | 役割 |
|---|---|
| `src/genga.png` | 原画 |
| `src/build_models.py` / `.sh` | 原画から立体と筆触を作る(Python: numpy, scipy, scikit-image, Pillow) |
| `src/paint.js` | 水彩の質感と輪郭 |
| `src/board.js` / `rules.js` / `main.js` / `page.html` | 盤面 / 決まり / 進行と演出 / 画面 |
| `src/pack.mjs` | 1つのHTMLにまとめる(three, esbuild) |
| `src/test.mjs` / `shot.mjs` / `sheet.py` | 対局テスト / 撮影 / 見比べ画像(puppeteer-core と Chrome) |

作り直し: 任意の作業フォルダで `npm i three esbuild puppeteer-core` し、その `node_modules` を環境変数 `NM` に入れて、
`bash src/build_models.sh 素材フォルダ` → `node src/pack.mjs 素材フォルダ しっぽみち.html`
