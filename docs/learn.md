# 從一封信改成自己的遊戲

動手前先開 `index.html`。點旅舍左邊行李箱的紙飛機，記下旅人走到哪裡、拿到哪一封。改完再走一次就看得出差別。

## 先換信的內容

打開 [world.mjs](../src/world.mjs)，找到 `places.lodge` 的 `labels` 和 `notes`。把第一個標題和第一段信改成你自己的故事。執行 `npm run build` 後重新整理。已經撿過的信可按左下角任務回顧，無須清空瀏覽器資料。

## 把標記移到壁爐旁

[rooms.mjs](../src/rooms.mjs) 裡的 `lodge(ctx)` 回傳三個位置。第一個標記在行李箱上方。試著把它換成下列數字。

```js
{ x: -3.14, y: 1.56, z: 0.15, tx: -2, tz: 0.15 }
```

`x, y, z` 是標記的立體位置。`tx, tz` 是旅人的腳要停的位置。把後兩個座標留在可走的區域，人物才不會鑽進家具。房間地面高 0，左右為 X，前後為 Z。可走範圍由 [world.mjs](../src/world.mjs) 的 `bound` 定義。

改動房間後，同步更新不能開 WebGL 的裝置所用的圖和標記。這一步需要 Python Playwright 與 Chromium，環境有裝過就可以省略前兩行。

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 -B tests/posters.py
npm run build
npm test
python3 -B tests/fallback.py
```

## 怎麼記住三件東西

用一個 0 到 7 的整數就可以記住三件物品。第 0、1、2 件的權重是 1、2、4。玩家只要拿到第一和第三件，畫面會顯示 2／3，內部的 `mask` 是 5。重複撿第一件時，`5 | 1` 仍等於 5。三件到齊是 7。

每間房用自己的 `mask`。當玩家完成一間房，護照的 `earned` 也會點亮一個位元。這就是為什麼重玩房間時，護照上的章還在。試著從 [tests/world.test.mjs](../tests/world.test.mjs) 找出驗證這條規則的地方。

## 把自己的角色帶進來

[actors.mjs](../src/actors.mjs) 用小型幾何零件構造旅人、動物和禮物。角色的腳底在 Y=0，面向正 Z，身高約 1.4。場景只需要一個 `root` 群組、`color(hex)`、`wave()` 和 `tick(seconds, delta, speed)`。先把帽子換一種顏色，確定夜景和手機上都看得清楚，再換整個人物。

## 重跑實際操作

```sh
python3 -B tests/play.py
python3 -B tests/journey.py
python3 -B tests/together.py
```

測試使用隔離瀏覽器和示範資料。畫面會放在 `dist/proof/`。更換故事時也要驗證手帳、相片、點按位置、沒有連線時的顯示，以及從上一版存檔回來的情況。
