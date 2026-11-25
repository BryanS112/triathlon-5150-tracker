import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { TrainingAlertsResult } from "@/lib/training-alerts";

export function TrainingAlerts({ result }: { result: TrainingAlertsResult }) {
  if (result.alerts.length === 0) {
    if (!result.hasData) return null;
    return (
      <div
        role="status"
        className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
      >
        <CheckCircle2 className="size-4 text-moss" />
        <span>Estado estable — sin alertas activas</span>
      </div>
    );
  }

  return (
    <Card className="p-3.5 space-y-2" aria-label="Alertas de entrenamiento">
      {result.alerts.map((a) => {
        const critical = a.severity === "critical";
        const Icon = critical ? ShieldAlert : AlertTriangle;
        return (
          <div
            key={a.id}
            role="alert"
            className={cn(
              "flex items-start gap-3 rounded-lg border px-3.5 py-2.5",
              critical
                ? "border-burgundy/25 bg-burgundy/12"
                : "border-umber/25 bg-umber/12"
            )}
          >
            <Icon
              className={cn(
                "mt-0.5 size-4 shrink-0",
                critical ? "text-burgundy" : "text-umber"
              )}
            />
            <div>
              <p className="font-display text-sm font-semibold text-foreground">
                {a.title}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {a.message}
              </p>
            </div>
          </div>
        );
      })}
    </Card>
  );
}
