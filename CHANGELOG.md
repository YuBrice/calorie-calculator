# 更新日誌（Changelog）

本專案所有顯著變更皆記錄於此檔案。格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/)，版本編號遵循 [語意化版本（Semantic Versioning）](https://semver.org/lang/zh-TW/)。

---

## [Unreleased]

### 新增（Added）
- 規劃後續版本迭代項目（詳見 `docs/PROJECT_MANAGEMENT.md`）。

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
