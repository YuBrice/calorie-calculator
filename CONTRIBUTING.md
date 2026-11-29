# 貢獻與開發指南（Contributing Guide）

歡迎參與或自行擴充維護「個人熱量與營養計算器」！為維持程式碼品質、計算準確性與文件一致性，請在開發與提交變更前閱讀並遵守以下規範。

---

## 1. 開發環境與工作流程

1. 確認本機已安裝 **Node.js 20+** 與 **npm 10+**。
2. 安裝相依套件並啟動開發環境：
   ```bash
   npm install
   npm run dev
   ```
3. 依據功能類型從 `main` 切出工作分支（例：`feat/...`、`fix/...`、`docs/...`）。
4. 提交變更時請遵循 **Conventional Commits**（詳見 [專案管理規範](./docs/PROJECT_MANAGEMENT.md)）。

---

## 2. 程式碼規範與 TypeScript 嚴格度

- **嚴格型別檢查**：專案啟用嚴格 TypeScript 設定，禁止使用 `any` 規避型別檢查；未知外部輸入（如 JSON 匯入）須使用 `unknown` 並經過明確型別守衛（Type Guard）驗證後才能轉型。
- **遵循分層相依方向**：
  `types` ⬅ `storage` / `domain` / `data` ⬅ `hooks` ⬅ `components`
  - 計算公式僅能寫在 `src/domain/` 的純函數中，不可把熱量或比例邏輯重複寫進 React 元件。
  - 禁止在 `src/domain/` 呼叫 `window`、`localStorage` 或任何瀏覽器 DOM API。
- **時區安全日期處理**：所有日常日期（`YYYY-MM-DD`）必須取自本機時區（`getFullYear()` / `getMonth()` / `getDate()`），嚴禁使用 `toISOString().slice(0, 10)`。
- **樣式規範**：使用 Tailwind CSS v4 Utility Classes，所有新增 UI 須同時檢視淺色（Light）與深色（Dark）模式對比度及手機螢幕 RWD 排版。
- **無警告通過檢查**：提交前必須確保以下指令全部成功且零錯誤：
  ```bash
  npm run lint
  npm run typecheck
  npm test
  npm run build
  ```

---

## 3. 單元測試要求（Vitest）

- 任何針對 `src/domain/`（BMR/TDEE、目標調整、安全下限、巨量營養素、每日進度、每週盈虧與體重預估）或 `src/storage/`（讀取容錯、JSON 匯入驗證）的新增與修改，**必須**於 `tests/` 撰寫或更新對應的 Vitest 測試。
- 測試應涵蓋：
  - 正常標準案例（男／女性、不同活動等級與飲食目標）。
  - 邊界條件（安全熱量下限 `1200 / 1500 kcal`、週一與週日跨週交界、台灣 `UTC+8` 清晨日期、空紀錄日）。
  - 異常輸入（損毀的 JSON、錯誤的 Schema 版本、缺少必要欄位的備份檔）。

---

## 4. 文件同步檢查清單（Doc Sync Checklist）

程式碼異動時，請一併檢查下列文件是否需要同步更新，避免文件與實作脫節：

- [ ] **異動計算公式、活動係數、目標加減值或手掌粗估表** ➔ 更新 [docs/NUTRITION_SPEC.md](./docs/NUTRITION_SPEC.md)。
- [ ] **異動 `AppPersistedState`、`UserProfile`、`FoodItem`、`MealEntry` 或 `STORAGE_SCHEMA_VERSION`** ➔ 更新 [docs/DATA_SCHEMA.md](./docs/DATA_SCHEMA.md)。
- [ ] **異動目錄結構、技術棧或模組相依架構** ➔ 更新 [README.md](./README.md) 與 [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)（重大決策請新增一筆 ADR）。
- [ ] **異動建置腳本、`wrangler.jsonc`、`public/_redirects` 或 CI/CD 流程** ➔ 更新 [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)。
- [ ] **完成使用者可見之新功能或修復** ➔ 於 [CHANGELOG.md](./CHANGELOG.md) 補充條目。
