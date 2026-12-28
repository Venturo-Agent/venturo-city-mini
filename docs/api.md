# 七個可替換的操作

先試不連網的版本。在遊戲裡開「旅行背包 → 旅人手帳 → 新增一筆」，選用途、填入測試內容，再按「預覽內容」。同一套輸入驗證也供程式使用。

| 方法 | 輸入 | 限制 |
| --- | --- | --- |
| `desk.note` | `{ text }` | 520 字元 |
| `calendar.add` | `{ text, date }` | 160 字元，有效的 YYYY-MM-DD |
| `shelf.save` | `{ text }` | 350 字元 |
| `frame.set` | `{ image }` | JPEG data URL，上限 460000 字元 |
| `pet.ask` | `{ text }` | 280 字元 |
| `computer.run` | `{ text }` | 280 字元，工作桌待辦 |
| `trip.plan` | `{ text }` | 220 字元 |

`computer.run` 僅表示一筆待辦。遊戲不提供任意命令執行。字數按 JavaScript 字串長度計，包含部分需要兩個 UTF-16 單位的字。圖片會先在本機縮成最長邊 580 像素，再讓玩家檢查。

## 在瀏覽器註冊外掛

可以從 [examples/pet.mjs](../examples/pet.mjs) 開始。把下面這段加入 [src/start.mjs](../src/start.mjs) 的 `mountMini` 呼叫之後，重新建置。

```js
import { installPet } from '../examples/pet.mjs'
const removePet = installPet(window.VenturoRoom)
// Call removePet() to unregister this implementation.
```

在手帳選「旅伴」，處理方式選「已註冊的外掛」。外掛只接受對應的操作。請像審查其他程式碼那樣先審查外掛。外掛與遊戲在同一個頁面執行，不構成安全隔離。不要貼入不明來源的腳本。

- `room()` 回傳房間 ID、3 位元進度和模式。`chooseRoom('cafe')` 可以換房。
- `register(method, handler)` 回傳解除函式。`has(method)` 查是否已註冊。
- `invoke(method, input, options)` 預設用 `local`。可明確傳入 `{mode:'plugin'}` 或 `{mode:'http',endpoint}`。應用程式直接呼叫時由呼叫者處理使用者確認及保存結果。回傳值為 `{text,mode,id}`。
- `on(fn)` 監聽操作生命週期，事件只含 `type,method,id,mode`，不含手帳內容。

## 試一個真正的本機 HTTP 來回

```sh
python3 -B examples/connector.py
```

在本機遊戲開「旅行背包 → 服務串接」，填入 `http://127.0.0.1:8765/room`。送一筆測試便條並確認目的地。此範例只回覆收到哪一種資料，不會寫進日曆、寄信、代訂行程或保存任何資料。結束後按 Ctrl+C。

```json
{"version":"1.0","id":"sample-1","method":"desk.note","input":{"text":"明天一起去看湖"}}
```

回應須為成功狀態與 `application/json`，原樣帶回請求 ID。

```json
{"version":"1.0","id":"sample-1","ok":true,"result":{"text":"已收到測試便條"}}
```

對外只接受 HTTPS，HTTP 限本機。禁止網址夾帶帳密、查詢與片段，不帶瀏覽器憑證、不跟隨轉址。回覆上限 16 KiB、文字最多 1500 字元。9 秒逾時不會自動重送。逾時仍可能已在遠端執行，請先查服務端的紀錄，並用請求 ID 去除重複操作。

服務端自行保管金鑰，驗證帳號、權限、欄位及速率。正式服務請指定允許的來源，範例的本機跨來源設定只供離線示範。Muse 可能限制外連，實際可用範圍以該 Space 的政策為準。`127.0.0.1` 是執行瀏覽器的裝置。
