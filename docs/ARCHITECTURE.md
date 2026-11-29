# 系統架構與設計決策（Architecture & ADR）

本文件說明「個人熱量與營養計算器」的系統分層架構、資料流向、模組職責邊界、單向相依原則，以及純前端零成本部署的架構決策紀錄（ADR）。

---

## 1. 系統架構與資料流（Data Flow）

本系統採用嚴格分層的單向資料流架構，將**畫面呈現（UI）**、**狀態協調（Hooks）**、**純函數領域引擎（Domain）**與**本機持久化（Storage）**徹底解耦：

```text
+-------------------------------------------------------------------+
|                        UI Components Layer                        |
|   src/components/{layout, dashboard, weekly, profile} & App.tsx   |
+---------------------------------+---------------------------------+
                                  | 呼叫狀態與操作事件
                                  v
+-------------------------------------------------------------------+
|                         Application Hooks                         |
|                       src/hooks/ (狀態協調)                        |
+----------------+---------------------------------+----------------+
                 |                                 |
   呼叫純函數計算 |                                 | 讀取 / 寫入狀態
                 v                                 v
+---------------------------------+   +-----------------------------+
|     Domain Engine & Catalog     |   |        Storage Layer        |
|   src/domain/  &  src/data/     |   |  src/storage/ (localStorage |
|  (BMR/TDEE/週統計/食物粗估模板)   |   |   + JSON 匯出與匯入驗證)      |
+----------------+----------------+   +--------------+--------------+
                 |                                   |
                 +-----------------+-----------------+
                                   | 共用核心型別契約
                                   v
+-------------------------------------------------------------------+
|                         Shared Type Contracts                     |
|              src/types/ (nutrition.ts, food.ts, storage.ts)       |
+-------------------------------------------------------------------+
```

### 典型運作流程範例

1. **初始化載入**：`Hooks` 透過 `src/storage/localStorage.ts` 的 `loadAppState()` 從瀏覽器 `localStorage` 讀取 `AppPersistedState`；若無資料或損毀則回退至 `src/data/` 預設個人資料。
2. **計算營養目標**：`Hooks` 將 `UserProfile` 傳入 `src/domain/` 的純函數引擎，計算出 `NutritionTargets`（BMR、TDEE、目標熱量與巨量營養素克數）。
3. **新增餐點紀錄**：使用者於 `dashboard` 元件選擇台灣常見食物模板或手掌粗估份數，觸發 Hook 新增 `MealEntry`，隨即重算當日 `DailyProgress` 與本週 `WeeklySummary`。
4. **自動持久化**：狀態變更後，`Hooks` 呼叫 `saveAppState()` 將最新 `AppPersistedState` 寫入 `localStorage`；使用者亦可透過 `backup.ts` 匯出或匯入 JSON 檔案。

---

## 2. 模組職責與相依方向規則

為避免循環相依與邏輯散落於 UI 元件中，所有模組必須遵守以下**單向相依規則**：

```text
types  <--  storage & domain & data  <--  hooks  <--  components
```

### 各層職責邊界

| 層級 | 路徑 | 職責說明 | 允許相依 | 禁止相依 |
| --- | --- | --- | --- | --- |
| **型別層** | `src/types/` | 定義全站共享的型別、介面與 Schema 常數（`STORAGE_SCHEMA_VERSION`） | 無（最底層） | 任何其他 `src/*` 模組 |
| **領域層** | `src/domain/` | 純函數營養計算、每日／每週彙總、本機時區日期處理；**不得**存取 `window` 或 `localStorage` | `src/types/` | `storage`、`hooks`、`components`、React |
| **資料層** | `src/data/` | 預設使用者資料、台灣常見餐點模板、手掌份量粗估對照資料 | `src/types/` | `storage`、`hooks`、`components`、React |
| **儲存層** | `src/storage/` | 封裝 `localStorage` 讀寫、SSR 防護、JSON 備份序列化與結構驗證 | `src/types/` | `domain`、`hooks`、`components`、React |
| **Hook 層** | `src/hooks/` | 管理 React 狀態、串接 `domain` 計算、`data` 查詢與 `storage` 同步 | `types`、`domain`、`data`、`storage` | `components` |
| **元件層** | `src/components/` | 純 UI 呈現與使用者互動，僅透過 props 或 `hooks` 取得資料與派發事件 | `types`、`hooks`、`data`（展示用常數）、子元件 | 直接存取 `localStorage` 或複製公式計算 |

> **維護原則**：任何營養公式修改或新增，必須只寫在 `src/domain/` 並附帶對應單元測試（`tests/`），嚴禁在 `.tsx` 元件內重複撰寫計算式。

---

## 3. 純前端零成本設計理念

本專案鎖定「個人使用、隱私優先、零維運成本」的設計目標：

1. **無後端與無資料庫**：不建立 API Server、不依賴雲端資料庫或第三方登入服務，徹底免除主機月租費、資料庫維護與資安外洩風險。
2. **資料主權歸使用者所有**：所有身高體重與飲食紀錄均保存在使用者本機瀏覽器 `localStorage`，並提供標準化 JSON 備份檔，方便跨裝置遷移或長期封存。
3. **極致靜態託管**：建置產物（`dist/`）為純 HTML/CSS/JS 靜態檔案，部署於 **Cloudflare Pages 免費方案**即可享有無限靜態請求與全球 CDN 加速。
4. **可測試性優先**：將所有業務邏輯抽離為無副作用（Pure Function）的 `src/domain/` 模組，使 Vitest 可在數百毫秒內完成所有營養計算與邊界案例驗證。

---

## 4. 架構決策紀錄（Architecture Decision Records, ADR）

### ADR-001：採用純前端架構與 `localStorage` 持久化

- **狀態**：已採納（Accepted）
- **背景**：個人熱量追蹤工具需要高頻率開啟記錄，但不希望引入帳號註冊門檻與每月雲端資料庫費用。
- **決策**：完全不建置後端服務，採用瀏覽器 `localStorage` 搭配版本化 `AppPersistedState`（`version = 1`）與 JSON 匯出／匯入功能。
- **影響**：
  - 正面：零伺服器成本、離線／弱網環境載入極快、個人隱私資料不上傳第三方。
  - 負面／緩解：清除瀏覽器資料會遺失紀錄，因此 UI 必須顯著提供「JSON 備份匯出／還原」功能，並透過 `Schema` 版本號支援未來升級遷移。

### ADR-002：採用本機時區 `YYYY-MM-DD` 作為日期鍵值（禁止使用 UTC `toISOString()`）

- **狀態**：已採納（Accepted）
- **背景**：台灣位於 `UTC+8`，若於清晨 00:00–07:59 使用 `new Date().toISOString().slice(0, 10)`，會取得前一日的 UTC 日期，導致早餐紀錄錯歸至昨天，進而影響每日與每週一至週日的盈虧統計。
- **決策**：所有 `MealEntry.date` 與週區間邊界計算統一透過 `src/domain/` 的本機時區日期格式化工具產出 `YYYY-MM-DD`。
- **影響**：確保跨午夜與清晨記錄永遠對應使用者當下所在時區的正確日期與週次。

### ADR-003：選用 Vite 6 + React 19 + TypeScript 5 + Tailwind CSS v4 部署於 Cloudflare Pages

- **狀態**：已採納（Accepted）
- **背景**：專案需具備現代化型別安全、快速開發體驗，並能在免費靜態託管平台穩定運行。
- **決策**：採用 Vite 6 + Tailwind CSS v4 進行靜態建置，並於 `public/_redirects` 設定 `/* /index.html 200` 支援 SPA 路由，同時配置 `wrangler.jsonc` 供 Cloudflare Pages 部署。
- **影響**：開發與建置流程標準化，且可無縫切換 Cloudflare Dashboard Git 整合或 GitHub Actions 自動部署。

---

## 5. 可重用 ADR 範本（新增決策時請複製使用）

```markdown
### ADR-XXX：<簡短描述架構決策標題>

- **狀態**：提議中（Proposed） / 已採納（Accepted） / 已取代（Superseded by ADR-YYY）
- **背景**：說明此決策要解決的問題、限制條件或技術債脈絡。
- **決策**：清楚陳述最終選擇的方案與具體作法。
- **替代方案**：列出曾評估但未採納的方案與捨棄原因。
- **影響**：
  - 正面效益：...
  - 負面權衡與緩解措施：...
```
