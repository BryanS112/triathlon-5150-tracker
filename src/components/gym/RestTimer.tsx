"use client";

import * as React from "react";
import { Timer, Play, Pause, RotateCcw, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PRESET_SECONDS = [60, 90, 120, 150, 180];

export interface RestTimerTrigger {
  seconds: number;
  label?: string;
  nonce: number;
}

interface RestTimerProps {
  initialSeconds?: number;
  initialLabel?: string | null;
  autoStart?: boolean;
}

function formatClock(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function RestTimer({
  initialSeconds = 90,
  initialLabel = null,
  autoStart = false,
}: RestTimerProps) {
  const safeInitial = Math.max(5, initialSeconds);
  const [targetSec, setTargetSec] = React.useState(safeInitial);
  const [remainingSec, setRemainingSec] = React.useState(safeInitial);
  const [isRunning, setIsRunning] = React.useState(autoStart);
  const [activeLabel, setActiveLabel] = React.useState<string | null>(
    initialLabel
  );

  React.useEffect(() => {
    if (!isRunning) return;
    const intervalId = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [isRunning]);

  const handleSelectPreset = (sec: number) => {
    setTargetSec(sec);
    setRemainingSec(sec);
    setActiveLabel(null);
    setIsRunning(true);
  };

  const handleToggle = () => {
    if (remainingSec === 0) {
      setRemainingSec(targetSec);
      setIsRunning(true);
      return;
    }
    setIsRunning((prev) => !prev);
  };

  const handleReset = () => {
    setIsRunning(false);
    setRemainingSec(targetSec);
  };

  const isFinished = remainingSec === 0 && !isRunning;
  const progressPct =
    targetSec > 0
      ? Math.max(0, Math.min(100, ((targetSec - remainingSec) / targetSec) * 100))
      : 0;

  return (
    <div
      className={cn(
        "sticky top-14 md:top-2 z-20 rounded-xl border bg-card/95 backdrop-blur-md p-3 shadow-sm transition-colors",
        isFinished
          ? "border-emerald-500/50 bg-emerald-500/5"
          : isRunning
          ? "border-primary/40"
          : "border-border"
      )}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        {/* Reloj y estado */}
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-lg",
                isFinished
                  ? "bg-emerald-500 text-white"
                  : isRunning
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {isFinished ? (
                <BellRing className="size-4" />
              ) : (
                <Timer className="size-4" />
              )}
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xl font-bold tracking-tight text-foreground">
                  {formatClock(remainingSec)}
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {isFinished
                    ? "¡Listo para la siguiente serie!"
                    : activeLabel
                    ? activeLabel
                    : `Descanso (${targetSec}s)`}
                </span>
              </div>
            </div>
          </div>

          {/* Controles Play / Pause / Reset */}
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={isRunning ? "secondary" : "default"}
              onClick={handleToggle}
              className="h-8 px-2.5 text-xs"
            >
              {isRunning ? (
                <>
                  <Pause className="size-3.5" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="size-3.5" />
                  <span>{remainingSec === 0 ? "Repetir" : "Iniciar"}</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              onClick={handleReset}
              className="size-8"
              aria-label="Reiniciar temporizador"
              title="Reiniciar temporizador"
            >
              <RotateCcw className="size-3.5" />
            </Button>
          </div>
        </div>

        {/* Presets rápidos */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
          {PRESET_SECONDS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => handleSelectPreset(sec)}
              className={cn(
                "shrink-0 rounded-md border px-2 py-1 text-[11px] font-mono font-medium transition-colors cursor-pointer",
                targetSec === sec && isRunning
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>

      {/* Barra de progreso */}
      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full transition-all duration-300",
            isFinished ? "bg-emerald-500" : "bg-primary"
          )}
          style={{ width: `${isFinished ? 100 : progressPct}%` }}
        />
      </div>
    </div>
  );
}
