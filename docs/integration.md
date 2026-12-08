# 整合報告：靜態 + 動態 Activity Diagram（Stage 1）

## 1. 整合了什麼

| 來源 | 版本 |
| --- | --- |
| 靜態渲染器 [julie0128ni/pretty-activity-diagrams](https://github.com/julie0128ni/pretty-activity-diagrams) `final-app` | commit `570edd5` |
| 動態編輯器（本 repo 原本的內容） | commit `30f3f2f` |

### 架構

```
                 程序代數 + 互動定義                 其他組的 JSON / PrettyAD 模型 / 舊存檔
                        │ parser.js, builder.js (PrettyAD)            │
                        ▼                                             ▼
             PrettyAD 語意模型 ──(uml-bridge.fromPadModel)──►  唯一的文件格式（model.js）
             （或 PrettyAD 結構化排版後的模型）                  lanes / nodes / edges / regions / notes
                                                                │        ▲
                        智慧初始排版 layout-engine.js ◄──────────┤        │ 編輯操作（拖曳、連線、
                        （符號尺寸由 PrettyAD symbols 提供）       │        │ 泳道、區域、pin、註解）
                                                                ▼        │
                         uml-bridge.toPadModel ──► PrettyAD renderer ──► 畫布（加上不可見的點擊層與選取外框）
                                                                     └─► 匯出 SVG / PNG
```

### 整合的重點決定

1. **只有一種資料表示。** 動態編輯器的文件格式（左上角座標、泳道、port + waypoints）擴充了 PrettyAD 的 UML 屬性，成為唯一格式。PrettyAD 的 Diagram Model 只作為繪圖時的中間格式，不另外儲存。
2. **畫面由靜態渲染器繪製。** 編輯器原本的繪圖程式已移除。畫布、匯出 SVG / PNG、命令列 `render-svg.js` 都使用同一個 PrettyAD renderer，所以畫面與匯出一致。編輯器只在上面加不可見的點擊區域與彩色的選取外框，所以 UML 圖本身維持白底黑線。
3. **符號尺寸只有一個來源。** 排版引擎透過 `setNodeSizer` 使用 PrettyAD 的符號尺寸，排版保留的空間與實際畫出的符號一致。pin 標籤、決策標籤與區域邊距會加在排版間距中（`nodeMargin`）。
4. **PrettyAD 原始碼不修改。** `public/js/pad/` 是原封不動的複製，所有接合都在 `uml-bridge.js`。唯一的調整是用函式庫自己的擴充點 `symbols.register` 把決策節點的標籤移到左上方，避免和 guard 重疊。
5. **區域只存成員。** 可中斷區域與結構化節點只記錄成員，框的位置由成員計算。拖曳節點時區域會跟著變，以區域為端點的連線（例外處理）也保持接在外框上。
6. **兩種自動排版。** 智慧排版（動態版，適用任何圖）與結構化排版（靜態版，僅適用由程序代數建立的圖，迴圈、區域與物件流的版面較好）。結構化排版只更新位置，不會覆蓋使用者修改的文字。

## 2. 驗證

- `npm test`：43 個測試全部通過。其中 11 個是新的整合測試（`tests/integration.test.js`）：
  - 30 個有效的程序代數範例，以兩種排版匯入後都能產生合法的繪圖模型。
  - 4 個無效範例會被拒絕並顯示原因。
  - 儲存後重新開啟，繪圖完全相同（含區域、pin、註解）。
  - 結構化排版保留 PrettyAD 的座標。
  - 符號尺寸與排版尺寸一致。
  - 版本 1 的舊存檔可以開啟。
  - 箭頭停在 AcceptEvent 的凹口與 pin 上。
  - 區域跟著成員移動，空的區域會被刪除。
  - 智慧排版時區域不重疊，非成員也不會在區域內。
  - 可匯入 PrettyAD 模型。
  - 註解會跟著泳道重排。
- 以 Chromium（Playwright）實際操作測試：
  - 拖曳節點跨泳道後，所屬泳道改變、連線跟著更新，並可復原。
  - 在面板上改變節點類型。
  - 點選連線與區域。
  - 儲存後重新開啟，繪圖完全相同。
  - 匯出的 SVG 可被瀏覽器解析。
  - 智慧排版與結構化排版可以來回切換。
  - 過程中沒有任何主控台錯誤。

## 3. 尚未解決的整合問題與未完成功能

| # | 問題 | 影響 / 目前的處理 |
| --- | --- | --- |
| 1 | **智慧排版不認識區域。** 它是分層排版，區域成員不一定排在一起。排版後會把非成員推出區域外（先往旁邊移，不行再往下移）。 | 結果是合法的 UML，但含區域的圖，連線常比結構化排版更繞。由程序代數建立的圖預設使用結構化排版。 |
| 2 | **巢狀泳道與泳道維度。** 文件只有一層泳道，巢狀分區（`Shop / Sales`）與維度（`Role: A`）會攤平成名稱含路徑的單層泳道。 | 圖仍然正確，但沒有 PrettyAD 那種上下疊放的標題列。 |
| 3 | **結構化排版只能用於由程序代數建立、而且結構沒有被修改的圖。** 新增或刪除過節點時，結構化排版會依程序代數重建整張圖（會先詢問，也可以復原）。 | 編輯後的結構不會寫回程序代數，也就是沒有「圖 → 程序代數」的反向轉換。這屬於之後的 process-algebra 共同模型的工作。 |
| 4 | **垂直方向的分叉 / 匯合（`orientation: vertical`）** 可以畫出來，但智慧排版的 port 分配仍以水平 bar 為準。 | 垂直 bar 的連線可能較繞，需要手動調整。 |
| 5 | **pin 的位置**由 PrettyAD 自動決定（`side`、`offset`），編輯器不能拖曳個別 pin，只能在面板指定邊（`@left` 等）。 | — |
| 6 | fork / join bar 只有 6 px 粗、起始節點直徑 18 px，都很小，所以點擊區域有額外放大。縮放很小時仍不容易點中。 | — |
| 7 | frankgdi/activity-diagram 格式的匯入（PrettyAD `interop.js`）沒有併入。它的欄位名稱和本系統的文件格式相同（`type`、`from` / `to`），自動判斷會誤判。 | 需要時可加上明確的「匯入 frankgdi JSON」選項。 |
| 8 | 文字寬度採用 Arial 的字寬表（PrettyAD）。系統沒有 Arial 時，文字可能比框略寬或略窄。 | 與原靜態版相同。 |

## 4. Stage 2（三圖整合）的準備

- 依作業規定，Stage 2 以 **State Machine 組的系統為基底**。本元件可以這樣接入：
  - 載入 `public/js/pad/*.js`、`layout-engine.js`、`uml-bridge.js`、`model.js`。
  - `ActivityModel` 是純函式，沒有 DOM 依賴，也可以在 Node 中使用。
  - 編輯器 UI（`editor.js`）目前直接使用 `#canvas` 等 DOM id。接入共同外殼時，需要把它包成 `mount(container)` 形式的元件，這是 Stage 2 的第一件工作。
- 共用介面的建議：
  - 每種圖提供 `prepare(input)`、`serialize(doc)`、`toDrawing(doc)`、`exportSVG()` 與 `mount(container)`。
  - 存檔格式都帶 `format` 與 `version` 欄位。
  - 共用工具列：儲存、開啟、匯入、匯出、復原、重做、縮放。
- 節點保留 `interaction` 欄位（程序代數的互動 id），文件的 `meta.source` 保留原始程序代數，作為之後接上共同 process-algebra 模型的連結點。
