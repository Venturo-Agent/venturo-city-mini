# 漫途市 Mini · Venturo City Mini

**Three little rooms, nine keepsakes, one postcard.** A self-contained Three.js game you can play offline, remix, or bring into a private Muse Space. No account is needed for the browser game.

![A traveler and a white fox in the mountain lodge](docs/lodge.png)

[Download the offline game](https://github.com/Venturo-Agent/venturo-city-mini/releases/download/v1.0.3/venturo-mini.html) · [Muse package](https://github.com/Venturo-Agent/venturo-city-mini/releases/download/v1.0.3/venturo-mini-muse.zip) · [English guide](docs/english.md) · [API](docs/api.md)

## 在 Muse 裡玩

把這一句貼給自己的 Muse。

> 請從 https://github.com/Venturo-Agent/venturo-city-mini 依 SKILL.md 安裝「漫途市 Mini」，建立一個私人遊戲空間，放到我的 Muse 側欄。若已經有同一個遊戲，請給我原來的入口。不要公開、邀人或改其他空間。

也可以把 [Muse 安裝包](https://github.com/Venturo-Agent/venturo-city-mini/releases/download/v1.0.3/venturo-mini-muse.zip)交給 Muse，請它依包內說明建立私人 Space。保留平台原本的確認步驟。要自己檢查內容，可先看[安裝與資料範圍](SKILL.md)和[多人原理](docs/muse.md)。

**已經安裝過**　v1.0.3 修正換房後在線人數消失的問題。請 Muse 在原空間核對版本和安裝包。從 v1.0.2 更新，只需備份再替換 `client/src/App.tsx` 和 `client/src/game.js`，更早的版本還要更新 `server/src/actions.ts` 以修正空房讀取。重新建置即可，不必重新建立資料表或改分享設定。自己改過程式時，請先合併修改。

**驗證範圍**　已在一個私人 Muse Space 打開三間房，實測房主加入空房、看到在場人數和共同進度，再回到單人。雙人共同收集是在兩個獨立瀏覽器環境，以模擬身分和事件、實際 React 入口、遊戲程式、Drizzle libSQL 驅動及記憶體 SQLite 測試。真實跨帳號連線及各裝置表現仍需在自己的 Muse 確認。

## 在瀏覽器裡玩

下載單一 HTML，儲存後用新版瀏覽器開啟。也可以直接從這個專案開啟 `index.html`。圖像、3D 引擎和遊戲都在檔案裡。

| 在哪裡 | 找什麼 | 留下的紀念品 |
| --- | --- | --- |
| 山窗旅舍 | 三封紙飛機來信 | 會轉動的摩天輪 |
| 角落咖啡 | 咖啡、肉桂捲和窗邊座位 | 兩人份的下午茶 |
| 漫途書房 | 三張散落的書頁 | 會發光的旅行書 |

點上方換房，點金色標記讓旅人自己走過去。按左下角看線索，隨時可以回顧找到的信。三枚印章會留在自己的明信片上。收齊後可單獨重玩一間房。

| 桌面 | 手機及滑鼠 |
| --- | --- |
| 1、2、3 | 上方選房 |
| WASD、方向鍵 | 點地面走路，拖曳旋轉，雙指或滾輪縮放 |
| C、J、P | 換裝與旅伴、手帳、拍照 |
| V、空白鍵、Esc | 切換視角、揮手、關閉面板或停步 |

沒有 WebGL 2 時會顯示同一間房的靜態圖，仍能找物品、閱讀和集章。3D 走動、換裝與拍照需開啟 WebGL 2。

<p><img src="docs/cafe.png" width="49%" alt="角落咖啡"> <img src="docs/library.png" width="49%" alt="漫途書房"></p>

## 和朋友一起

- **私人 Muse Space**　房主點右上角「⋯」→「邀請協作者」（Invite collaborators），從 Connections 選朋友，使用「Can use」。朋友接受後，雙方在同一間房按右上雙人圖示，選「一起玩」。可共同集物、換裝和揮手。旁觀者只能看進度。共享重玩由房主發起。平台的 [私人邀請與公開副本規則](https://www.meta.com/help/superintelligence/2074655449783957/)分開運作。
- **本機雙人**　按雙人圖示 →「開啟訪客分頁」，把同一瀏覽器的兩個分頁並排。透過 BroadcastChannel 示範，同裝置內遊玩，離開後回到單人進度。若分頁間不能通訊，請用下方本機預覽。

顯示「名單暫缺」時，私人房間仍可共用進度。點「朋友來訪 → 更新進度」手動查看。單人進度及手帳存於本機。共用電腦請避免輸入私密資料。不要把本機網址當成好友的連線網址。開啟遊戲不會自動把資料送往外部連接器。

## 從這裡開始改

開發環境使用 Node.js 22.23.2，預覽和打包使用 Python 3。改好後可直接再產生一個 HTML 和 Muse 安裝包。

```sh
npm ci --ignore-scripts
npm run build
npm test
npm run pack:space
npm run preview
```

用 [本機預覽](http://127.0.0.1:4198/) 查看，按 Ctrl+C 結束。`dist/` 會有安裝包、網頁與 SHA-256 清單。`private: true` 只避免誤發到 npm，程式與原創模型採 MIT 授權。

1. **換一封信**　編輯 [src/world.mjs](src/world.mjs) 的 `places.lodge.notes`，再執行 `npm run build`。
2. **改一間房**　從 [src/rooms.mjs](src/rooms.mjs) 的 `buildRoom` 找材料和家具。[場景與任務教學](docs/learn.md)帶你移動一件物品，重新算出輕量版圖片。
3. **接自己的服務**　看 [七項接口](docs/api.md) 和 [本機連接器](examples/connector.py)。
4. **學多人同步**　從 [共享進度、權限與測試](docs/muse.md)看同時撿取、重複傳送、跨房間與角色降權如何處理。

[MIT](LICENSE) · [Three.js license](THREE-LICENSE.txt)。開源範圍是這個獨立遊戲及其教學檔案。網站、其他原作角色、商標及第三方服務沒有跟著釋出。這是獨立社群專案，與 Meta 沒有隸屬關係。
