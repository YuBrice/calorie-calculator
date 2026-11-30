# CI/CD 自動化流程指南（CI/CD Pipeline）

本文件說明 `YuBrice/calorie-calculator` 如何結合 **GitHub Actions**、**Dependabot** 與 **Cloudflare Pages Free Tier**，建立一套 **100% 零成本**、自動化測試、安全性稽核、煙霧測試（Smoke Test）與版本發布的完整 CI/CD 管線。

- **GitHub Repository**：`https://github.com/YuBrice/calorie-calculator`
- **正式環境網址（Production）**：`https://calorie-calculator-6pe.pages.dev`

---

## 1. 完整 CI/CD 架構流程圖

```mermaid
flowchart LR
    Local["本機開發與檢查<br/>npm run check"] --> PR["建立 Pull Request<br/>目標分支: main"]
    PR --> CI["GitHub Actions CI<br/>quality / security / build-and-smoke"]
    PR --> CFPreview["Cloudflare Pages<br/>Preview Deployment"]
    CI --> Merge["審查通過並合併至 main"]
    CFPreview --> Merge
    Merge --> CFProd["Cloudflare Pages Production<br/>https://calorie-calculator-6pe.pages.dev"]
    CFProd --> CDVerify["GitHub Actions CD Verify<br/>smoke-live 線上煙霧測試"]
    Merge --> Tag["推送語意化標籤<br/>git tag v*.*.*"]
    Tag --> Release["GitHub Actions Release<br/>打包 dist 並建立 GitHub Release"]
```

---

## 2. 工作流程與自動化設定對照表

| 檔案路徑 | 工作流程名稱 | 觸發條件 | Jobs 與主要步驟 | 免費額度與權限說明 |
| --- | --- | --- | --- | --- |
| `.github/workflows/ci.yml` | **CI** | `push` (`main`)、`pull_request` (`main`)、`workflow_dispatch` | **`quality`**（`Lint, Typecheck & Coverage`）：Node 22、`npm ci`、`npm run lint`、`npm run typecheck`、`npm run test:coverage`（輸出覆蓋率至 Job Summary）<br>**`security`**（`Production Dependency Audit`）：Node 22、`npm ci`、`npm audit --omit=dev --audit-level=high` 正式環境依賴漏洞掃描<br>**`build-and-smoke`**（`Build & Dist Smoke Check`，`needs: [quality]`）：`npm run build`、驗證 `dist/index.html` 與 `dist/_redirects`、`npm run smoke:dist`、彙整檔案大小並上傳 `dist-bundle` Artifact（保留 7 天） | Public Repo 使用 GitHub Actions **完全免費**（無限分鐘數）；`permissions: { contents: read }` |
| `.github/workflows/cd-verify.yml` | **CD Verify** | `deployment_status`（Cloudflare 部署完成事件）、`workflow_dispatch`（可手動輸入 `target_url`） | **`smoke-live`**：僅在 `workflow_dispatch` 或部署狀態為 `success` 時執行；使用 `node scripts/smoke-check.mjs --url "$TARGET_URL"` 驗證線上首頁 HTML、靜態資源 JS/CSS 及 `/weekly` SPA fallback，並將結果寫入 Job Summary | 透過 GitHub `deployment_status` 事件自動觸發，不需額外 Cloudflare API Token；`permissions: { contents: read, deployments: read }` |
| `.github/workflows/release.yml` | **Release** | `push` tags（`v*.*.*`） | **`release`**：執行 `npm ci`、`npm run lint`、`npm run typecheck`、`npm test`、`npm run build`、`npm run smoke:dist`，將 `dist/` 壓縮為 `calorie-calculator-<tag>.tar.gz` 並透過 `gh release create` 自動產生 Release Notes 與附件 | 使用 GitHub 內建 `GITHUB_TOKEN`，無需第三方金鑰；`permissions: { contents: write }` |
| `.github/dependabot.yml` | **Dependabot** | 每週定期排程 | 檢查 `/` 路徑下的 `npm` 相依套件與 `github-actions` 版本更新（同時最多開啟 5 個 PR） | GitHub 內建免費自動化相依更新 |

### 本機煙霧測試與覆蓋率腳本說明

- `scripts/smoke-check.mjs`：零外部依賴的 Node 22 ESM 腳本，同時支援 `--local`（啟動本機 `vite preview` 驗證 `dist/`）與 `--url <URL>`（含重試與退避機制，驗證線上網站）。
  - 檢查項目：
    1. `GET /` 回傳 HTTP `200`、`Content-Type` 包含 `text/html`，且 HTML 含 `<title>`（`個人熱量與營養計算器`）與 `<div id="root">`。
    2. 解析首頁引用的 `/assets/*.js` 與 `/assets/*.css`，確認皆回傳 HTTP `200`。
    3. `GET /weekly`（SPA 深層路徑）回傳 HTTP `200` 且包含 `<div id="root">`，確認 `public/_redirects`（`/* /index.html 200`）正常運作。
- **100% 免費額度保證**：
  - GitHub Public Repository 享有免費無限 GitHub Actions 執行分鐘數與免費 Dependabot。
  - Cloudflare Pages 免費方案提供無限靜態請求與無限頻寬（每月建置上限 500 次，且 `CD Verify` 直接讀取 GitHub Deployment 事件，不會重複消耗 Cloudflare 建置次數）。

---

## 3. `main` 分支保護規則與 PR 合併作業流程

為確保 `https://calorie-calculator-6pe.pages.dev` 永遠處於可穩定運行狀態，建議於 GitHub Repository **Settings ➔ Branches ➔ Branch protection rules**（或 Rulesets）針對 `main` 設定以下保護規則：

1. **Require a pull request before merging**：禁止直接 `push` 至 `main`，所有變更一律經由 `feat/*`、`fix/*`、`docs/*` 分支開立 PR。
2. **Require status checks to pass before merging**：勾選必要檢查 Jobs（依 GitHub Actions 顯示名稱）：
   - `Lint, Typecheck & Coverage`（`quality`）
   - `Production Dependency Audit`（`security`）
   - `Build & Dist Smoke Check`（`build-and-smoke`）
3. **Require branches to be up to date before merging**：合併前先同步最新 `main`，避免合併後出現衝突或測試失效。

### 標準開發與合併流程

1. 本機開發完成後，執行單一整合驗證指令：
   ```bash
   npm run check
   ```
   （依序執行 `lint` ➔ `typecheck` ➔ `test:coverage` ➔ `build` ➔ `smoke:dist`）
2. 推送分支至 GitHub 並依 `.github/PULL_REQUEST_TEMPLATE.md` 填寫 PR 說明。
3. 確認 GitHub Actions `CI` 三個 Jobs 全數綠燈，並檢視 Cloudflare Pages 產生的 Preview URL 畫面正常。
4. 合併 PR 至 `main` ➔ Cloudflare Pages 自動部署正式站 ➔ `CD Verify`（`smoke-live`）自動驗證線上版通過。
5. 若需發布正式版本號，更新 `CHANGELOG.md` 與 `package.json` 後推送標籤（例如 `git tag -a v0.2.0 -m "Release v0.2.0" && git push origin v0.2.0`），觸發 `Release` 工作流程。

---

## 4. Cloudflare Pages 快速回滾流程

當正式環境（`https://calorie-calculator-6pe.pages.dev`）出現未預期的問題時，可視情境採用以下兩種零停機回滾方式：

### 方式一：Cloudflare Dashboard 即時回滾（Instant Rollback，數秒內完成）

1. 登入 [Cloudflare Dashboard](https://dash.cloudflare.com/) ➔ **Workers & Pages** ➔ 選取 **`calorie-calculator`**。
2. 切換至 **Deployments** 分頁，找到上一個正常的歷史正式部署（Production）。
3. 點擊右側選單（`...`）➔ **Rollback to this deployment**，即刻將線上流量切回舊版靜態檔案。

> **注意**：Instant Rollback 僅切換線上托管版本，GitHub `main` 分支程式碼不會自動倒退；若需從源頭修正，請接著執行方式二。

### 方式二：透過 `git revert` 安全回復 `main`

1. 在本機或 GitHub PR 執行還原導致問題的 Commit：
   ```bash
   git checkout main
   git pull origin main
   git revert <有問題的_COMMIT_SHA>
   git push origin main
   ```
2. 推送後將重新觸發完整的 `CI`、Cloudflare Pages 重新建置部署與 `CD Verify` 線上煙霧測試。

---

## 5. 常見 CI/CD 排錯檢查表

| 異常階段 | 常見症狀 | 排查方向與解決方式 |
| --- | --- | --- |
| **`quality`（覆蓋率未達標）** | `Vitest` 報告 `lines / functions / statements` 低於 `80%` | 檢查 `vitest.config.ts` 的涵蓋範圍（`src/domain/**`、`src/storage/**`），為新增邏輯補齊 `tests/` 單元測試後重跑 `npm run test:coverage`。 |
| **`security`（`npm audit` 失敗）** | 出現 High / Critical 等級套件漏洞 | 先執行 `npm audit --omit=dev --audit-level=high` 確認正式環境依賴是否受影響；若為可升級套件請執行 `npm update <pkg>` 或調整 `package.json` 版本後重新生成 `package-lock.json`。 |
| **`build-and-smoke`（`_redirects` 遺失）** | `grep -q "index.html 200" dist/_redirects` 失敗或 `/weekly` 回傳 404 | 確認 `public/_redirects` 存在且內容為 `/* /index.html 200`，且 `vite.config.ts` 未停用 `publicDir`。 |
| **`smoke-live`（線上連線超時或失敗）** | `CD Verify` 無法抓到新版資源或回傳非 200 | 確認 Cloudflare Pages 部署狀態是否為 `Success`；若剛切換自訂網域或 DNS 尚在傳播，可至 GitHub Actions 手動觸發 **CD Verify**（`workflow_dispatch`）並填入目標 URL 重測。 |
| **`release`（Tag 無法建立 Release）** | `gh release create` 權限不足或 Tag 名稱不符 | 確認標籤符合 `v*.*.*` 格式（例如 `v0.1.0`），並檢查 `.github/workflows/release.yml` 已設定 `permissions: { contents: write }`。 |
