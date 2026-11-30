# 個人熱量與營養計算器（Calorie Tracker）

[![CI](https://github.com/YuBrice/calorie-calculator/actions/workflows/ci.yml/badge.svg)](https://github.com/YuBrice/calorie-calculator/actions/workflows/ci.yml)

- **線上體驗網址**：[https://calorie-calculator-6pe.pages.dev](https://calorie-calculator-6pe.pages.dev)
- **GitHub Repository**：[https://github.com/YuBrice/calorie-calculator](https://github.com/YuBrice/calorie-calculator)

一款專為個人日常飲食管理打造的純前端熱量與營養追蹤網頁應用，採用台灣常見飲食習慣設計，支援 **BMR / TDEE 計算**、**手掌與常見餐點營養粗估**、**個人化巨量營養素建議**、**每日進度追蹤**與**每週熱量盈虧及體重變化預估**。

所有資料皆儲存於瀏覽器本機（`localStorage`），並支援 JSON 匯出／匯入備份，**零後端維運成本**，可直接部署於 **Cloudflare Pages 免費方案**並透過 GitHub 管理版本。

---

## 核心功能

- **個人化熱量計算（BMR / TDEE）**：依據性別、年齡、身高、體重與活動量（Mifflin-St Jeor 公式），自動計算基礎代謝率（BMR）、每日總消耗熱量（TDEE）與目標熱量，並內建安全熱量下限提醒（女性 `>= 1200 kcal`、男性 `>= 1500 kcal`，自訂模式除外）。
- **營養粗估與台灣常見餐點模板**：支援「手掌視覺粗估法」（拳頭澱粉、掌心蛋白質、大拇指油脂）與台灣常見外食／便當／超商／手搖飲模板，不需精密電子秤也能快速記錄飲食。
- **個人化營養素攝取建議**：提供均衡飲食、高蛋白、低碳水、高碳水與自訂比例預設，即時換算每日蛋白質、碳水化合物與脂肪克數目標（4 / 4 / 9 kcal/g）。
- **每日熱量攝取進度條**：分餐次（早餐、午餐、晚餐、點心）記錄飲食，視覺化呈現熱量達成率、剩餘熱量與狀態燈號（偏低 `<85%`、接近 `85–95%`、達標 `95–105%`、超標 `>105%`）。
- **每週熱量盈餘／赤字與預估體重變化**：以使用者本機時區（例如台灣 `UTC+8`）的「週一至週日」為計算區間，統計相對於目標熱量與 TDEE 的累積盈虧，並以 `7,700 kcal ≈ 1 kg` 推估本週體重變化趨勢。
- **本機儲存與 JSON 備份還原**：100% 用戶端運作，不需註冊帳號或資料庫，可隨時匯出完整 JSON 備份或從備份檔還原。

---

## 技術棧（Tech Stack）

| 類別 | 採用技術 | 說明 |
| --- | --- | --- |
| 建置工具 | **Vite 6** | 快速開發伺服器與靜態資源打包 |
| 前端框架 | **React 19** | 函數式元件與 Hooks 狀態管理 |
| 程式語言 | **TypeScript 5** | 嚴格型別檢查與領域模型契約 |
| 樣式系統 | **Tailwind CSS v4** | 原生 CSS `@import "tailwindcss"` 與深色模式支援 |
| 圖示庫 | **Lucide Icons (`lucide-react`)** | 輕量一致的向量 UI 圖示 |
| 測試框架 | **Vitest** | 領域邏輯與儲存層單元測試 |
| 資料儲存 | **`localStorage` + JSON 備份** | 純前端持久化，零伺服器與資料庫成本 |
| 部署與託管 | **GitHub + Cloudflare Pages Free Tier** | 無限靜態流量與自動 CI/CD 部署 |

---

## 目錄結構

```text
.
├── .github/
│   ├── ISSUE_TEMPLATE/     # 繁體中文 Bug / Feature Issue 範本
│   ├── workflows/          # GitHub Actions CI / CD Verify / Release 工作流程
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── dependabot.yml      # 每週自動檢查 npm 與 Actions 更新
├── docs/                   # 專案架構、營養公式、資料結構、CI/CD、專案管理與部署文件
│   ├── ARCHITECTURE.md
│   ├── CICD.md
│   ├── DATA_SCHEMA.md
│   ├── DEPLOYMENT.md
│   ├── NUTRITION_SPEC.md
│   └── PROJECT_MANAGEMENT.md
├── public/                 # 靜態資源與 Cloudflare Pages SPA 路由設定（_redirects）
├── scripts/                # 自動化驗證腳本（smoke-check.mjs 本機與線上煙霧測試）
├── src/
│   ├── types/              # TypeScript 核心型別定義（nutrition / food / storage）
│   ├── storage/            # localStorage 讀寫與 JSON 匯出／匯入驗證
│   ├── domain/             # 純函數營養計算引擎（BMR / TDEE / 每日與每週彙總 / 本機日期）
│   ├── data/               # 台灣常見食物模板、手掌粗估基準與預設個人資料
│   ├── hooks/              # React 狀態管理與跨模組協調 Hooks
│   ├── components/
│   │   ├── layout/         # 頁首、導覽列、主題切換與備份還原操作列
│   │   ├── dashboard/      # 每日熱量進度條、巨量營養素儀表、快速新增與餐次紀錄清單
│   │   ├── weekly/         # 週一至週日熱量盈虧圖表、明細與體重變化預估
│   │   └── profile/        # 個人基本資料、活動量、減脂／增肌目標與營養比例設定
│   ├── index.css           # Tailwind CSS v4 入口與主題樣式 Token
│   ├── main.tsx            # React 19 應用程式掛載入口
│   └── App.tsx             # 主畫面佈局與分頁切換
├── tests/                  # Vitest 單元測試（領域計算、日期處理、儲存驗證）
├── CHANGELOG.md            # 版本更新紀錄（Keep a Changelog 格式）
├── CONTRIBUTING.md         # 開發規範、測試要求與文件同步檢查清單
├── README.md               # 專案總覽與快速開始指南
├── index.html              # HTML 入口（zh-Hant）
├── package.json            # 專案相依套件與 npm 指令腳本
└── wrangler.jsonc          # Cloudflare Pages / Wrangler 部署設定
```

---

## 本機開發快速開始

### 環境需求

- **Node.js** 20 或 22 LTS（建議 20+）
- **npm** 10+

### 常用指令

```bash
# 1. 安裝相依套件
npm install

# 2. 啟動本機開發伺服器（支援 HMR 熱重載）
npm run dev

# 3. 執行程式碼風格檢查（ESLint）
npm run lint

# 4. 執行 TypeScript 靜態型別檢查
npm run typecheck

# 5. 執行 Vitest 單元測試（與覆蓋率檢查）
npm test
npm run test:coverage

# 6. 建置正式環境靜態檔案（輸出至 dist/）
npm run build

# 7. 對建置產物（dist/）執行本機煙霧測試
npm run smoke:dist

# 8. 本機預覽建置後的正式版本
npm run preview

# 9. 一鍵執行完整品質門檻（lint + typecheck + test:coverage + build + smoke:dist）
npm run check
```

---

## 專案文件導覽

| 文件 | 說明 |
| --- | --- |
| [系統架構與 ADR（ARCHITECTURE.md）](./docs/ARCHITECTURE.md) | 系統分層、單向相依規則、純前端零成本設計決策與 ADR 範本 |
| [營養計算與粗估規格（NUTRITION_SPEC.md）](./docs/NUTRITION_SPEC.md) | BMR/TDEE、目標熱量調整、安全下限、巨量營養素與台灣手掌粗估對照表 |
| [資料結構與儲存規格（DATA_SCHEMA.md）](./docs/DATA_SCHEMA.md) | `AppPersistedState` Schema、欄位定義、本機時區日期規範與 JSON 備份升級策略 |
| [部署指南（DEPLOYMENT.md）](./docs/DEPLOYMENT.md) | GitHub 倉庫建立與 Cloudflare Pages Free Tier 免費部署完整步驟 |
| [CI/CD 流程指南（CICD.md）](./docs/CICD.md) | GitHub Actions 流水線、CD 線上煙霧測試、自動發布與回滾流程 |
| [專案管理規範（PROJECT_MANAGEMENT.md）](./docs/PROJECT_MANAGEMENT.md) | Git 分支策略、Conventional Commits、PR 檢查清單、SemVer 與重用範本 |
| [貢獻指南（CONTRIBUTING.md）](./CONTRIBUTING.md) | 開發規範、TypeScript 嚴格度、測試要求與文件同步機制 |
| [更新日誌（CHANGELOG.md）](./CHANGELOG.md) | 各版本功能新增、修正與變更紀錄 |
