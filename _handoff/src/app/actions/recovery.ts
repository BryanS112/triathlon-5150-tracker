'use server';

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';

export interface RecoveryLogInput {
  logDate: string; // 'YYYY-MM-DD'
  wakeEnergy: number;
  muscleFatigue: number;
  sleepQuality: number;
  sleepDurationMin?: number;
  domsLocations: string[];
  clinicalNotes?: string;
}

export async function logDailyRecoveryAction(input: RecoveryLogInput) {
  const cookieStore = cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) { return cookieStore.get(name)?.value; },
        set(name: string, value: string, options: any) { cookieStore.set({ name, value, ...options }); },
        remove(name: string, options: any) { cookieStore.set({ name, value: '', ...options }); },
      },
    }
  );

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error('No autorizado');

  // Compute calculated readiness score (0-100) based on inputs
  const baseScore = ((input.wakeEnergy * 0.4) + (input.sleepQuality * 0.4) + ((10 - input.muscleFatigue) * 0.2)) * 10;
  const calculatedReadiness = Math.round(Math.min(100, Math.max(0, baseScore)));

  const { data, error } = await supabase
    .from('daily_recovery_logs')
    .upsert({
      user_id: user.id,
      log_date: input.logDate,
      readiness_score: calculatedReadiness,
      sleep_duration_min: input.sleepDurationMin || 468, // Default 7h 48m
      sleep_quality_score: input.sleepQuality,
      morning_energy_score: input.wakeEnergy,
      muscle_fatigue_score: input.muscleFatigue,
      doms_locations: input.domsLocations,
      clinical_notes: input.clinicalNotes || null,
      created_at: new Date().toISOString(),
    }, { onConflict: 'user_id, log_date' })
    .select()
    .single();

  if (error) throw new Error(`Error al registrar recuperación: ${error.message}`);

  revalidatePath('/recovery');
  revalidatePath('/dashboard');

  return { success: true, recoveryLog: data };
}
