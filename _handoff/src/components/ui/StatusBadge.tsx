import React from 'react';
import { DayStatus } from '@/lib/streakCalculator';

interface StatusBadgeProps {
  status: DayStatus;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  switch (status) {
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#10b981]/10 border border-[#10b981]/30 text-[#10b981]">
          <span>✓</span> Completado
        </span>
      );
    case 'PENDING':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[#c7b59d]/10 border border-[#c7b59d]/40 text-[#c7b59d]">
          <span>⏱</span> Pendiente
        </span>
      );
    case 'MISSED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-red-500/10 border border-red-500/30 text-red-400">
          <span>✕</span> Incumplido
        </span>
      );
    case 'REST_SCHEDULED':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800/80 border border-slate-700/50 text-slate-300">
          <span>☕</span> Descanso Protegido
        </span>
      );
  }
};
