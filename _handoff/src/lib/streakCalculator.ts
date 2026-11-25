export type DayStatus = 'COMPLETED' | 'PENDING' | 'MISSED' | 'REST_SCHEDULED';

export interface DayRecord {
  date: string; // ISO format 'YYYY-MM-DD'
  status: DayStatus;
  isRestDay: boolean;
  completedWorkoutsCount: number;
}

export interface StreakEvaluationResult {
  currentStreak: number;
  bestStreak: number;
  isStreakActive: boolean;
  weeklyCompletionPercentage: number;
  completedDaysThisWeek: number;
  scheduledDaysThisWeek: number;
}

/**
 * Calculates deterministic streak adherence based on athletic microcycle rules.
 * Rules:
 * 1. Date with status COMPLETED adds +1 to current streak.
 * 2. Date with isRestDay === true preserves streak without incrementing or resetting.
 * 3. Multiple completed sessions on the same date count as exactly 1 streak increment.
 * 4. A past date (< today) that was scheduled and has status !== COMPLETED and !isRestDay resets streak to 0.
 * 5. Best streak tracks the historical maximum.
 */
export function calculateStreakAdherence(
  records: DayRecord[],
  historicalBestStreak: number = 0,
  todayIso: string = new Date().toISOString().split('T')[0]
): StreakEvaluationResult {
  // Sort records chronologically
  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));

  let currentStreak = 0;
  let runningBest = historicalBestStreak;

  for (const day of sorted) {
    const isPast = day.date < todayIso;
    const isToday = day.date === todayIso;

    if (day.status === 'COMPLETED') {
      currentStreak += 1;
      if (currentStreak > runningBest) {
        runningBest = currentStreak;
      }
    } else if (day.isRestDay || day.status === 'REST_SCHEDULED') {
      // Neutral day: streak is preserved, no increment, no break
      continue;
    } else if (isPast && day.status !== 'COMPLETED') {
      // Missed scheduled session in the past resets active streak
      currentStreak = 0;
    } else if (isToday && day.status === 'PENDING') {
      // Today is pending: streak from yesterday remains valid
      continue;
    }
  }

  // Calculate microcycle (last 7 days or current week) compliance
  const last7Days = sorted.slice(-7);
  const scheduledDays = last7Days.filter((d) => !d.isRestDay);
  const completedDays = scheduledDays.filter((d) => d.status === 'COMPLETED');

  const weeklyCompletionPercentage = scheduledDays.length > 0
    ? Math.round((completedDays.length / scheduledDays.length) * 100)
    : 100;

  return {
    currentStreak,
    bestStreak: runningBest,
    isStreakActive: currentStreak > 0,
    weeklyCompletionPercentage,
    completedDaysThisWeek: completedDays.length,
    scheduledDaysThisWeek: scheduledDays.length,
  };
}
