import React from 'react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { DayStatus } from '@/lib/streakCalculator';

export interface CalendarDayItem {
  dayName: string; // 'LUN', 'MAR', etc.
  dayNumber: number; // 14, 15, etc.
  isToday: boolean;
  discipline: string;
  sessionTitle: string;
  status: DayStatus;
  plannedDuration: string;
  actualDuration?: string;
  rpe?: number;
}

export const CalendarDayColumn: React.FC<{
  item: CalendarDayItem;
  onSelect: (day: CalendarDayItem) => void;
}> = ({ item, onSelect }) => {
  return (
    <div
      onClick={() => onSelect(item)}
      className={`cursor-pointer rounded-xl p-4 flex flex-col justify-between transition-all border ${
        item.isToday
          ? 'bg-[#181b25] border-[#c7b59d] shadow-[0_0_15px_rgba(199,181,157,0.15)]'
          : 'bg-[#111319] hover:bg-[#141720] border-[#1f2432]'
      }`}
    >
      <div>
        <div className="flex items-center justify-between pb-3 border-b border-[#232734] mb-3">
          <span className={`text-xs font-semibold ${item.isToday ? 'text-[#c7b59d]' : 'text-slate-400'}`}>
            {item.dayName}
          </span>
          <span className={`text-lg font-bold ${item.isToday ? 'text-slate-100' : 'text-slate-300'}`}>
            {item.dayNumber}
          </span>
        </div>

        <div className="mb-2">
          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
            {item.discipline}
          </span>
          <h4 className="text-sm font-medium text-slate-100 line-clamp-2 mt-0.5">
            {item.sessionTitle}
          </h4>
        </div>
      </div>

      <div className="pt-3 border-t border-[#1f2432]/60 flex flex-col gap-2">
        <StatusBadge status={item.status} />

        <div className="text-[11px] text-slate-400 flex items-center justify-between">
          <span>Plan: {item.plannedDuration}</span>
          {item.actualDuration && (
            <span className="text-slate-200 font-medium">Real: {item.actualDuration}</span>
          )}
        </div>
      </div>
    </div>
  );
};
