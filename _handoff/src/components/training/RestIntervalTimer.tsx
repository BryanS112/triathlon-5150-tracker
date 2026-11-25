import React, { useState, useEffect } from 'react';

interface RestTimerProps {
  initialSeconds?: number;
  onTimerComplete?: () => void;
}

export const RestIntervalTimer: React.FC<RestTimerProps> = ({
  initialSeconds = 90,
  onTimerComplete,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isRunning && secondsLeft > 0) {
      interval = setInterval(() => {
        setSecondsLeft((prev) => prev - 1);
      }, 1000);
    } else if (secondsLeft === 0 && isRunning) {
      setIsRunning(false);
      if (onTimerComplete) onTimerComplete();
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, secondsLeft, onTimerComplete]);

  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="rounded-xl bg-[#141720] border border-[#2a2f3e] p-4 text-center">
      <div className="text-xs uppercase tracking-wider text-slate-400 mb-1">
        Intervalo de Recuperación
      </div>
      <div className="text-4xl font-mono font-bold tracking-tight text-slate-100 mb-3">
        {formatTime(secondsLeft)}
      </div>

      <div className="flex items-center justify-center gap-2">
        <button
          onClick={() => setIsRunning(!isRunning)}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            isRunning
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              : 'bg-[#c7b59d] text-[#0c0e13] hover:bg-[#b8a58b]'
          }`}
        >
          {isRunning ? 'Pausar' : 'Iniciar'}
        </button>

        <button
          onClick={() => {
            setIsRunning(false);
            setSecondsLeft(initialSeconds);
          }}
          className="px-3 py-1.5 rounded-lg text-xs bg-[#181b25] border border-[#2a2f3e] text-slate-400 hover:text-slate-200"
        >
          Reiniciar
        </button>
      </div>
    </div>
  );
};
