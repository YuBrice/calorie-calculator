import { useEffect, useState } from 'react';
import { DailyProgressCard } from './components/dashboard/DailyProgressCard';
import { MealLogger } from './components/dashboard/MealLogger';
import { Header } from './components/layout/Header';
import { Navigation, type AppView } from './components/layout/Navigation';
import { NutritionTargetSettings } from './components/profile/NutritionTargetSettings';
import { WeeklyBalanceView } from './components/weekly/WeeklyBalanceView';
import { getWeekStartDate } from './domain';
import { useCalorieTracker } from './hooks/useCalorieTracker';
import { useTheme } from './hooks/useTheme';
import {
  clearAiSettings,
  loadAiSettings,
  saveAiSettings,
} from './storage';
import type { AiSettings } from './types';

export function App() {
  const [activeView, setActiveView] = useState<AppView>('daily');
  const [aiSettings, setAiSettings] = useState<AiSettings>(() =>
    loadAiSettings(),
  );
  const [highlightAiSettings, setHighlightAiSettings] = useState(false);
  const {
    theme,
    preference,
    systemTheme,
    toggleTheme,
    setThemePreference,
  } = useTheme();
  const tracker = useCalorieTracker();

  const currentWeekStart = getWeekStartDate(tracker.todayDate);

  useEffect(() => {
    if (!highlightAiSettings) return;
    const timerId = window.setTimeout(() => {
      setHighlightAiSettings(false);
    }, 2500);
    return () => window.clearTimeout(timerId);
  }, [highlightAiSettings]);

  const handleSelectView = (view: AppView) => {
    setActiveView(view);
    if (view !== 'settings') {
      setHighlightAiSettings(false);
    }
  };

  const handleSaveAiSettings = (next: AiSettings) => {
    saveAiSettings(next);
    setAiSettings(loadAiSettings());
  };

  const handleClearAiSettings = () => {
    clearAiSettings();
    setAiSettings(loadAiSettings());
  };

  const handleOpenAiSettings = () => {
    setActiveView('settings');
    setHighlightAiSettings(true);
  };

  return (
    <div className="flex min-h-screen flex-col text-[var(--text-primary)]">
      <Header
        profileName={tracker.profile.name}
        targets={tracker.targets}
        theme={theme}
        themePreference={preference}
        isBirthdayToday={tracker.birthdayInfo?.isBirthdayToday ?? false}
        onToggleTheme={toggleTheme}
      />

      <Navigation activeView={activeView} onSelectView={handleSelectView} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {activeView === 'daily' && (
          <div className="space-y-6">
            <DailyProgressCard
              selectedDate={tracker.selectedDate}
              todayDate={tracker.todayDate}
              progress={tracker.dailyProgress}
              onSelectDate={tracker.setSelectedDate}
              onPrevDay={tracker.goToPrevDay}
              onNextDay={tracker.goToNextDay}
              onToday={tracker.goToToday}
            />

            <MealLogger
              selectedDate={tracker.selectedDate}
              entries={tracker.selectedDateEntries}
              allFoods={tracker.allFoods}
              customFoods={tracker.customFoods}
              yesterdayEntryCount={tracker.yesterdayEntryCount}
              dailyProgress={tracker.dailyProgress}
              aiSettings={aiSettings}
              onOpenAiSettings={handleOpenAiSettings}
              onAddMealEntry={tracker.addMealEntry}
              onUpdateMealEntryServings={tracker.updateMealEntryServings}
              onDeleteMealEntry={tracker.deleteMealEntry}
              onCopyYesterdayMeals={tracker.copyYesterdayMeals}
              onAddCustomFood={tracker.addCustomFood}
              onDeleteCustomFood={tracker.deleteCustomFood}
            />
          </div>
        )}

        {activeView === 'weekly' && (
          <WeeklyBalanceView
            summary={tracker.weeklySummary}
            targets={tracker.targets}
            goalType={tracker.profile.goalType}
            currentWeekStart={currentWeekStart}
            onPrevWeek={tracker.goToPrevWeek}
            onNextWeek={tracker.goToNextWeek}
            onCurrentWeek={tracker.goToCurrentWeek}
            onJumpToDay={(date) => {
              tracker.setSelectedDate(date);
              handleSelectView('daily');
            }}
          />
        )}

        {activeView === 'settings' && (
          <NutritionTargetSettings
            profile={tracker.profile}
            targets={tracker.targets}
            todayDate={tracker.todayDate}
            birthdayInfo={tracker.birthdayInfo}
            themePreference={preference}
            systemTheme={systemTheme}
            aiSettings={aiSettings}
            highlightAiSettings={highlightAiSettings}
            onSetThemePreference={setThemePreference}
            onUpdateProfile={tracker.updateProfile}
            onUpdateMacroRatios={tracker.updateMacroRatios}
            onApplyMacroPreset={tracker.applyMacroPreset}
            onExportBackup={tracker.exportBackupJson}
            onImportBackup={tracker.importBackupJson}
            onResetAllData={tracker.resetAllData}
            onSaveAiSettings={handleSaveAiSettings}
            onClearAiSettings={handleClearAiSettings}
          />
        )}
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3.5 font-mono text-[11px] tracking-wider text-[var(--text-secondary)] sm:px-6">
          <span>CALORIE COMMAND LAYER · LOCAL STORAGE</span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-cyan)]" aria-hidden="true" />
            SYNC: LOCAL_OK
          </span>
        </div>
      </footer>
    </div>
  );
}

export default App;
