# 整合版 Activity Diagram 編輯器（Groups Q & T · Task 2 Stage 1）

這個專案把兩套既有的 Activity Diagram 程式合併成**一個編輯器**：

| 來源 | 原本的強項 | 在整合版中的角色 |
| --- | --- | --- |
| 靜態渲染器 [pretty-activity-diagrams](https://github.com/julie0128ni/pretty-activity-diagrams)（PrettyAD） | 專業的 UML 外觀：17 種節點符號、pin、物件流、可中斷區域、結構化節點、例外處理、註解；程序代數解析器與結構化排版 | **畫面與匯出**全部由它的 renderer 繪製；程序代數匯入；結構化排版 |
| 動態編輯器 [Dynamic-Activity-Diagrams-GroupPQT.g](https://github.com/5243549/Dynamic-Activity-Diagrams-GroupPQT.g) | 智慧初始排版（泳道感知 Sugiyama）、互動編輯、儲存 / 重新開啟排版 | **資料模型、排版、編輯操作、儲存** |

整合後只有**一種文件格式**（見「儲存格式」）。專業繪製的 UML 符號可以直接拖曳、連線、改類型、改文字；自動初始排版與排版儲存都保留。這不是兩個程式並排，也不是切換按鈕。

| 功能 | 說明 | 主要檔案 |
| --- | --- | --- |
| UML 繪製 | 畫布與匯出（SVG / PNG）都用 PrettyAD renderer：白底黑線、正確的 UML 符號、箭頭停在外框（含 AcceptEvent 的凹口與 pin） | `public/js/pad/*.js`、`public/js/uml-bridge.js` |
| 互動編輯 | 拖曳節點與註解、重排與調整泳道、移動連線路徑、新增 / 刪除節點、連線、泳道、區域、註解，改 UML 類型、pin、guard、連線類型；復原 / 重做 | `public/js/editor.js`、`public/js/model.js` |
| 智慧初始排版 | 泳道感知 Sugiyama：去除迴圈、分層、泳道順序搜尋、交叉最小化、正交繞線。排版時保留 pin 標籤與區域需要的空間 | `public/js/layout-engine.js` |
| 結構化排版 | 由程序代數建立的圖，可改用 PrettyAD 的結構化排版（迴圈、區域、物件流的版面） | `public/js/pad/layout.js` |
| 程序代數匯入 | 「程序代數…」對話框，或範例選單中的 30 個範例 | `public/js/pad/parser.js`、`builder.js` |
| 排版儲存 | 以 JSON 儲存完整排版（含區域、pin、註解）；重新開啟時**還原排版，不重新排版** | `public/js/model.js`、`public/js/storage.js`、`server.js` |

剩下的整合問題與未完成功能見 **[docs/integration.md](docs/integration.md)**。

演算法的完整說明與實驗數據請見 **[docs/algorithm.md](docs/algorithm.md)** 與 **[docs/benchmark.md](docs/benchmark.md)**。

![編輯器畫面：圖資料，智慧初始排版](docs/images/editor.png)

![編輯器畫面：程序代數範例，pin 與物件流](docs/images/editor-process-algebra.png)

同一份輸入（泳道順序刻意打亂）：未最佳化的排版 vs. Smart Initial Placement

| 未最佳化（輸入順序，3 個交叉） | Smart layout（0 個交叉，跨泳道距離 19 → 15） |
| --- | --- |
| ![naive](docs/images/order-fulfilment-naive.svg) | ![smart](docs/images/order-fulfilment-smart.svg) |

本系統不需要任何第三方套件，只需要 Node.js 18 以上版本（執行伺服器、測試與工具時才需要）。

## 快速開始

```bash
npm start
```

開啟 <http://127.0.0.1:8080/>。儲存的圖會寫入 `data/<名稱>.json`。

也可以不啟動伺服器，直接用瀏覽器開啟 `public/index.html`。這時資料會存在瀏覽器的 localStorage，關掉瀏覽器再開仍然存在。

其他指令：

```bash
npm test
```

```bash
npm run bench
```

```bash
node tools/layout-cli.js samples/order-fulfilment.json -o out.json --svg out.svg
```

```bash
node tools/layout-cli.js --pa "i1 . ((i2 . C) alt [ok, no] (i3 . 0)) >> i4 . ◉" --structured --svg out.svg
```

| 指令 | 用途 |
| --- | --- |
| `npm test` | 43 個自動測試（排版不變量、儲存 / 還原、編輯操作、30 個程序代數範例的整合、區域 / pin / 註解） |
| `npm run bench` | 比較三種排版變體，結果寫入 `docs/benchmark.md` |
| `tools/layout-cli.js` | 命令列排版：把其他組的 JSON 或程序代數（`--pa`）轉成已排版的文件（可同時輸出 UML SVG） |

## 編輯器操作

| 功能 | 操作方式 |
| --- | --- |
| Drag Node | 拖曳節點；拖到其他泳道會自動改變所屬泳道。拖曳時會自動對齊相連節點，按住 Shift 可關閉對齊 |
| Reorder Swimlanes | 拖曳泳道標題，或點標題上的 ◀ ▶ |
| 泳道寬度 | 拖曳泳道右邊界 |
| Move Edge | 點選連線，拖曳線段中間的方形把手：水平段可上下移動，垂直段可左右移動。端點仍然連在節點上（系統會自動插入短的引出線） |
| Add Node | 「＋節點」後點擊泳道，或在泳道空白處雙擊 |
| Add Edge | 從節點下方的圓點拖曳到另一個節點，或使用「＋連線」依序點擊起點與終點 |
| 編輯屬性 | 右側面板：UML 類型（17 種）、文字、物件型別與狀態、joinSpec、pin（每行一個：`in order : Order @left`）、泳道、區域、座標、大小；連線的類型（控制流 / 物件流 / 中斷 / 例外）、guard、限制、名稱、pin |
| 區域 | 節點面板的「建立可中斷區域 / 建立結構化節點」，其他節點在「區域」欄選擇即可加入；點選區域的虛線邊框可編輯或刪除 |
| 註解 | 「＋註解」（選取節點時會附加到該節點），可拖曳 |
| 程序代數 | 「程序代數…」輸入程序代數與互動定義 JSON，選擇結構化排版或智慧排版；由程序代數建立的圖可隨時按「結構化排版」 |
| Save / Load | 「儲存」（Ctrl+S）、「開啟」、「匯入 / 匯出 JSON」、「匯出 SVG」、「PNG」 |
| 其他 | 復原 Ctrl+Z、重做 Ctrl+Y、刪除 Delete、方向鍵微調、滾輪縮放、拖曳空白處平移 |

右側的**排版品質指標**會即時顯示交叉數、箭頭穿過節點數、重疊數、彎折數、總線長與跨泳道距離，並與「自動排版當時」的數值並排比較。

## 載入規則：什麼時候會自動排版？

`ActivityModel.prepare()` 會依照輸入內容決定處理方式：

| 輸入內容 | 處理方式 |
| --- | --- |
| 所有節點都有 `x`、`y`（儲存過的檔案） | **完全還原**，不執行自動排版 |
| 部分節點有座標（例如其他工具新增了節點） | 保留既有位置，只替沒有座標的節點找空位 |
| 完全沒有座標（其他組產生的邏輯資料） | 執行 Smart Initial Placement |

只有在使用者按下「自動排版」時才會重新排版。若圖已經手動調整過，系統會先詢問；排版後仍可用「復原」還原。

## 輸入格式（給其他組）

最少只需要這些欄位：

```json
{
  "lanes": [{ "id": "customer", "name": "Customer" }, { "id": "sales", "name": "Sales" }],
  "nodes": [
    { "id": "start", "lane": "customer", "type": "initial" },
    { "id": "order", "lane": "customer", "label": "Place order" },
    { "id": "check", "lane": "sales", "label": "In stock?", "type": "decision" }
  ],
  "edges": [
    { "from": "start", "to": "order" },
    { "from": "order", "to": "check", "label": "[submit]" }
  ]
}
```

為了方便和其他組的資料整合，系統也接受常見的替代欄位名稱，例如 `swimlanes` / `partitions`、`activities`、`flows` / `transitions`、`source` / `target`、`swimlane` / `partition`、`name` / `text`、`guard`。其他未知的欄位會原封不動保留，例如對應到 ITG 的參考 id。

節點類型（`type`，即 PrettyAD 的 UML 種類）：`action`（預設）、`call`、`accept`、`acceptTime`、`send`、`raise`、`object`、`centralBuffer`、`dataStore`、`initial`、`activityFinal`、`flowFinal`、`connector`、`decision`、`merge`、`fork`、`join`。舊名稱照樣接受，例如 `final` 會對應到 `activityFinal`，`start` 對應到 `initial`。

其他 UML 欄位（都可省略）：

| 物件 | 欄位 |
| --- | --- |
| 節點 | `objectType`、`state`（物件節點，顯示為 `name : Type` 與 `[state]`）、`keyword`、`joinSpec`、`orientation`（`vertical`）、`pins: [{ id, name, type, dir: 'in'\|'out', side, role }]`、`interaction`（對應程序代數的互動 id） |
| 連線 | `kind`：`control`（預設）、`object`、`interrupt`、`exception`；`label` = guard；`constraint`；`name`（例外型別 / 中斷名稱）；`sourcePin`、`targetPin` |
| `regions` | `[{ id, kind: 'interruptible'\|'structured', label, members: [節點或區域 id] }]`。只存成員，框的大小跟著成員自動計算。連線的端點可以是區域（結構化節點） |
| `notes` | `[{ id, text, attachTo, x, y }]` |

沒有 `lanes` 的圖會使用一條不顯示的隱含泳道，畫成沒有泳道的圖。

也可以直接匯入 **PrettyAD Diagram Model**（節點有 `kind`、連線有 `source` / `target`）：有座標時保留座標，沒有座標時執行智慧初始排版。

範例輸入檔放在 `samples/`。

## 儲存格式

```json
{
  "format": "activity-diagram-layout",
  "version": 2,
  "meta": { "name": "order", "savedAt": "2026-11-27T08:00:00.000Z", "layoutState": "modified" },
  "lanes": [
    { "id": "customer", "name": "Customer", "order": 0, "x": 0, "width": 210, "height": 1270 }
  ],
  "nodes": [
    { "id": "order", "label": "Place order", "type": "action", "lane": "customer",
      "x": 255, "y": 254, "width": 110, "height": 46 }
  ],
  "edges": [
    { "id": "E3", "from": "order", "to": "receive",
      "sourcePort": { "side": "bottom", "ratio": 0.5 },
      "targetPort": { "side": "top", "ratio": 0.5 },
      "waypoints": [{ "x": 310, "y": 324 }, { "x": 505, "y": 324 }],
      "manual": false, "kind": "control" }
  ],
  "regions": [],
  "notes": []
}
```

- 版本 2 增加 `regions`、`notes` 與上表的 UML 欄位；版本 1 的檔案照常開啟。
- 由程序代數建立的圖，`meta.source` 會記錄原始的程序代數與互動定義，供「結構化排版」與之後的 process-algebra 整合使用。
- 有 pin 的連線，端點由 `sourcePin` / `targetPin` 決定，port 的 `out` 表示端點在節點外框外側的 pin 上。

- `x`、`y` 是節點左上角座標，原點在第一條泳道的左上角。
- `order` 與 `width` 決定泳道的順序與尺寸；`x` 由兩者推導出來，僅供參考。
- 連線的實際路徑為 `[sourcePort 的位置, ...waypoints, targetPort 的位置]`，只會由水平與垂直線段組成。
- `manual: true` 表示使用者手動調整過這條連線的路徑。移動節點時會保留這些控制點，只調整緊鄰端點的那一個。
- 數值以原始精度儲存（不做四捨五入），重新開啟時保證和存檔前完全一致（有自動測試驗證）。

## 專案結構

```
public/
  index.html             編輯器頁面
  css/style.css
  js/pad/*.js            PrettyAD 函式庫（靜態渲染器，原封不動複製）：UML 符號、程序代數、結構化排版、renderer
  js/uml-bridge.js       兩套程式的接合：符號尺寸、文件 → UML 繪圖模型、PrettyAD 模型 → 文件
  js/layout-engine.js    成果 1：排版引擎、A* 避障繞線、品質指標（瀏覽器與 Node 共用）
  js/model.js            資料正規化、儲存 / 還原、所有編輯操作（純函式，可測試）
  js/storage.js          儲存後端：伺服器檔案與 localStorage
  js/editor.js           成果 2：SVG 互動式編輯器
  js/samples.js          範例圖與隨機圖產生器
server.js                零依賴靜態伺服器與 REST API（/api/diagrams）
tools/                   benchmark、命令列排版、SVG 輸出、匯出範例
tests/                   node:test 自動測試
samples/                 範例輸入（沒有座標的邏輯資料）
docs/                    演算法說明、實驗結果
data/                    伺服器存檔位置
```

## REST API（server.js）

| Method | Path | 說明 |
| --- | --- | --- |
| GET | `/api/diagrams` | 列出存檔 |
| GET | `/api/diagrams/:name` | 讀取 |
| PUT | `/api/diagrams/:name` | 儲存（以暫存檔加更名的方式寫入，確保不會寫到一半） |
| DELETE | `/api/diagrams/:name` | 刪除 |
