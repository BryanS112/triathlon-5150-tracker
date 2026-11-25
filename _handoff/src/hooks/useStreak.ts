'use client';

import { useState, useEffect, useCallback } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import { calculateStreakAdherence } from '@/lib/streakCalculator';
import { DayRecord, StreakEvaluationResult } from '@/types';

interface UseStreakReturn {
  currentStreak: number;
  bestStreak: number;
  isStreakActive: boolean;
  weeklyPercentage: number;
  completedDaysThisWeek: number;
  scheduledDaysThisWeek: number;
  isLoading: boolean;
  error: string | null;
  refetchStreak: () => Promise<void>;
}

export function useStreak(userId?: string): UseStreakReturn {
  const [streakData, setStreakData] = useState<StreakEvaluationResult>({
    currentStreak: 0,
    bestStreak: 0,
    isStreakActive: false,
    weeklyCompletionPercentage: 0,
    completedDaysThisWeek: 0,
    scheduledDaysThisWeek: 0,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const fetchAndCalculateStreak = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const targetUserId = userId || (await supabase.auth.getUser()).data.user?.id;
      if (!targetUserId) {
        setIsLoading(false);
        return;
      }

      // 1. Fetch persisted streak metadata
      const { data: streakRow } = await supabase
        .from('training_streaks')
        .select('current_streak, best_streak')
        .eq('user_id', targetUserId)
        .single();

      // 2. Fetch workout history for calculation
      const { data: sessions, error: sessionErr } = await supabase
        .from('workout_sessions')
        .select('scheduled_date, status')
        .eq('user_id', targetUserId)
        .order('scheduled_date', { ascending: true });

      if (sessionErr) throw sessionErr;

      // Group by date to avoid multi-session duplicate counting
      const dateMap = new Map<string, { status: string; isRest: boolean }>();
      (sessions || []).forEach((w) => {
        const existing = dateMap.get(w.scheduled_date);
        const isCompleted = w.status === 'COMPLETED' || existing?.status === 'COMPLETED';
        dateMap.set(w.scheduled_date, {
          status: isCompleted ? 'COMPLETED' : w.status,
          isRest: w.status === 'REST_SCHEDULED',
        });
      });

      const dayRecords: DayRecord[] = Array.from(dateMap.entries()).map(([date, val]) => ({
        date,
        status: val.status as any,
        isRestDay: val.isRest,
        completedWorkoutsCount: val.status === 'COMPLETED' ? 1 : 0,
      }));

      const evaluation = calculateStreakAdherence(
        dayRecords,
        streakRow?.best_streak || 0
      );

      setStreakData(evaluation);
    } catch (err: any) {
      console.error('Error in useStreak:', err);
      setError(err.message || 'Error al calcular la racha');
    } finally {
      setIsLoading(false);
    }
  }, [userId, supabase]);

  useEffect(() => {
    fetchAndCalculateStreak();

    // Subscribe to realtime updates on workout_sessions
    const channel = supabase
      .channel('realtime:workout_sessions')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'workout_sessions' },
        () => {
          fetchAndCalculateStreak();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAndCalculateStreak, supabase]);

  return {
    currentStreak: streakData.currentStreak,
    bestStreak: streakData.bestStreak,
    isStreakActive: streakData.isStreakActive,
    weeklyPercentage: streakData.weeklyCompletionPercentage,
    completedDaysThisWeek: streakData.completedDaysThisWeek,
    scheduledDaysThisWeek: streakData.scheduledDaysThisWeek,
    isLoading,
    error,
    refetchStreak: fetchAndCalculateStreak,
  };
}
