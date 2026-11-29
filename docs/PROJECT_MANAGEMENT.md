# 專案管理與維護規範（Project Management）

本文件建立「個人熱量與營養計算器」於 GitHub 上長期維運與功能迭代的標準作業規範，包含檔案管理慣例、Git 分支策略、Conventional Commits、PR 審查檢查清單、版本發布流程與可重用文件範本。

---

## 1. 檔案管理與模組歸位慣例

新增或調整檔案時，請嚴格依照既有目錄職責歸位，避免根目錄與 `src/` 雜亂：

- **純計算與商業邏輯** ➔ 放進 `src/domain/`，並於 `tests/` 建立對應 `.test.ts`。
- **食物庫與預設設定** ➔ 放進 `src/data/`。
- **瀏覽器儲存與備份還原** ➔ 放進 `src/storage/`，異動資料格式須同步更新 `docs/DATA_SCHEMA.md`。
- **共享型別契約** ➔ 放進 `src/types/`。
- **UI 元件** ➔ 依功能分組放進 `src/components/{layout,dashboard,weekly,profile}/`，不可把多頁大元件直接堆在 `src/` 根層。
- **專案文件** ➔ 技術規格放進 `docs/`；版本變動記錄於 `CHANGELOG.md`；開發規約維護於 `CONTRIBUTING.md`。

---

## 2. Git 分支策略（Branching Strategy）

採用精簡穩定的 **GitHub Flow**，適合個人或小型團隊快速發布至 Cloudflare Pages：

| 分支類型 | 命名規則 | 用途說明 |
| --- | --- | --- |
| **主分支** | `main` | 永遠保持可建置、通過測試、可部署至正式環境的穩定分支 |
| **新功能分支** | `feat/<簡短名稱>` | 開發新功能（例：`feat/hand-portion-estimator`、`feat/weekly-chart`） |
| **修復分支** | `fix/<問題描述>` | 修復 Bug 或計算邊界錯誤（例：`fix/utc-date-offset`） |
| **文件分支** | `docs/<文件主題>` | 僅更新或擴充 Markdown 文件（例：`docs/update-nutrition-spec`） |

> 開發完成後透過 Pull Request（PR）合併回 `main`，合併後建議刪除已合併之短期分支。

---

## 3. Commit 訊息規範（Conventional Commits）

所有 Commit 訊息必須符合 `<type>(<scope>): <簡潔繁體中文或英文描述>` 格式，以利追蹤變更與整理 `CHANGELOG.md`：

| Type | 適用情境 | 範例 |
| --- | --- | --- |
| `feat:` | 新增功能或使用者可見特性 | `feat(weekly): 新增每週體重變化預估卡片` |
| `fix:` | 修復程式錯誤或計算問題 | `fix(domain): 修正清晨 UTC+8 跨日判斷錯誤` |
| `docs:` | 僅變更文件（README、docs/ 等） | `docs(deploy): 補充 Cloudflare Pages CI 金鑰設定步驟` |
| `refactor:` | 重構程式碼（不改變外部行為與結果） | `refactor(hooks): 抽離食物搜尋篩選邏輯` |
| `test:` | 新增或修正單元測試 | `test(domain): 補充女性低於 1200 kcal 安全下限測試` |
| `chore:` | 套件升級、設定檔、CI 調整等雜項 | `chore(ci): 更新 GitHub Actions Node 版本至 22` |

---

## 4. Pull Request（PR）檢查清單

合併進 `main` 前，開發者／審查者須確認以下所有項目：

- [ ] **品質門檻全數通過**：本機與 GitHub Actions CI 均通過 `npm run lint`、`npm run typecheck`、`npm test`、`npm run build`。
- [ ] **架構邊界未破壞**：UI 元件未直接存取 `localStorage` 或複製 `domain` 計算公式。
- [ ] **時區安全**：所有日期計算皆使用本機 `YYYY-MM-DD`，無任何 `toISOString()` 日期截斷。
- [ ] **測試覆蓋**：新增或修改 `src/domain/`、`src/storage/` 邏輯時，已附上對應單元測試。
- [ ] **文件同步**：若變更營養公式、資料 Schema 或部署方式，已同步更新對應 `docs/*.md` 與 `CHANGELOG.md`（`[Unreleased]` 區段）。
- [ ] **深色模式與行動裝置排版**：畫面於手機寬度與 Dark Mode 下無破版或低對比文字。

---

## 5. 版本編號與發布標籤（SemVer & Release Tagging）

本專案遵循 **語意化版本控制（Semantic Versioning, `MAJOR.MINOR.PATCH`）**：

- **MAJOR（主版本，例 `1.0.0`）**：破壞性資料結構變更且無法向後相容，或重大產品里程碑改版。
- **MINOR（次版本，例 `0.2.0`）**：向下相容的新增功能（如新增飲食匯出 CSV、圖表分析頁）。
- **PATCH（修訂版本，例 `0.1.1`）**：向下相容的錯誤修正、文案微調或效能最佳化。

### 發布步驟

1. 將 `CHANGELOG.md` 中 `[Unreleased]` 的內容整理並標記為新版本號 `[x.y.z] - YYYY-MM-DD`。
2. 更新 `package.json` 的 `"version"` 欄位。
3. 提交發布 Commit：`chore(release): v0.1.0`。
4. 建立 Git Annotated Tag 並推送至 GitHub：
   ```bash
   git tag -a v0.1.0 -m "Release v0.1.0"
   git push origin main --tags
   ```

---

## 6. 可重用專案管理範本

### 範本 A：功能規格書（Feature Spec Template）

```markdown
## 功能名稱：<簡短名稱>

- **負責人 / 提出日期**：@username / YYYY-MM-DD
- **目標與背景**：解決使用者什麼痛點？為何現在要做？
- **影響模組**：
  - `src/types/`：是否新增型別或欄位？
  - `src/domain/`：需要哪些純函數與邊界條件？
  - `src/storage/`：是否影響 `AppPersistedState` 版本？
  - `src/components/`：UI 呈現位置與互動流程
- **驗收標準（Acceptance Criteria）**：
  1. ...
  2. ...
- **測試計畫**：列出需補齊的 Vitest 測試案例。
```

### 範本 B：錯誤回報單（Bug Report Template）

```markdown
## 問題摘要：<一句話描述異常現象>

- **發生環境**：瀏覽器版本 / 裝置（桌面或手機）/ 網址或分支版本
- **重現步驟**：
  1. 前往 ...
  2. 輸入 / 點擊 ...
  3. 觀察到 ...
- **預期結果**：應該顯示或計算出什麼結果？
- **實際結果**：實際發生了什麼（可附上 Console 錯誤或脫敏後的 JSON 備份片段）？
- **補充線索**：例如是否發生於台灣時間凌晨 00:00–08:00、是否剛匯入舊版備份等。
```

### 範本 C：每週回顧與定期維護清單（Weekly Retrospective / Maintenance Checklist）

```markdown
## 週期回顧：YYYY-MM-DD ～ YYYY-MM-DD

- [ ] 檢視本週已合併 PR 與未完成 Issue 優先順序
- [ ] 確認 `main` 分支 GitHub Actions CI 皆為綠燈
- [ ] 確認 Cloudflare Pages 線上預覽與正式站運作正常
- [ ] 檢查是否有過時或待合併的相依套件安全更新（`npm audit`）
- [ ] 確認 `CHANGELOG.md` 的 `[Unreleased]` 區段已反映近期變動
- [ ] 下週預計推進項目（最多 1–3 項核心任務）：
  1. ...
```
