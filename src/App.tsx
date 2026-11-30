import { useState } from 'react';
import { DailyProgressCard } from './components/dashboard/DailyProgressCard';
import { MealLogger } from './components/dashboard/MealLogger';
import { Header } from './components/layout/Header';
import { Navigation, type AppView } from './components/layout/Navigation';
import { NutritionTargetSettings } from './components/profile/NutritionTargetSettings';
import { WeeklyBalanceView } from './components/weekly/WeeklyBalanceView';
import { getWeekStartDate } from './domain';
import { useCalorieTracker } from './hooks/useCalorieTracker';
import { useTheme } from './hooks/useTheme';

export function App() {
  const [activeView, setActiveView] = useState<AppView>('daily');
  const {
    theme,
    preference,
    systemTheme,
    toggleTheme,
    setThemePreference,
  } = useTheme();
  const tracker = useCalorieTracker();

  const currentWeekStart = getWeekStartDate(tracker.todayDate);

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      <Header
        profileName={tracker.profile.name}
        targets={tracker.targets}
        theme={theme}
        themePreference={preference}
        isBirthdayToday={tracker.birthdayInfo?.isBirthdayToday ?? false}
        onToggleTheme={toggleTheme}
      />

      <Navigation activeView={activeView} onSelectView={setActiveView} />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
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
              setActiveView('daily');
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
            onSetThemePreference={setThemePreference}
            onUpdateProfile={tracker.updateProfile}
            onUpdateMacroRatios={tracker.updateMacroRatios}
            onApplyMacroPreset={tracker.applyMacroPreset}
            onExportBackup={tracker.exportBackupJson}
            onImportBackup={tracker.importBackupJson}
            onResetAllData={tracker.resetAllData}
          />
        )}
      </main>
    </div>
  );
}

export default App;
