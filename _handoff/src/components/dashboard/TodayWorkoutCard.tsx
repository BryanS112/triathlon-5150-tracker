import React from 'react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DayStatus } from '@/lib/streakCalculator';

interface TodayWorkoutCardProps {
  discipline: string;
  title: string;
  time: string;
  durationMin: number;
  status: DayStatus;
  keyDetails: string[];
  onOpenSession: () => void;
  onQuickComplete: () => void;
}

export const TodayWorkoutCard: React.FC<TodayWorkoutCardProps> = ({
  discipline,
  title,
  time,
  durationMin,
  status,
  keyDetails,
  onOpenSession,
  onQuickComplete,
}) => {
  return (
    <div className="relative rounded-2xl bg-[#141720] border border-[#2a2f3e] p-6 shadow-xl flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#c7b59d]">
              {discipline}
            </span>
            <span className="text-slate-500">•</span>
            <span className="text-xs text-slate-400">{time} hrs ({durationMin} min)</span>
          </div>
          <StatusBadge status={status} />
        </div>

        <h3 className="text-2xl font-bold tracking-tight text-slate-100 mb-3">{title}</h3>

        <div className="flex flex-wrap gap-2 mb-6">
          {keyDetails.map((detail, idx) => (
            <span
              key={idx}
              className="text-xs px-2.5 py-1 rounded-md bg-[#181b25] border border-[#232734] text-slate-300"
            >
              {detail}
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 pt-4 border-t border-[#232734]">
        <button
          onClick={onQuickComplete}
          className="flex-1 py-3 px-4 rounded-xl bg-[#c7b59d] hover:bg-[#b8a58b] text-[#0c0e13] font-semibold text-sm transition-all duration-200 shadow-md flex items-center justify-center gap-2"
        >
          <span>✓</span> Registrar y Completar Sesión
        </button>

        <button
          onClick={onOpenSession}
          className="py-3 px-4 rounded-xl bg-[#181b25] hover:bg-[#232734] border border-[#2a2f3e] text-slate-200 text-sm font-medium transition-colors"
        >
          Ver Rutina
        </button>
      </div>
    </div>
  );
};
