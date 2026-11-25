import React from 'react';

interface StreakBadgeProps {
  currentStreak: number;
  bestStreak?: number;
  weeklyPercentage?: number;
  variant?: 'banner' | 'compact' | 'pill';
  showRuleNote?: boolean;
}

export const StreakBadge: React.FC<StreakBadgeProps> = ({
  currentStreak,
  bestStreak = 26,
  weeklyPercentage = 83,
  variant = 'banner',
  showRuleNote = true,
}) => {
  const isActive = currentStreak > 0;

  if (variant === 'pill') {
    return (
      <div
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all ${
          isActive
            ? 'bg-amber-500/10 border-amber-500/30 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
            : 'bg-slate-800/40 border-slate-700/30 text-slate-500'
        }`}
      >
        <span className={`text-base ${isActive ? 'animate-pulse' : 'grayscale opacity-40'}`}>
          🔥
        </span>
        <span className="text-xs font-semibold tracking-wide">
          {isActive ? `${currentStreak} Días Racha` : '0 Días · Inactiva'}
        </span>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#181b25] via-[#141720] to-[#111319] border border-[#2a2f3e] p-5 shadow-lg">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left: Streak Indicator */}
        <div className="flex items-center gap-4">
          <div
            className={`w-14 h-14 rounded-xl flex items-center justify-center border transition-all ${
              isActive
                ? 'bg-amber-500/15 border-amber-500/40 shadow-[0_0_24px_rgba(245,158,11,0.25)]'
                : 'bg-slate-800/50 border-slate-700/40'
            }`}
          >
            <span className={`text-3xl ${isActive ? 'drop-shadow-[0_0_8px_#f59e0b]' : 'grayscale opacity-30'}`}>
              🔥
            </span>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase tracking-wider font-semibold text-slate-400">
                Racha de Entrenamiento
              </span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                  isActive ? 'bg-amber-400/10 text-amber-300 border border-amber-400/20' : 'bg-slate-800 text-slate-500'
                }`}
              >
                {isActive ? 'ACTIVA' : 'INACTIVA'}
              </span>
            </div>
            <div className="text-2xl font-bold tracking-tight text-slate-100 flex items-baseline gap-2">
              {currentStreak} Días Cumplidos
              <span className="text-xs font-normal text-slate-400">/ Récord: {bestStreak} días</span>
            </div>
          </div>
        </div>

        {/* Right: Microcycle adherence info */}
        <div className="flex items-center gap-6 border-t md:border-t-0 md:border-l border-[#2a2f3e] pt-3 md:pt-0 md:pl-6">
          <div>
            <div className="text-xs text-slate-400 font-medium">Cumplimiento Semanal</div>
            <div className="text-xl font-bold text-[#c7b59d]">{weeklyPercentage}%</div>
          </div>

          {showRuleNote && (
            <div className="hidden lg:block max-w-[200px] text-[11px] leading-tight text-slate-400 bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
              ☕ <strong className="text-slate-300">Descanso programado:</strong> Preserva tu racha sin penalización.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
