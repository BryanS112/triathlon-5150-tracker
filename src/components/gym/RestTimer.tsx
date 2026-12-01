"use client";

import * as React from "react";
import { BellRing, Pause, Play, RotateCcw, Timer } from "lucide-react";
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
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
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
      ? Math.max(
          0,
          Math.min(100, ((targetSec - remainingSec) / targetSec) * 100)
        )
      : 0;

  return (
    <div
      className={cn(
        "sticky top-14 md:top-2 z-20 rounded-xl border bg-card/90 backdrop-blur-xl p-3.5 transition-colors",
        isFinished
          ? "border-moss/40 bg-moss/10"
          : isRunning
          ? "border-primary/40"
          : "border-border"
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Reloj tabular grande y estado */}
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-lg border",
                isFinished
                  ? "border-moss/30 bg-moss/15 text-moss"
                  : isRunning
                  ? "border-champagne/30 bg-champagne/15 text-champagne"
                  : "border-border bg-muted text-muted-foreground"
              )}
            >
              {isFinished ? (
                <BellRing className="size-4" />
              ) : (
                <Timer className="size-4" />
              )}
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {isFinished
                  ? "¡Listo para la siguiente serie!"
                  : activeLabel
                  ? `Intervalo · ${activeLabel}`
                  : `Intervalo de recuperación (${targetSec}s)`}
              </p>
              <p className="font-mono text-2xl sm:text-3xl font-semibold leading-tight tracking-tight tabular-nums text-foreground">
                {formatClock(remainingSec)}
              </p>
            </div>
          </div>

          {/* Controles Play / Pause / Reset */}
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={isRunning ? "outline" : "default"}
              onClick={handleToggle}
              className={cn(
                "h-10 sm:h-9 px-3.5 text-xs",
                isRunning && "border-umber/30 bg-umber/15 text-umber"
              )}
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
              className="size-10 sm:size-9"
              aria-label="Reiniciar temporizador"
              title="Reiniciar temporizador"
            >
              <RotateCcw className="size-3.5" />
            </Button>
          </div>
        </div>

        {/* Presets rápidos */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
          {PRESET_SECONDS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => handleSelectPreset(sec)}
              className={cn(
                "min-h-10 sm:min-h-8 shrink-0 rounded-md border px-3 py-1.5 text-xs font-mono font-medium tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                targetSec === sec && isRunning
                  ? "border-primary/30 bg-primary/15 text-primary"
                  : "border-border bg-background text-muted-foreground hover:bg-primary/10 hover:text-foreground"
              )}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>

      {/* Barra de progreso */}
      <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full transition-[width] duration-300",
            isFinished ? "bg-moss" : "bg-champagne"
          )}
          style={{ width: `${isFinished ? 100 : progressPct}%` }}
        />
      </div>
    </div>
  );
}
