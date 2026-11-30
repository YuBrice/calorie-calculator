# 資料結構與儲存規格（Data Schema & Storage）

本文件定義「個人熱量與營養計算器」於瀏覽器 `localStorage` 與 JSON 備份檔中使用的資料模型、型別欄位說明、本機時區日期規範與版本遷移策略。

---

## 1. 持久化根物件（`AppPersistedState`）

定義於 `src/types/storage.ts`：

```ts
export const STORAGE_SCHEMA_VERSION = 1;

export interface AppPersistedState {
  version: number;
  profile: UserProfile;
  entries: MealEntry[];
  customFoods: FoodItem[];
  updatedAt: string;
}
```

| 欄位名稱 | 型別 | 必填 | 說明 |
| --- | --- | --- | --- |
| `version` | `number` | 是 | 資料結構版本號，目前固定為 `STORAGE_SCHEMA_VERSION = 1`，供未來結構升級遷移檢查 |
| `profile` | `UserProfile` | 是 | 使用者個人體徵、活動等級、熱量目標與巨量營養素設定 |
| `entries` | `MealEntry[]` | 是 | 所有歷史飲食紀錄陣列 |
| `customFoods` | `FoodItem[]` | 是 | 使用者自訂建立的食物／餐點模板清單 |
| `updatedAt` | `string` | 是 | 最後更新時間戳記（ISO 8601 時間字串，僅用於記錄最後異動時間） |

---

## 2. 核心型別逐欄說明

### 2.1 `UserProfile`（`src/types/nutrition.ts`）

| 欄位名稱 | 型別 | 必填 | 說明 |
| --- | --- | --- | --- |
| `name` | `string` | 是 | 使用者顯示名稱 |
| `sex` | `'male' \| 'female'` | 是 | 生理性別，決定 Mifflin-St Jeor BMR 常數（`+5` 或 `-161`）與安全熱量下限 |
| `age` | `number` | 是 | 年齡（歲） |
| `birthDate` | `string` | 否 | 選填之本機出生日期，格式為 `YYYY-MM-DD`；設定後於每年生日自動更新 `age` |
| `heightCm` | `number` | 是 | 身高（公分） |
| `weightKg` | `number` | 是 | 體重（公斤） |
| `activityLevel` | `'sedentary' \| 'light' \| 'moderate' \| 'active' \| 'very_active'` | 是 | 日常活動量等級 |
| `goalType` | `'cut_aggressive' \| 'cut_mild' \| 'maintain' \| 'bulk_mild' \| 'bulk_standard' \| 'custom'` | 是 | 飲食與體態目標類型 |
| `customCalorieTarget` | `number` | 否 | 當 `goalType === 'custom'` 時使用的每日目標熱量（kcal） |
| `macroPreset` | `'balanced' \| 'high_protein' \| 'low_carb' \| 'high_carb' \| 'custom'` | 是 | 巨量營養素比例預設組合 |
| `macroRatios` | `MacroRatios` | 是 | `{ proteinPct, carbsPct, fatPct }`，三者總和應為 `100` |
| `proteinPerKgHint` | `number` | 否 | 建議每公斤體重蛋白質攝取參考提示（g/kg） |

### 2.2 `NutritionTargets`（`src/types/nutrition.ts`）

由領域引擎根據 `UserProfile` 即時計算產出（不直接持久化，避免與 `profile` 產生不一致）：

| 欄位名稱 | 型別 | 說明 |
| --- | --- | --- |
| `bmr` | `number` | 計算後之基礎代謝率（kcal/day） |
| `tdee` | `number` | 計算後之每日總消耗熱量（kcal/day） |
| `dailyCalories` | `number` | 經目標調整與安全下限檢查後之每日建議攝取熱量（kcal/day） |
| `dailyAdjustment` | `number` | 相對於 TDEE 的熱量增減差值（kcal/day） |
| `macros` | `MacroGrams` | `{ protein, carbs, fat }` 每日建議攝取克數（g） |
| `macroRatios` | `MacroRatios` | 實際套用的蛋白質／碳水／脂肪熱量佔比（%） |
| `recommendationNote` | `string` | 繁體中文個人化營養與安全熱量提醒文字 |

### 2.3 `FoodItem`（`src/types/food.ts`）

代表內建食物庫或使用者自訂的食物／餐點模板：

| 欄位名稱 | 型別 | 必填 | 說明 |
| --- | --- | --- | --- |
| `id` | `string` | 是 | 食物唯一識別碼 |
| `name` | `string` | 是 | 食物或餐點名稱（例：`舒肥雞胸肉`、`台式排骨便當`） |
| `category` | `'staple' \| 'protein' \| 'meal' \| 'drink' \| 'veggie' \| 'custom'` | 是 | 食物分類（主食、蛋白質、完整餐點、飲品、蔬菜、自訂） |
| `servingLabel` | `string` | 是 | 單份描述（例：`1 個掌心 (約120g)`、`1 份`、`1 杯 (500ml)`） |
| `calories` | `number` | 是 | 每 1 份熱量（kcal） |
| `protein` | `number` | 是 | 每 1 份蛋白質（g） |
| `carbs` | `number` | 是 | 每 1 份碳水化合物（g） |
| `fat` | `number` | 是 | 每 1 份脂肪（g） |
| `isCustom` | `boolean` | 否 | 是否為使用者自訂項目 |
| `tags` | `string[]` | 否 | 搜尋與快速篩選標籤（例：`["手掌粗估", "外食", "高蛋白"]`） |

### 2.4 `MealEntry`（`src/types/food.ts`）

代表使用者某一天某一餐的實際飲食紀錄：

| 欄位名稱 | 型別 | 必填 | 說明 |
| --- | --- | --- | --- |
| `id` | `string` | 是 | 紀錄唯一識別碼 |
| `date` | `string` | 是 | **本機時區日期字串**，格式嚴格為 `YYYY-MM-DD` |
| `mealType` | `'breakfast' \| 'lunch' \| 'dinner' \| 'snack'` | 是 | 餐別（早餐、午餐、晚餐、點心） |
| `foodId` | `string` | 否 | 關聯的 `FoodItem.id`（手動直接輸入者可省略） |
| `name` | `string` | 是 | 紀錄時快照的食物名稱 |
| `servingLabel` | `string` | 是 | 紀錄時快照的單位描述 |
| `servings` | `number` | 是 | 攝取份數（例如 `0.5`、`1`、`1.5`） |
| `calories` | `number` | 是 | 該筆紀錄總熱量（kcal，已乘以份數或手動輸入值） |
| `protein` | `number` | 是 | 該筆紀錄蛋白質總克數（g） |
| `carbs` | `number` | 是 | 該筆紀錄碳水化合物總克數（g） |
| `fat` | `number` | 是 | 該筆紀錄脂肪總克數（g） |
| `isEstimated` | `boolean` | 否 | 是否為手掌／視覺粗估紀錄 |
| `note` | `string` | 否 | 備註（如「去皮」、「少飯」） |
| `createdAt` | `string` | 是 | 建立時間（ISO 8601 時間戳記） |

> **快照設計（Snapshot）**：`MealEntry` 會複製食物名稱與營養數值，避免使用者日後修改或刪除自訂食物庫項目時，導致歷史熱量統計被意外改寫。

### 2.5 `WeeklySummary`（`src/types/food.ts`）

代表週一至週日的每週熱量統計報告（由領域層動態計算）：

| 欄位名稱 | 型別 | 說明 |
| --- | --- | --- |
| `weekStart` | `string` | 該週週一的本機日期（`YYYY-MM-DD`） |
| `weekEnd` | `string` | 該週週日的本機日期（`YYYY-MM-DD`） |
| `days` | `DayBalance[]` | 週一至週日共 7 天的逐日明細（含 `date`、`dayLabel`、`intake`、`target`、`tdee`、`deltaFromTarget`、`deltaFromTdee`、`hasLog`） |
| `loggedDays` | `number` | 本週實際有飲食紀錄的天數（0–7） |
| `totalIntake` | `number` | 本週總攝取熱量（kcal） |
| `totalTarget` | `number` | 依 `loggedDays` 累計之對應目標熱量（`loggedDays * dailyCalories`，避免未記錄日產生人為赤字） |
| `totalTdee` | `number` | 依 `loggedDays` 累計之對應 TDEE 消耗熱量（`loggedDays * tdee`） |
| `averageIntake` | `number` | 有紀錄天數之平均每日攝取熱量（`loggedDays > 0` 時為 `round(totalIntake / loggedDays)`，否則為 `0`） |
| `weeklyBalanceVsTarget` | `number` | 本週總攝取相較於 `totalTarget` 之盈虧（kcal） |
| `weeklyBalanceVsTdee` | `number` | 本週總攝取相較於 `totalTdee` 之盈虧（kcal） |
| `estimatedWeightChangeKg` | `number` | 依 `weeklyBalanceVsTdee / 7700` 推算之預估體重變化（kg，取小數點後兩位） |
| `onTrackDays` | `number` | 本週達到 `on_target`（攝取達成率 `95%–105%`）的天數 |

---

## 3. 本機時區 `YYYY-MM-DD` 日期規範

### 為何嚴禁在 `UTC+8` 使用 `Date.prototype.toISOString()`？

`new Date().toISOString()` 會強制將時間轉換為 **UTC（零時區）** 字串。在台灣（`UTC+8`）清晨 **00:00 至 07:59** 之間：
- 本機時間：`2026-11-30 07:30:00 (UTC+8)`
- `toISOString().slice(0, 10)` 回傳：`2026-11-29`（錯誤！退回昨天！）

### 正確處理方式

1. 所有 `MealEntry.date`、`weekStart`、`weekEnd` 與 `DayBalance.date` **一律使用 `Date` 的本機年月日方法**（`getFullYear()`、`getMonth() + 1`、`getDate()`）補零格式化為 `YYYY-MM-DD`。
2. 解析 `YYYY-MM-DD` 進行週期加減運算（如推算週一至週日）時，必須以 `new Date(year, month - 1, day, 12, 0, 0, 0)` 建立**本機正午物件**（避免跨日或日光節約時間午夜邊界偏移），不可使用 `new Date('YYYY-MM-DD')`（ES 規範會將純日期字串視為 UTC 午夜，在 `UTC+8` 反推回本機時會發生時差與跨日風險）。

---

## 4. JSON 匯出／匯入備份與版本遷移策略

### 匯出與匯入驗證（`src/storage/backup.ts`）

- **匯出（`exportAppStateJson`）**：將完整 `AppPersistedState` 格式化為可讀 JSON 字串並提供下載，檔名建議包含本機日期（例如 `calorie-tracker-backup-2026-11-29.json`）。
- **匯入（`parseImportedAppState`）**：
  1. 檢查是否為合法 JSON 物件。
  2. 檢查 `version` 是否為有效整數且不超過目前支援的最大版本。
  3. 驗證 `profile` 必要欄位、`entries` 陣列結構與 `customFoods` 陣列結構。
  4. 若格式錯誤或欄位缺失，拋出明確的繁體中文錯誤訊息提示使用者，**絕不**覆寫現有 `localStorage` 資料。

### Schema 版本遷移策略（Migration）

當未來需求變更必須修改儲存結構（例如新增欄位或變更型別）時，須遵循以下原則：

1. **遞增常數**：將 `STORAGE_SCHEMA_VERSION` 遞增（例如 `1 -> 2`）。
2. **純函數遷移器**：於 `src/storage/` 新增 `migrateState(rawState)`，依序將舊版資料（`v1 -> v2`）補齊預設欄位或轉換結構，確保舊使用者無痛升級。
3. **向後相容備份還原**：`parseImportedAppState` 應先辨識匯入檔案的 `version`，若為舊版（如 `v1`），先經由遷移器升級為最新版再寫入系統。
4. **不可破壞性**：除非明確獲得使用者確認清空資料，任何版本升級皆不得丟失既有的 `entries` 或 `customFoods`。
