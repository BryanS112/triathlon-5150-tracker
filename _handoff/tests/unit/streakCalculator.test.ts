import { describe, it, expect } from 'vitest';
import { calculateStreakAdherence } from '../../src/lib/streakCalculator';
import { DayRecord } from '../../src/types';

describe('calculateStreakAdherence Engine', () => {
  const TODAY = '2025-05-18'; // Simulated Sunday

  describe('1. Completing a scheduled training day', () => {
    it('should increment the streak by +1 for each completed scheduled day', () => {
      const records: DayRecord[] = [
        { date: '2025-05-12', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-13', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-14', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
      ];

      const result = calculateStreakAdherence(records, 0, TODAY);

      expect(result.currentStreak).toBe(3);
      expect(result.isStreakActive).toBe(true);
      expect(result.bestStreak).toBe(3);
    });

    it('should calculate a 1-day streak if only yesterday was completed', () => {
      const records: DayRecord[] = [
        { date: '2025-05-17', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
      ];

      const result = calculateStreakAdherence(records, 0, TODAY);

      expect(result.currentStreak).toBe(1);
      expect(result.isStreakActive).toBe(true);
    });
  });

  describe('2. Anti-duplicate rule: Multiple workouts on the same day', () => {
    it('should count multiple workouts on the same date as exactly 1 streak increment', () => {
      // In the application layer, sessions on the same date are grouped before passing to the engine.
      // Even if multiple records exist or completedWorkoutsCount is 2, it counts as 1.
      const records: DayRecord[] = [
        { date: '2025-05-15', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 2 },
        { date: '2025-05-16', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 3 },
      ];

      const result = calculateStreakAdherence(records, 0, TODAY);

      expect(result.currentStreak).toBe(2);
      expect(result.bestStreak).toBe(2);
    });
  });

  describe('3. Scheduled rest days protection', () => {
    it('should preserve the active streak without incrementing or penalty on REST_SCHEDULED days', () => {
      const records: DayRecord[] = [
        { date: '2025-05-12', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 }, // LUN (+1 -> 1)
        { date: '2025-05-13', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 }, // MAR (+1 -> 2)
        { date: '2025-05-14', status: 'REST_SCHEDULED', isRestDay: true, completedWorkoutsCount: 0 }, // MIE (Rest -> 2)
        { date: '2025-05-15', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 }, // JUE (+1 -> 3)
      ];

      const result = calculateStreakAdherence(records, 0, TODAY);

      expect(result.currentStreak).toBe(3);
      expect(result.isStreakActive).toBe(true);
    });

    it('should maintain streak if yesterday was a scheduled rest day', () => {
      const records: DayRecord[] = [
        { date: '2025-05-16', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-17', status: 'REST_SCHEDULED', isRestDay: true, completedWorkoutsCount: 0 }, // Saturday rest
      ];

      const result = calculateStreakAdherence(records, 0, TODAY);

      expect(result.currentStreak).toBe(1);
      expect(result.isStreakActive).toBe(true);
    });
  });

  describe('4. Missing a scheduled training day breaks the streak', () => {
    it('should reset currentStreak to 0 if a scheduled past day was MISSED', () => {
      const records: DayRecord[] = [
        { date: '2025-05-12', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-13', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-14', status: 'MISSED', isRestDay: false, completedWorkoutsCount: 0 }, // Broken streak
        { date: '2025-05-15', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 }, // New start
      ];

      const result = calculateStreakAdherence(records, 10, TODAY);

      // Streak was reset on the 14th, then incremented by 1 on the 15th
      expect(result.currentStreak).toBe(1);
      expect(result.isStreakActive).toBe(true);
      expect(result.bestStreak).toBe(10); // Historical best preserved
    });

    it('should result in 0 current streak if the most recent past scheduled day was missed', () => {
      const records: DayRecord[] = [
        { date: '2025-05-15', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-16', status: 'MISSED', isRestDay: false, completedWorkoutsCount: 0 },
      ];

      const result = calculateStreakAdherence(records, 5, TODAY);

      expect(result.currentStreak).toBe(0);
      expect(result.isStreakActive).toBe(false);
      expect(result.bestStreak).toBe(5);
    });
  });

  describe('5. Today PENDING status handling', () => {
    it('should not break streak if today is PENDING and scheduled', () => {
      const records: DayRecord[] = [
        { date: '2025-05-16', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-17', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: TODAY, status: 'PENDING', isRestDay: false, completedWorkoutsCount: 0 }, // Today awaiting completion
      ];

      const result = calculateStreakAdherence(records, 0, TODAY);

      expect(result.currentStreak).toBe(2);
      expect(result.isStreakActive).toBe(true);
    });

    it('should increment streak if today is already COMPLETED', () => {
      const records: DayRecord[] = [
        { date: '2025-05-17', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: TODAY, status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
      ];

      const result = calculateStreakAdherence(records, 0, TODAY);

      expect(result.currentStreak).toBe(2);
      expect(result.isStreakActive).toBe(true);
    });
  });

  describe('6. Historical Best Streak Tracking', () => {
    it('should update bestStreak if current streak surpasses historical best', () => {
      const records: DayRecord[] = [
        { date: '2025-05-12', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-13', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-14', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-15', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
      ];

      const result = calculateStreakAdherence(records, 2, TODAY); // Historical best was 2

      expect(result.currentStreak).toBe(4);
      expect(result.bestStreak).toBe(4); // Upgraded to 4
    });

    it('should preserve higher historical best if current streak is lower', () => {
      const records: DayRecord[] = [
        { date: '2025-05-17', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
      ];

      const result = calculateStreakAdherence(records, 26, TODAY);

      expect(result.currentStreak).toBe(1);
      expect(result.bestStreak).toBe(26);
    });
  });

  describe('7. Weekly Completion Percentage Calculation', () => {
    it('should accurately compute percentage of scheduled non-rest days completed in last 7 days', () => {
      // 6 scheduled days, 1 rest day. 5 completed out of 6 scheduled = ~83%
      const records: DayRecord[] = [
        { date: '2025-05-12', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-13', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-14', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-15', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-16', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-17', status: 'MISSED', isRestDay: false, completedWorkoutsCount: 0 },
        { date: '2025-05-18', status: 'REST_SCHEDULED', isRestDay: true, completedWorkoutsCount: 0 },
      ];

      const result = calculateStreakAdherence(records, 0, TODAY);

      expect(result.completedDaysThisWeek).toBe(5);
      expect(result.scheduledDaysThisWeek).toBe(6);
      expect(result.weeklyCompletionPercentage).toBe(83); // Math.round((5/6)*100) = 83%
    });

    it('should return 100% completion if all scheduled sessions were completed', () => {
      const records: DayRecord[] = [
        { date: '2025-05-15', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-16', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-17', status: 'REST_SCHEDULED', isRestDay: true, completedWorkoutsCount: 0 },
      ];

      const result = calculateStreakAdherence(records, 0, TODAY);

      expect(result.weeklyCompletionPercentage).toBe(100);
      expect(result.completedDaysThisWeek).toBe(2);
      expect(result.scheduledDaysThisWeek).toBe(2);
    });
  });

  describe('8. Edge cases and empty schedules', () => {
    it('should handle completely empty records without throwing', () => {
      const result = calculateStreakAdherence([], 15, TODAY);

      expect(result.currentStreak).toBe(0);
      expect(result.bestStreak).toBe(15);
      expect(result.isStreakActive).toBe(false);
      expect(result.weeklyCompletionPercentage).toBe(100);
      expect(result.completedDaysThisWeek).toBe(0);
      expect(result.scheduledDaysThisWeek).toBe(0);
    });

    it('should sort unsorted date records chronologically before evaluating', () => {
      const records: DayRecord[] = [
        { date: '2025-05-16', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-14', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
        { date: '2025-05-15', status: 'COMPLETED', isRestDay: false, completedWorkoutsCount: 1 },
      ];

      const result = calculateStreakAdherence(records, 0, TODAY);

      expect(result.currentStreak).toBe(3);
      expect(result.isStreakActive).toBe(true);
    });
  });
});
