# 更新日誌（Changelog）

本專案所有顯著變更皆記錄於此檔案。格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)，版本編號遵循 [語意化版本（Semantic Versioning）](https://semver.org/lang/zh-TW/)。

---

## [Unreleased]

### 新增（Added）
- **完整免費 CI/CD 自動化管線**：
  - 升級 `.github/workflows/ci.yml` 為多階段流水線（`quality` 覆蓋率檢查、`security` 依賴安全稽核、`build-and-smoke` 產物驗證與 Artifact 上傳）。
  - 新增 `.github/workflows/cd-verify.yml`（`CD Verify`），於 Cloudflare Pages 部署成功後自動觸發 `smoke-live` 線上煙霧測試。
  - 新增 `.github/workflows/release.yml`，推送 `v*.*.*` SemVer 標籤時自動驗證建置、打包 `dist/` 並建立 GitHub Release。
  - 新增 `scripts/smoke-check.mjs`（支援本機 `--local` 與線上 `--url` 驗證首頁、靜態資源與 `/weekly` SPA fallback）以及 `npm run test:coverage`、`npm run smoke:dist`、`npm run check` 指令。
  - 新增 `.github/dependabot.yml`、繁體中文 PR 範本（`.github/PULL_REQUEST_TEMPLATE.md`）與 Issue 範本（`.github/ISSUE_TEMPLATE/`）。
- **文件補齊與更新**：
  - 新增 [docs/CICD.md](./docs/CICD.md)，說明完整 CI/CD 流程圖、分支保護規則、Cloudflare Pages 快速回滾與排錯指南。
  - 更新 `README.md` 與 `docs/DEPLOYMENT.md`，加入 CI 徽章、正式站網址（`https://calorie-calculator-6pe.pages.dev`）、新驗證腳本與回滾說明。

---

## [0.1.0] - 2026-11-29

### 新增（Added）
- **核心熱量與營養計算引擎（`src/domain/`）**：
  - 實作 Mifflin-St Jeor BMR 公式與五級活動係數（`1.2` – `1.9`）TDEE 計算。
  - 支援六種體態目標調整（積極減脂 `-500`、溫和減脂 `-300`、維持 `0`、溫和增肌 `+200`、標準增肌 `+350`、自訂熱量），並提供安全下限保護指引（女性 `>= 1200 kcal`、男性 `>= 1500 kcal`）。
  - 支援五種巨量營養素比例預設（均衡、高蛋白、低碳水、高碳水、自訂）與克數換算。
  - 實作每日攝取進度狀態判定（`under` / `near` / `on_target` / `over`）與以本機時區週一至週日為區間的每週熱量盈虧及預估體重變化計算（`7,700 kcal ≈ 1 kg`）。
- **台灣常見食物模板與手掌粗估（`src/data/`）**：
  - 內建台灣常見外食、便當、超商餐食、蛋白與主食模板，支援手掌視覺份量快速粗估。
- **純前端資料持久化與備份（`src/storage/`）**：
  - 以 `localStorage` 儲存 `AppPersistedState`（`STORAGE_SCHEMA_VERSION = 1`），支援一鍵匯出與驗證匯入 JSON 備份檔。
- **互動式使用者介面（`src/components/`）**：
  - 建立每日儀表板、餐次紀錄、每週熱量盈虧趨勢檢視、個人目標設定頁與淺色／深色主題切換。
- **工程品質與免費部署基礎設施**：
  - 設定 Vite 6、React 19、TypeScript 5、Tailwind CSS v4、ESLint 9、Vitest 單元測試及 GitHub Actions CI。
  - 配置 Cloudflare Pages Free Tier 所需之 `wrangler.jsonc` 與 `public/_redirects`（SPA 路由回退）。
- **完整繁體中文專案文件（`docs/`）**：
  - 建立 `README.md`、`CONTRIBUTING.md`、`CHANGELOG.md` 與 `docs/` 下架構、營養規格、資料 Schema、專案管理及部署指南。
