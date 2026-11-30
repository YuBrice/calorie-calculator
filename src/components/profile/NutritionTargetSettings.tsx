import {
  AlertTriangle,
  Cake,
  CheckCircle2,
  Download,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  ACTIVITY_LEVEL_OPTIONS,
  GOAL_TYPE_OPTIONS,
  MACRO_PRESETS,
} from '../../data';
import {
  MAX_PROFILE_AGE,
  MIN_PROFILE_AGE,
  calculateAgeFromBirthDate,
  getTodayDateString,
  isValidBirthDateString,
  shiftDate,
  type NextBirthdayInfo,
} from '../../domain';
import { NumericInput } from '../common/NumericInput';
import type {
  ResolvedTheme,
  ThemePreference,
} from '../../hooks/useTheme';
import type {
  AiSettings,
  MacroPresetId,
  MacroRatios,
  NutritionTargets,
  Sex,
  UserProfile,
} from '../../types';
import { AiSettingsCard } from './AiSettingsCard';

interface NutritionTargetSettingsProps {
  profile: UserProfile;
  targets: NutritionTargets;
  todayDate: string;
  birthdayInfo: NextBirthdayInfo | null;
  themePreference: ThemePreference;
  systemTheme: ResolvedTheme;
  aiSettings: AiSettings;
  highlightAiSettings?: boolean;
  onSetThemePreference: (preference: ThemePreference) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onUpdateMacroRatios: (
    nextRatios: MacroRatios,
    changedKey?: keyof MacroRatios,
  ) => void;
  onApplyMacroPreset: (presetId: Exclude<MacroPresetId, 'custom'>) => void;
  onExportBackup: () => string;
  onImportBackup: (json: string) => void;
  onResetAllData: () => void;
  onSaveAiSettings: (next: AiSettings) => void;
  onClearAiSettings: () => void;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function formatYmd(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getBirthDateBounds(todayDate: string): { min: string; max: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayDate);
  if (!match) {
    return { min: '1900-01-01', max: todayDate };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const maxYear = year - MIN_PROFILE_AGE;
  const maxDay = month === 2 && day === 29 && !isLeapYear(maxYear) ? 28 : day;
  const max = formatYmd(maxYear, month, maxDay);

  const minThresholdYear = year - MAX_PROFILE_AGE - 1;
  const minThresholdDay =
    month === 2 && day === 29 && !isLeapYear(minThresholdYear) ? 28 : day;
  const min = shiftDate(formatYmd(minThresholdYear, month, minThresholdDay), 1);

  return { min, max };
}

export function NutritionTargetSettings({
  profile,
  targets,
  todayDate,
  birthdayInfo,
  themePreference,
  systemTheme,
  aiSettings,
  highlightAiSettings = false,
  onSetThemePreference,
  onUpdateProfile,
  onUpdateMacroRatios,
  onApplyMacroPreset,
  onExportBackup,
  onImportBackup,
  onResetAllData,
  onSaveAiSettings,
  onClearAiSettings,
}: NutritionTargetSettingsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resetDialogRef = useRef<HTMLDialogElement>(null);
  const resetTitleId = useId();
  const ageAutoHintId = useId();
  const birthDateHintId = useId();
  const birthDateErrorId = useId();
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [birthDateDraft, setBirthDateDraft] = useState(
    () => profile.birthDate ?? '',
  );
  const [prevBirthDate, setPrevBirthDate] = useState(profile.birthDate);
  const [birthDateError, setBirthDateError] = useState<string | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  if (profile.birthDate !== prevBirthDate) {
    setPrevBirthDate(profile.birthDate);
    setBirthDateDraft(profile.birthDate ?? '');
    setBirthDateError(null);
  }

  const hasBirthDate = Boolean(profile.birthDate);
  const birthDateBounds = useMemo(
    () => getBirthDateBounds(todayDate),
    [todayDate],
  );

  const proteinPerKg =
    profile.weightKg > 0
      ? (targets.macros.protein / profile.weightKg).toFixed(1)
      : '0.0';

  useEffect(() => {
    const dialog = resetDialogRef.current;
    if (!dialog) return;

    if (isResetDialogOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isResetDialogOpen && dialog.open) {
      dialog.close();
    }
  }, [isResetDialogOpen]);

  useEffect(() => {
    const dialog = resetDialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      if (isResetDialogOpen) {
        setIsResetDialogOpen(false);
      }
    };

    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('close', handleClose);
    };
  }, [isResetDialogOpen]);

  const handleExportDownload = () => {
    const json = onExportBackup();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `calorie-tracker-backup-${getTodayDateString()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBackupFeedback({
      type: 'success',
      message: '已匯出 JSON 備份檔案。',
    });
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const content = await file.text();
      onImportBackup(content);
      setBirthDateError(null);
      setBackupFeedback({
        type: 'success',
        message: `已成功匯入備份「${file.name}」，所有飲食紀錄與設定已還原。`,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '匯入失敗，請確認檔案格式。';
      setBackupFeedback({
        type: 'error',
        message,
      });
    }
  };

  const handleConfirmReset = () => {
    onResetAllData();
    setBirthDateDraft('');
    setBirthDateError(null);
    setIsResetDialogOpen(false);
    setBackupFeedback({
      type: 'success',
      message: '已重置所有飲食紀錄、自訂食物與個人設定為預設值。',
    });
  };

  const handleBirthDateChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextVal = event.target.value;
    setBirthDateDraft(nextVal);

    const trimmed = nextVal.trim();
    if (!trimmed) {
      setBirthDateError(null);
      if (profile.birthDate !== undefined) {
        onUpdateProfile({ birthDate: undefined });
      }
      return;
    }

    if (!isValidBirthDateString(trimmed, todayDate)) {
      setBirthDateError('請輸入有效的出生日期（不可晚於今日）。');
      return;
    }

    const computedAge = calculateAgeFromBirthDate(trimmed, todayDate);
    if (computedAge === null) {
      setBirthDateError('請輸入有效的出生日期（不可晚於今日）。');
      return;
    }

    if (computedAge < MIN_PROFILE_AGE || computedAge > MAX_PROFILE_AGE) {
      setBirthDateError(
        `出生日期換算年齡為 ${computedAge} 歲，需介於 ${MIN_PROFILE_AGE} 至 ${MAX_PROFILE_AGE} 歲之間。`,
      );
      return;
    }

    setBirthDateError(null);
    onUpdateProfile({ birthDate: trimmed });
  };

  const handleClearBirthDate = () => {
    setBirthDateDraft('');
    setBirthDateError(null);
    onUpdateProfile({ birthDate: undefined });
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Body Metrics & Activity Level */}
      <section
        aria-labelledby="profile-metrics-heading"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2
            id="profile-metrics-heading"
            className="text-lg font-bold text-slate-900 dark:text-slate-50"
          >
            個人資料與活動量設定
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            採用 Mifflin-St Jeor 公式即時計算基礎代謝率（BMR）與每日總熱量消耗（TDEE）
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="profile-name"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              暱稱
            </label>
            <input
              id="profile-name"
              name="profileName"
              type="text"
              value={profile.name}
              onChange={(e) => onUpdateProfile({ name: e.target.value })}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <fieldset>
            <legend className="mb-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
              生理性別
            </legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'male', label: '男性' },
                  { id: 'female', label: '女性' },
                ] as { id: Sex; label: string }[]
              ).map((option) => (
                <label
                  key={option.id}
                  className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border text-sm font-semibold ${
                    profile.sex === option.id
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="profile-sex"
                    value={option.id}
                    checked={profile.sex === option.id}
                    onChange={() => onUpdateProfile({ sex: option.id })}
                    className="sr-only"
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <div className="mb-1 flex items-center justify-between gap-1.5">
              <label
                htmlFor="profile-age"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                年齡 (歲)
              </label>
              {hasBirthDate && (
                <span className="inline-flex items-center rounded-md bg-emerald-100 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                  生日自動計算
                </span>
              )}
            </div>
            {hasBirthDate ? (
              <input
                id="profile-age"
                name="profileAge"
                type="text"
                inputMode="numeric"
                readOnly
                aria-readonly="true"
                aria-describedby={ageAutoHintId}
                value={String(profile.age)}
                className="min-h-11 w-full cursor-default rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-base font-semibold text-slate-900 tabular-nums sm:text-sm dark:border-emerald-800/70 dark:bg-emerald-950/30 dark:text-slate-100"
              />
            ) : (
              <NumericInput
                id="profile-age"
                name="profileAge"
                min={MIN_PROFILE_AGE}
                max={MAX_PROFILE_AGE}
                step={1}
                value={profile.age}
                onCommit={(age) => onUpdateProfile({ age })}
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base tabular-nums sm:text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            )}
            {hasBirthDate && (
              <span id={ageAutoHintId} className="sr-only">
                已設定出生日期，年齡將依生日自動更新
              </span>
            )}
          </div>

          <div>
            <label
              htmlFor="profile-height"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              身高 (cm)
            </label>
            <NumericInput
              id="profile-height"
              name="profileHeight"
              min={100}
              max={240}
              step={0.5}
              value={profile.heightCm}
              onCommit={(heightCm) => onUpdateProfile({ heightCm })}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base tabular-nums sm:text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label
              htmlFor="profile-weight"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              體重 (kg)
            </label>
            <NumericInput
              id="profile-weight"
              name="profileWeight"
              min={30}
              max={250}
              step={0.1}
              value={profile.weightKg}
              onCommit={(weightKg) => onUpdateProfile({ weightKg })}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base tabular-nums sm:text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        {/* Birthday Auto Age Sub-panel */}
        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex items-center gap-2">
            <Cake
              className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              生日自動更新年齡
            </h3>
          </div>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1">
              <label
                htmlFor="profile-birthdate"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                出生日期（設定後於每年生日自動加歲）
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  id="profile-birthdate"
                  name="profileBirthDate"
                  type="date"
                  autoComplete="bday"
                  min={birthDateBounds.min}
                  max={birthDateBounds.max}
                  value={birthDateDraft}
                  onChange={handleBirthDateChange}
                  aria-invalid={birthDateError ? 'true' : 'false'}
                  aria-describedby={
                    birthDateError ? birthDateErrorId : birthDateHintId
                  }
                  className={`min-h-11 w-full rounded-xl border bg-white px-3 py-2 text-base font-medium text-slate-900 sm:w-auto sm:min-w-52 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:bg-slate-800 dark:text-slate-100 dark:focus-visible:outline-emerald-400 ${
                    birthDateError
                      ? 'border-rose-400 dark:border-rose-500'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
                {hasBirthDate && (
                  <button
                    type="button"
                    onClick={handleClearBirthDate}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:outline-emerald-400"
                  >
                    清除生日（改為手動輸入）
                  </button>
                )}
              </div>
            </div>
          </div>

          {birthDateError && (
            <div
              id={birthDateErrorId}
              role="alert"
              className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{birthDateError}</span>
            </div>
          )}

          {hasBirthDate && birthdayInfo ? (
            birthdayInfo.isBirthdayToday ? (
              <div
                id={birthDateHintId}
                className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200"
              >
                <Cake className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {`生日快樂！今日已自動更新為 ${profile.age} 歲，並同步重新計算 BMR／TDEE。`}
                </span>
              </div>
            ) : (
              <div
                id={birthDateHintId}
                className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>
                  {`已啟用自動加歲：將於 ${birthdayInfo.nextBirthdayDate}（還有 ${birthdayInfo.daysUntil} 天）自動更新為 ${birthdayInfo.upcomingAge} 歲。`}
                  {birthdayInfo.usesNonLeapFallback &&
                    '（2 月 29 日出生者於非閏年將於 3 月 1 日自動加歲。）'}
                </span>
              </div>
            )
          ) : (
            <p
              id={birthDateHintId}
              className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400"
            >
              設定出生日期後，系統將於每年生日自動為您加歲並同步重新計算 BMR 與 TDEE；未設定時可直接手動輸入年齡。
            </p>
          )}
        </div>

        {/* Activity Level Cards */}
        <fieldset className="mt-5 space-y-2">
          <legend className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            日常活動量係數
          </legend>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {ACTIVITY_LEVEL_OPTIONS.map((option) => {
              const checked = profile.activityLevel === option.id;
              return (
                <label
                  key={option.id}
                  className={`flex cursor-pointer flex-col justify-between rounded-xl border p-3 transition-colors ${
                    checked
                      ? 'border-emerald-600 bg-emerald-50/80 dark:border-emerald-400 dark:bg-emerald-950/50'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="activity-level"
                    value={option.id}
                    checked={checked}
                    onChange={() => onUpdateProfile({ activityLevel: option.id })}
                    className="sr-only"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {option.label}
                    </span>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                      ×{option.multiplier}
                    </span>
                  </div>
                  <span className="mt-1.5 text-xs leading-snug text-slate-600 dark:text-slate-400">
                    {option.description}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* Live BMR & TDEE Preview */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              基礎代謝率 (BMR)
            </span>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-50">
              {targets.bmr.toLocaleString()} <span className="text-sm font-medium">kcal/日</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              每日總熱量消耗 (TDEE)
            </span>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-50">
              {targets.tdee.toLocaleString()} <span className="text-sm font-medium">kcal/日</span>
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/40">
            <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              建議每日目標熱量
            </span>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
              {targets.dailyCalories.toLocaleString()} <span className="text-sm font-medium">kcal/日</span>
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Goal & Personalized Macro Distribution */}
      <section
        aria-labelledby="goal-macro-heading"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2
            id="goal-macro-heading"
            className="text-lg font-bold text-slate-900 dark:text-slate-50"
          >
            體態目標與三大營養素比例
          </h2>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            選擇減脂、維持或增肌目標，並自由拖曳滑桿或輸入數值微調蛋白質 / 碳水 / 脂肪比例（自動保持總和 100%）
          </p>
        </div>

        {/* Goal Type Selector */}
        <fieldset className="mt-5 space-y-2">
          <legend className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            熱量目標策略
          </legend>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {GOAL_TYPE_OPTIONS.map((option) => {
              const checked = profile.goalType === option.id;
              return (
                <label
                  key={option.id}
                  className={`flex cursor-pointer flex-col rounded-xl border p-3.5 transition-colors ${
                    checked
                      ? 'border-emerald-600 bg-emerald-50/80 dark:border-emerald-400 dark:bg-emerald-950/50'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="goal-type"
                    value={option.id}
                    checked={checked}
                    onChange={() =>
                      onUpdateProfile({
                        goalType: option.id,
                        customCalorieTarget:
                          option.id === 'custom'
                            ? profile.customCalorieTarget ?? targets.tdee
                            : profile.customCalorieTarget,
                      })
                    }
                    className="sr-only"
                  />
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {option.label}
                  </span>
                  <span className="mt-1 text-xs leading-snug text-slate-600 dark:text-slate-400">
                    {option.description}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {profile.goalType === 'custom' && (
          <div className="mt-4 max-w-xs">
            <label
              htmlFor="custom-calorie-target"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              自訂每日熱量目標 (kcal)
            </label>
            <NumericInput
              id="custom-calorie-target"
              name="customCalorieTarget"
              min={800}
              max={6000}
              step={50}
              value={profile.customCalorieTarget ?? targets.tdee}
              onCommit={(n) => onUpdateProfile({ customCalorieTarget: n })}
              className="min-h-11 w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-base font-semibold tabular-nums sm:text-sm dark:border-emerald-700 dark:bg-slate-800"
            />
          </div>
        )}

        {/* Macro Presets */}
        <div className="mt-6 space-y-2">
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            快速巨量營養素模板
          </span>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {MACRO_PRESETS.map((preset) => {
              const active = profile.macroPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyMacroPreset(preset.id)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                    active
                      ? 'border-emerald-600 bg-emerald-50/80 dark:border-emerald-400 dark:bg-emerald-950/50'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {preset.label}
                  </span>
                  <span className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {preset.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Sliders (Always sums to 100%) */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                比例微調滑桿
              </h3>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold tabular-nums text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                總和：{targets.macroRatios.proteinPct + targets.macroRatios.carbsPct + targets.macroRatios.fatPct}%
              </span>
            </div>

            {/* Protein Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="slider-protein"
                    className="font-semibold text-blue-700 dark:text-blue-400"
                  >
                    蛋白質
                  </label>
                  <div className="flex items-center gap-1">
                    <NumericInput
                      id="input-protein-pct"
                      name="proteinPctInput"
                      min={0}
                      max={100}
                      step={1}
                      liveCommit={false}
                      value={targets.macroRatios.proteinPct}
                      aria-label="蛋白質百分比"
                      onCommit={(n) =>
                        onUpdateMacroRatios(
                          { ...targets.macroRatios, proteinPct: n },
                          'proteinPct',
                        )
                      }
                      className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-sm font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800"
                    />
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      %
                    </span>
                  </div>
                </div>
                <span className="font-bold tabular-nums text-slate-800 dark:text-slate-100">
                  {targets.macros.protein} g（{proteinPerKg} g/kg）
                </span>
              </div>
              <input
                id="slider-protein"
                name="proteinPct"
                type="range"
                min={0}
                max={100}
                step={1}
                value={targets.macroRatios.proteinPct}
                onChange={(e) =>
                  onUpdateMacroRatios(
                    {
                      ...targets.macroRatios,
                      proteinPct: Number(e.target.value),
                    },
                    'proteinPct',
                  )
                }
                className="w-full accent-blue-600 dark:accent-blue-400"
              />
            </div>

            {/* Carbs Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="slider-carbs"
                    className="font-semibold text-amber-700 dark:text-amber-400"
                  >
                    碳水化合物
                  </label>
                  <div className="flex items-center gap-1">
                    <NumericInput
                      id="input-carbs-pct"
                      name="carbsPctInput"
                      min={0}
                      max={100}
                      step={1}
                      liveCommit={false}
                      value={targets.macroRatios.carbsPct}
                      aria-label="碳水化合物百分比"
                      onCommit={(n) =>
                        onUpdateMacroRatios(
                          { ...targets.macroRatios, carbsPct: n },
                          'carbsPct',
                        )
                      }
                      className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-sm font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800"
                    />
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      %
                    </span>
                  </div>
                </div>
                <span className="font-bold tabular-nums text-slate-800 dark:text-slate-100">
                  {targets.macros.carbs} g
                </span>
              </div>
              <input
                id="slider-carbs"
                name="carbsPct"
                type="range"
                min={0}
                max={100}
                step={1}
                value={targets.macroRatios.carbsPct}
                onChange={(e) =>
                  onUpdateMacroRatios(
                    {
                      ...targets.macroRatios,
                      carbsPct: Number(e.target.value),
                    },
                    'carbsPct',
                  )
                }
                className="w-full accent-amber-500 dark:accent-amber-400"
              />
            </div>

            {/* Fat Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="slider-fat"
                    className="font-semibold text-purple-700 dark:text-purple-400"
                  >
                    脂肪
                  </label>
                  <div className="flex items-center gap-1">
                    <NumericInput
                      id="input-fat-pct"
                      name="fatPctInput"
                      min={0}
                      max={100}
                      step={1}
                      liveCommit={false}
                      value={targets.macroRatios.fatPct}
                      aria-label="脂肪百分比"
                      onCommit={(n) =>
                        onUpdateMacroRatios(
                          { ...targets.macroRatios, fatPct: n },
                          'fatPct',
                        )
                      }
                      className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-sm font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800"
                    />
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      %
                    </span>
                  </div>
                </div>
                <span className="font-bold tabular-nums text-slate-800 dark:text-slate-100">
                  {targets.macros.fat} g
                </span>
              </div>
              <input
                id="slider-fat"
                name="fatPct"
                type="range"
                min={0}
                max={100}
                step={1}
                value={targets.macroRatios.fatPct}
                onChange={(e) =>
                  onUpdateMacroRatios(
                    {
                      ...targets.macroRatios,
                      fatPct: Number(e.target.value),
                    },
                    'fatPct',
                  )
                }
                className="w-full accent-purple-600 dark:accent-purple-400"
              />
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 lg:col-span-5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                每日個人化營養處方
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {targets.recommendationNote}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-emerald-200/70 pt-3 text-center dark:border-emerald-900/50">
              <div className="rounded-xl bg-white p-2.5 dark:bg-slate-900">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  蛋白質
                </span>
                <strong className="text-base font-extrabold tabular-nums text-blue-700 dark:text-blue-400">
                  {targets.macros.protein}g
                </strong>
              </div>
              <div className="rounded-xl bg-white p-2.5 dark:bg-slate-900">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  碳水
                </span>
                <strong className="text-base font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                  {targets.macros.carbs}g
                </strong>
              </div>
              <div className="rounded-xl bg-white p-2.5 dark:bg-slate-900">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  脂肪
                </span>
                <strong className="text-base font-extrabold tabular-nums text-purple-700 dark:text-purple-400">
                  {targets.macros.fat}g
                </strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: AI Vision Settings */}
      <AiSettingsCard
        aiSettings={aiSettings}
        highlightOnMount={highlightAiSettings}
        onSaveAiSettings={onSaveAiSettings}
        onClearAiSettings={onClearAiSettings}
      />

      {/* Section 4: Theme Preference & Data Backup */}
      <section
        aria-labelledby="data-backup-heading"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <h2
          id="data-backup-heading"
          className="text-lg font-bold text-slate-900 dark:text-slate-50"
        >
          外觀偏好與資料備份管理
        </h2>
        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
          所有資料皆儲存在瀏覽器本機（LocalStorage），建議定期匯出 JSON 備份以防清除瀏覽器資料遺失
        </p>

        {/* Three-state theme control in settings */}
        <fieldset className="mt-4 space-y-2 border-b border-slate-100 pb-5 dark:border-slate-800">
          <legend className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            外觀主題模式
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(
              [
                {
                  id: 'system',
                  label: `跟隨系統（目前${systemTheme === 'dark' ? '深色' : '淺色'}）`,
                  Icon: Monitor,
                },
                { id: 'light', label: '淺色模式', Icon: Sun },
                { id: 'dark', label: '深色模式', Icon: Moon },
              ] as { id: ThemePreference; label: string; Icon: typeof Sun }[]
            ).map(({ id, label, Icon }) => {
              const checked = themePreference === id;
              return (
                <label
                  key={id}
                  className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${
                    checked
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="theme-preference"
                    value={id}
                    checked={checked}
                    onChange={() => onSetThemePreference(id)}
                    className="sr-only"
                  />
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* Export / Import / Reset Controls */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportDownload}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>匯出 JSON 備份</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="sr-only"
            aria-label="選擇 JSON 備份檔案匯入"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>匯入 JSON 備份</span>
          </button>

          <button
            type="button"
            onClick={() => setIsResetDialogOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>重置全部資料</span>
          </button>
        </div>

        {backupFeedback && (
          <div
            role={backupFeedback.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              backupFeedback.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
            }`}
          >
            {backupFeedback.type === 'error' ? (
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{backupFeedback.message}</span>
          </div>
        )}
      </section>

      {/* Native <dialog> Confirmation for Reset */}
      <dialog
        ref={resetDialogRef}
        aria-labelledby={resetTitleId}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl [&:modal]:overscroll-contain backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        <h1 id={resetTitleId} className="text-lg font-bold text-slate-900 dark:text-slate-50">
          確認重置所有資料？
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          此操作會清除本機所有飲食紀錄、自訂食物與個人設定，並恢復為系統預設值且無法復原。建議先匯出 JSON 備份。
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => resetDialogRef.current?.close()}
            className="min-h-11 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            取消保留資料
          </button>
          <button
            type="button"
            onClick={handleConfirmReset}
            className="min-h-11 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            確認重置
          </button>
        </div>
      </dialog>
    </div>
  );
}
