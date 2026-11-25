'use client';

import React, { useState } from 'react';
import { DisciplineType, WorkoutSession } from '@/types';

interface CompleteWorkoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: WorkoutSession;
  onSuccess: (updatedSession: WorkoutSession) => void;
}

export const CompleteWorkoutModal: React.FC<CompleteWorkoutModalProps> = ({
  isOpen,
  onClose,
  session,
  onSuccess,
}) => {
  if (!isOpen) return null;

  // Primary Metrics
  const [actualDuration, setActualDuration] = useState<number>(session.planned_duration_min || 60);
  const [actualDistanceM, setActualDistanceM] = useState<number>(session.planned_distance_m || 0);
  const [rpeScore, setRpeScore] = useState<number>(7.0);
  const [notes, setNotes] = useState<string>('');

  // Discipline-Specific Telemetry
  const [avgHeartRate, setAvgHeartRate] = useState<number | ''>(142);
  const [avgPowerWatts, setAvgPowerWatts] = useState<number | ''>(210); // Cycling
  const [cadenceRpm, setCadenceRpm] = useState<number | ''>(90); // Cycling (RPM) / Running (SPM)
  const [strokeRateCpm, setStrokeRateCpm] = useState<number | ''>(34); // Swimming
  const [swolfScore, setSwolfScore] = useState<number | ''>(31); // Swimming

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    if (actualDuration <= 0) {
      setErrorMessage('La duración real debe ser mayor a 0 minutos.');
      setIsSubmitting(false);
      return;
    }

    try {
      const payload = {
        sessionId: session.id,
        actualDurationMin: Number(actualDuration),
        actualDistanceM: session.discipline !== 'GYM' ? Number(actualDistanceM) : undefined,
        rpeScore: Number(rpeScore),
        avgHeartRate: avgHeartRate ? Number(avgHeartRate) : undefined,
        avgPowerWatts: session.discipline === 'BIKE' && avgPowerWatts ? Number(avgPowerWatts) : undefined,
        notes: notes.trim(),
        disciplineTelemetry: {
          avgCadenceRpm: cadenceRpm ? Number(cadenceRpm) : undefined,
          strokeRateCpm: session.discipline === 'SWIM' && strokeRateCpm ? Number(strokeRateCpm) : undefined,
          swolfScore: session.discipline === 'SWIM' && swolfScore ? Number(swolfScore) : undefined,
        },
      };

      const res = await fetch('/api/workouts/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al completar la sesión');
      }

      onSuccess(data.session);
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Error de conexión');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getDisciplineLabel = (type: DisciplineType) => {
    switch (type) {
      case 'GYM': return 'Fuerza & Biomecánica (Gym)';
      case 'BIKE': return 'Ciclismo de Ruta (Bike)';
      case 'RUN': return 'Carrera a Pie (Run)';
      case 'SWIM': return 'Natación Técnica (Swim)';
      default: return type;
    }
  };

  const getRpeDescription = (val: number) => {
    if (val <= 3) return 'Recuperativo / Regenerativo';
    if (val <= 5) return 'Aeróbico Z2 (Base)';
    if (val <= 7) return 'Tempo / Umbral Aeróbico';
    if (val <= 8.5) return 'Fuerza / Umbral Anaeróbico';
    return 'Esfuerzo Máximo / All-Out';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-xl rounded-2xl bg-[#141720] border border-[#2a2f3e] p-6 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-[#232734]">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-semibold tracking-wider uppercase text-[#c7b59d]">
                {getDisciplineLabel(session.discipline)}
              </span>
              <span className="text-slate-600">•</span>
              <span className="text-xs text-slate-400 font-mono">{session.scheduled_date}</span>
            </div>
            <h3 className="text-xl font-bold tracking-tight text-slate-100">{session.title}</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#181b25] border border-[#2a2f3e] text-slate-400 hover:text-slate-200 transition-colors"
          >
            ✕
          </button>
        </div>

        {errorMessage && (
          <div className="mt-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-400">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Planned vs Actual Duration */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 rounded-xl bg-[#181b25] border border-[#232734]">
              <span className="text-[11px] text-slate-500 uppercase tracking-wider block mb-1">Planificado</span>
              <span className="text-lg font-mono font-bold text-slate-300">
                {session.planned_duration_min} min
                {session.planned_distance_m ? ` · ${(session.planned_distance_m / 1000).toFixed(1)} km` : ''}
              </span>
            </div>

            <div>
              <label className="text-xs text-slate-300 font-medium block mb-1.5">
                Duración Real (Minutos) <span className="text-amber-400">*</span>
              </label>
              <input
                type="number"
                min="1"
                max="600"
                required
                value={actualDuration}
                onChange={(e) => setActualDuration(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-xl bg-[#181b25] border border-[#2a2f3e] text-slate-100 font-mono focus:border-[#c7b59d] focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Distance Input for Endurance Disciplines */}
          {session.discipline !== 'GYM' && (
            <div>
              <label className="text-xs text-slate-300 font-medium block mb-1.5">
                Distancia Real Ejecutada (Metros) <span className="text-amber-400">*</span>
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min="0"
                  step="50"
                  required
                  value={actualDistanceM}
                  onChange={(e) => setActualDistanceM(Number(e.target.value))}
                  className="flex-1 px-3 py-2 text-sm rounded-xl bg-[#181b25] border border-[#2a2f3e] text-slate-100 font-mono focus:border-[#c7b59d] focus:outline-none transition-colors"
                />
                <span className="text-xs text-slate-400 font-mono w-24">
                  {(actualDistanceM / 1000).toFixed(2)} km
                </span>
              </div>
            </div>
          )}

          {/* RPE & Borg CR-10 */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300 font-medium">
                Percepción de Esfuerzo (RPE Borg CR-10): <strong className="text-[#c7b59d] font-mono">{rpeScore} / 10</strong>
              </span>
              <span className="text-slate-500 text-[11px] font-medium">
                {getRpeDescription(rpeScore)}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              step="0.5"
              value={rpeScore}
              onChange={(e) => setRpeScore(Number(e.target.value))}
              className="w-full accent-[#c7b59d]"
            />
          </div>

          {/* Discipline Specific Fields */}
          <div className="p-4 rounded-xl bg-[#111319] border border-[#1f2432] space-y-3">
            <span className="text-[11px] font-semibold text-slate-400 tracking-wider uppercase block">
              Telemetría Específica ({session.discipline})
            </span>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">FC Promedio (BPM)</label>
                <input
                  type="number"
                  placeholder="142"
                  value={avgHeartRate}
                  onChange={(e) => setAvgHeartRate(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#181b25] border border-[#2a2f3e] text-slate-200 font-mono focus:border-[#c7b59d] focus:outline-none"
                />
              </div>

              {session.discipline === 'BIKE' && (
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Potencia Media (Watts)</label>
                  <input
                    type="number"
                    placeholder="210"
                    value={avgPowerWatts}
                    onChange={(e) => setAvgPowerWatts(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#181b25] border border-[#2a2f3e] text-slate-200 font-mono focus:border-[#c7b59d] focus:outline-none"
                  />
                </div>
              )}

              {(session.discipline === 'BIKE' || session.discipline === 'RUN') && (
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">
                    {session.discipline === 'BIKE' ? 'Cadencia (RPM)' : 'Cadencia (SPM)'}
                  </label>
                  <input
                    type="number"
                    placeholder={session.discipline === 'BIKE' ? '90' : '178'}
                    value={cadenceRpm}
                    onChange={(e) => setCadenceRpm(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#181b25] border border-[#2a2f3e] text-slate-200 font-mono focus:border-[#c7b59d] focus:outline-none"
                  />
                </div>
              )}

              {session.discipline === 'SWIM' && (
                <>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Frecuencia Brazada (CPM)</label>
                    <input
                      type="number"
                      placeholder="34"
                      value={strokeRateCpm}
                      onChange={(e) => setStrokeRateCpm(e.target.value ? Number(e.target.value) : '')}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#181b25] border border-[#2a2f3e] text-slate-200 font-mono focus:border-[#c7b59d] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Índice SWOLF</label>
                    <input
                      type="number"
                      placeholder="31"
                      value={swolfScore}
                      onChange={(e) => setSwolfScore(e.target.value ? Number(e.target.value) : '')}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#181b25] border border-[#2a2f3e] text-slate-200 font-mono focus:border-[#c7b59d] focus:outline-none"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs text-slate-300 font-medium block mb-1.5">
              Sensaciones & Observaciones Técnicas
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Sensaciones en acople aerodinámico, activación de serrato anterior, calor y humedad..."
              className="w-full p-3 rounded-xl bg-[#181b25] border border-[#2a2f3e] text-xs text-slate-200 focus:border-[#c7b59d] focus:outline-none transition-colors"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#232734]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl bg-[#181b25] hover:bg-[#232734] border border-[#2a2f3e] text-slate-300 text-xs font-semibold transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-[#c7b59d] hover:bg-[#b8a58b] text-[#0c0e13] text-xs font-bold transition-all shadow-md flex items-center gap-2"
            >
              {isSubmitting ? (
                <span>Registrando...</span>
              ) : (
                <>
                  <span>✓</span> Guardar y Completar Sesión
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
