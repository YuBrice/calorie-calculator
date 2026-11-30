# GitHub 與 Cloudflare Pages 免費部署指南（Deployment Guide）

本專案為 100% 純靜態前端應用，建置後僅產出 `dist/` 目錄，可完整託管於 **Cloudflare Pages Free Tier（免費方案）**。

- **GitHub Repository**：[https://github.com/YuBrice/calorie-calculator](https://github.com/YuBrice/calorie-calculator)
- **正式站網址（Production）**：[https://calorie-calculator-6pe.pages.dev](https://calorie-calculator-6pe.pages.dev)
- **完整自動化管線說明**：請參閱 [CI/CD 自動化流程指南（CICD.md）](./CICD.md)

> **免費額度優勢**：Cloudflare Pages 免費方案提供**不限次數的靜態資源請求**與**無限頻寬流量**（僅建置次數每月上限 500 次、單一檔案上限 25 MiB），對個人與小型應用幾乎等同永久零成本營運。

---

## 1. 建立 GitHub Repository 並推送 `main`

本機已完成 `git init -b main` 後，請依下列步驟將程式碼推送至 GitHub：

1. 前往 GitHub 建立一個新的空白 Repository（**不要**勾選自動建立 README 或 .gitignore，避免衝突）。
2. 在專案根目錄確認已有初始 Commit 後，綁定遠端倉庫並推送 `main`：

```bash
# 檢查目前狀態與分支
git status
git branch

# 若尚未建立首次 commit，先加入並提交
git add .
git commit -m "chore: 初始化個人熱量與營養計算器專案"

# 綁定 GitHub 遠端倉庫（以本專案實際倉庫為例）
git remote add origin https://github.com/YuBrice/calorie-calculator.git

# 推送至遠端 main 分支並設定追蹤
git push -u origin main
```

---

## 2. 部署至 Cloudflare Pages Free Tier（兩種方式擇一）

### 方式 A：Cloudflare Dashboard Git 整合（最簡單，推薦）

適合希望每次 `git push origin main` 就由 Cloudflare 自動建置並更新正式站的流程：

1. 登入 [Cloudflare Dashboard](https://dash.cloudflare.com/) ➔ 左側選單選擇 **Workers & Pages** ➔ **Create** ➔ **Pages** ➔ **Connect to Git**。
2. 授權連結您的 GitHub 帳號，並選取本專案的 Repository。
3. 在 **Set up builds and deployments（建置設定）** 填入以下參數：
   - **Project name**：`calorie-calculator`（或自訂名稱，將成為 `*.pages.dev` 子網域）
   - **Production branch**：`main`
   - **Framework preset**：`Vite`（或 `None` 並手動填寫下方指令）
   - **Build command**：`npm run build`
   - **Build output directory**：`dist`
4. 展開 **Environment variables（環境變數）**，建議新增：
   - `NODE_VERSION` = `20`（或 `22`，確保支援 Vite 6 與 React 19）
5. 點擊 **Save and Deploy**，等待建置完成即可取得 `https://<project-name>.pages.dev` 正式網址。
6. 往後只要推送 Pull Request，Cloudflare Pages 亦會自動產生獨立的 **Preview Deployment** 預覽網址供測試。

---

### 方式 B：GitHub Actions + Wrangler CLI 自動部署

若希望先跑完 GitHub Actions CI（`lint`、`typecheck`、`test`、`build`），通過後再由 GitHub Actions 直接推送 `dist/` 至 Cloudflare Pages（不消耗 Cloudflare 端建置次數）：

#### 步驟 1：確認 `wrangler.jsonc` 設定

專案根目錄已提供 `wrangler.jsonc`，設定輸出目錄為 `./dist`：

```jsonc
{
  "name": "calorie-calculator",
  "compatibility_date": "2026-11-29",
  "pages_build_output_dir": "./dist"
}
```

#### 步驟 2：於 Cloudflare 取得 API Token 與 Account ID

1. 前往 Cloudflare Dashboard 右上角 **My Profile** ➔ **API Tokens** ➔ **Create Token**。
2. 選擇 **Edit Cloudflare Workers** 或建立自訂 Token，給予權限：`Account` / `Cloudflare Pages` / `Edit`。
3. 複製產生的 Token，並於 Cloudflare Dashboard 首頁右側欄取得您的 **Account ID**。

#### 步驟 3：於 GitHub Repository 設定 Secrets

前往 GitHub 專案頁面 ➔ **Settings** ➔ **Secrets and variables** ➔ **Actions** ➔ **New repository secret**，新增兩組機密變數：

- `CLOUDFLARE_API_TOKEN`：步驟 2 產生的 API Token
- `CLOUDFLARE_ACCOUNT_ID`：您的 Cloudflare Account ID

#### 步驟 4：於 GitHub Actions 新增部署步驟（參考範例）

在 `.github/workflows/ci.yml` 的 `build` 成功之後，可加入官方 `cloudflare/wrangler-action`（部署前請先在 Cloudflare 建立過同名 Pages 專案，或允許 Wrangler 自動建立）：

```yaml
      - name: Deploy to Cloudflare Pages
        if: github.ref == 'refs/heads/main' && github.event_name == 'push'
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy dist --project-name=calorie-calculator
```

亦可使用本機指令手動驗證部署：

```bash
npm run build
npx wrangler pages deploy dist --project-name=calorie-calculator
```

---

## 3. SPA 路由驗證與免費方案限制提醒

### 驗證 `public/_redirects`（SPA Fallback）

- 專案必須包含 `public/_redirects`，內容為：
  ```text
  /* /index.html 200
  ```
- Vite 執行 `npm run build` 時會自動將 `public/_redirects` 複製進 `dist/_redirects`。
- 請確認建置後 `dist/_redirects` 確實存在；這能保證使用者在瀏覽器重新整理任何前端路徑時，Cloudflare Pages 會以 HTTP `200` 回傳 `index.html`，避免出現 `404 Not Found`。

### Cloudflare Pages Free Tier 限制提醒

- **靜態請求與頻寬**：免費方案為**無限制**，本專案無任何 Cloudflare Functions / Workers 伺服器端呼叫，不會產生請求計費。
- **每月建置上限**：免費方案為每月 **500 次建置**（方式 A 每次 push 消耗 1 次；方式 B 在 GitHub Actions 建置後直接上傳 `dist/`，對一般個人專案同樣充裕）。
- **單一檔案大小上限**：25 MiB（本專案打包後僅數百 KB，遠低於上限）。
- **隱私與資料備份**：Cloudflare Pages 僅託管靜態程式碼，使用者飲食資料完全留在各自瀏覽器的 `localStorage`，切換網域（例如從 `*.pages.dev` 切換為自訂網域）時，瀏覽器會視為不同 Origin，請務必先**匯出 JSON 備份**再於新網域匯入還原。

---

## 4. 版本回滾與自動化驗證

- **即時回滾（Instant Rollback）**：若正式站（`https://calorie-calculator-6pe.pages.dev`）上線後發現異常，可至 Cloudflare Dashboard ➔ **Workers & Pages** ➔ **`calorie-calculator`** ➔ **Deployments**，對上一版正常部署點擊 `...` ➔ **Rollback to this deployment** 立即切回舊版；根本修復請於 GitHub 透過 `git revert` 發起 PR。
- **部署後自動煙霧測試**：每次 Cloudflare Pages 部署完成會透過 `.github/workflows/cd-verify.yml` 自動驗證線上首頁、靜態資源與 `/weekly` SPA 路由，完整架構與排錯請參閱 [CI/CD 自動化流程指南（CICD.md）](./CICD.md)。
