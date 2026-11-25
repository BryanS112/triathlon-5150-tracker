'use server';

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { calculateStreakAdherence } from '@/lib/streakCalculator';
import { DayRecord } from '@/types';

function getSupabaseServer() {
  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: any) {
          cookieStore.set({ name, value, ...options });
        },
        remove(name: string, options: any) {
          cookieStore.set({ name, value: '', ...options });
        },
      },
    }
  );
}

export interface CompleteWorkoutInput {
  sessionId: string;
  actualDurationMin: number;
  actualDistanceM?: number;
  rpeScore: number;
  avgHeartRate?: number;
  avgPowerWatts?: number;
  notes?: string;
  disciplineTelemetry?: {
    avgCadenceRpm?: number;
    strokeRateCpm?: number;
    swolfScore?: number;
  };
}

export async function completeWorkoutAction(input: CompleteWorkoutInput) {
  const supabase = getSupabaseServer();

  // 1. Authenticate user via SSR cookie
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error('No autorizado: sesión no válida');
  }

  // 2. Fetch session and verify ownership
  const { data: session, error: sessionFetchError } = await supabase
    .from('workout_sessions')
    .select('*')
    .eq('id', input.sessionId)
    .eq('user_id', user.id)
    .single();

  if (sessionFetchError || !session) {
    throw new Error('Sesión no encontrada o acceso denegado');
  }

  const completedAt = new Date().toISOString();

  // 3. Mark workout as COMPLETED
  const { data: updatedSession, error: updateError } = await supabase
    .from('workout_sessions')
    .update({
      actual_duration_min: input.actualDurationMin,
      actual_distance_m: input.actualDistanceM ?? null,
      rpe_score: input.rpeScore,
      avg_heart_rate: input.avgHeartRate ?? null,
      avg_power_watts: input.avgPowerWatts ?? null,
      notes: input.notes ?? null,
      status: 'COMPLETED',
      completed_at: completedAt,
    })
    .eq('id', input.sessionId)
    .select()
    .single();

  if (updateError) {
    throw new Error(`Error al actualizar la sesión: ${updateError.message}`);
  }

  // 4. Save endurance telemetry if provided
  if (input.disciplineTelemetry && (session.discipline === 'BIKE' || session.discipline === 'RUN' || session.discipline === 'SWIM')) {
    await supabase.from('endurance_session_telemetry').upsert({
      session_id: input.sessionId,
      avg_cadence_rpm: input.disciplineTelemetry.avgCadenceRpm ?? null,
      stroke_rate_cpm: input.disciplineTelemetry.strokeRateCpm ?? null,
      swolf_score: input.disciplineTelemetry.swolfScore ?? null,
    }, { onConflict: 'session_id' });
  }

  // 5. Deterministic Streak Recalculation
  const { data: allWorkouts } = await supabase
    .from('workout_sessions')
    .select('scheduled_date, status')
    .eq('user_id', user.id)
    .order('scheduled_date', { ascending: true });

  const { data: streakRow } = await supabase
    .from('training_streaks')
    .select('*')
    .eq('user_id', user.id)
    .single();

  // Group by date to strictly enforce that multiple workouts on the same day count as 1 day
  const dateMap = new Map<string, { status: string; isRest: boolean }>();
  (allWorkouts || []).forEach((w) => {
    const existing = dateMap.get(w.scheduled_date);
    const isCompleted = w.status === 'COMPLETED' || existing?.status === 'COMPLETED';
    dateMap.set(w.scheduled_date, {
      status: isCompleted ? 'COMPLETED' : w.status,
      isRest: w.status === 'REST_SCHEDULED',
    });
  });

  const records: DayRecord[] = Array.from(dateMap.entries()).map(([date, val]) => ({
    date,
    status: val.status as any,
    isRestDay: val.isRest,
    completedWorkoutsCount: val.status === 'COMPLETED' ? 1 : 0,
  }));

  const streakResult = calculateStreakAdherence(records, streakRow?.best_streak || 0);

  // 6. Update training_streaks table
  await supabase
    .from('training_streaks')
    .upsert({
      user_id: user.id,
      current_streak: streakResult.currentStreak,
      best_streak: streakResult.bestStreak,
      last_evaluated_date: new Date().toISOString().split('T')[0],
      updated_at: new Date().toISOString(),
    });

  revalidatePath('/dashboard');
  revalidatePath('/calendar');

  return { success: true, session: updatedSession, streakResult };
}
