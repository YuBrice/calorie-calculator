## 變更摘要

<!-- 請簡述此 PR 解決的問題或新增的功能，標題建議符合 Conventional Commits（如 feat(weekly): ...、fix(domain): ...） -->

## 變更類型

- [ ] `feat`: 新增功能
- [ ] `fix`: 修復錯誤
- [ ] `docs`: 僅更新文件
- [ ] `refactor`: 重構（不改變外部行為）
- [ ] `test`: 補充或修正測試
- [ ] `chore`: 建置、套件、CI/CD 設定調整

## 影響範圍

- [ ] `src/types/`（型別契約）
- [ ] `src/domain/`（熱量 / 營養素 / 週統計純函數）
- [ ] `src/data/`（食物庫與估算預設）
- [ ] `src/storage/`（`localStorage` / JSON 備份還原）
- [ ] `src/hooks/` 或 `src/components/`（UI 與互動）
- [ ] `docs/` / `CHANGELOG.md` / `.github/`

## 合併前檢查清單（PR Checklist）

- [ ] **本機全套品質檢查通過**：已執行 `npm run check`（含 `lint`、`typecheck`、`test:coverage`、`build`、`smoke:dist`）且全數通過。
- [ ] **架構邊界未破壞**：UI 元件未直接存取 `localStorage` 或重複實作 `src/domain/` 公式。
- [ ] **時區安全**：日期計算皆使用本機 `YYYY-MM-DD`，未使用 `toISOString().slice(0, 10)`。
- [ ] **測試覆蓋**：新增或修改 `src/domain/`、`src/storage/` 邏輯時，已附上 Vitest 單元測試。
- [ ] **文件與版本紀錄同步**：若異動營養公式、資料 Schema 或部署/CI 流程，已同步更新對應 `docs/*.md` 與 `CHANGELOG.md`（`[Unreleased]`）。
- [ ] **深色模式與行動裝置排版**：已於手機寬度與 Dark Mode 下確認無破版或低對比文字。
