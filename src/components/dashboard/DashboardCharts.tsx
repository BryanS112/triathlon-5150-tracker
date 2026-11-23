"use client";

import Link from "next/link";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
} from "recharts";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type {
  LoadTrendPoint,
  WeeklyVolumePoint,
} from "@/lib/dashboard-metrics";

const tooltipStyle = {
  backgroundColor: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--foreground)",
};

const axisTick = { fill: "var(--muted-foreground)", fontSize: 11 };

function EmptyChart({ message, cta }: { message: string; cta: string }) {
  return (
    <div className="flex h-60 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border px-4 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
      <Link href="/endurance" className={cn(buttonVariants({ size: "sm" }))}>
        {cta}
      </Link>
    </div>
  );
}

export function LoadTrendChart({
  data,
  hasData,
}: {
  data: LoadTrendPoint[];
  hasData: boolean;
}) {
  const hasLoad = hasData && data.some((d) => d.daily > 0);
  return (
    <Card className="p-4">
      <div className="mb-3">
        <h2 className="text-sm font-bold text-foreground">
          Tendencia de carga · últimos 28 días
        </h2>
        <p className="text-[11px] text-muted-foreground">
          Carga estimada (sRPE = RPE × minutos). Aguda: promedio 7 días · Crónica: promedio 28 días.
        </p>
      </div>
      {!hasLoad ? (
        <EmptyChart
          message="Aún no hay actividades con RPE registrado en los últimos 28 días."
          cta="Registrar una actividad"
        />
      ) : (
        <div className="h-64 w-full tabular-nums">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={axisTick}
                tickLine={false}
                axisLine={false}
                interval={3}
              />
              <YAxis tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar
                dataKey="daily"
                name="Carga diaria"
                fill="var(--muted-foreground)"
                fillOpacity={0.35}
                radius={[3, 3, 0, 0]}
              />
              <Line
                type="monotone"
                dataKey="acute"
                name="Aguda (7 d)"
                stroke="var(--primary)"
                strokeWidth={2.25}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="chronic"
                name="Crónica (28 d)"
                stroke="#0ea5e9"
                strokeWidth={2.25}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export function WeeklyVolumeChart({
  data,
  hasData,
}: {
  data: WeeklyVolumePoint[];
  hasData: boolean;
}) {
  const hasVolume = hasData && data.some((d) => d.run + d.bike + d.swim + d.gym + d.brick > 0);
  const showBrick = data.some((d) => d.brick > 0);
  return (
    <Card className="p-4">
      <div className="mb-3">
        <h2 className="text-sm font-bold text-foreground">
          Volumen semanal por disciplina · 6 semanas
        </h2>
        <p className="text-[11px] text-muted-foreground">
          Minutos entrenados por semana (la etiqueta indica el lunes).
        </p>
      </div>
      {!hasVolume ? (
        <EmptyChart
          message="Aún no hay actividades registradas en las últimas 6 semanas."
          cta="Registrar una actividad"
        />
      ) : (
        <div className="h-64 w-full tabular-nums">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} />
              <YAxis tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="run" name="Carrera" stackId="v" fill="#10b981" />
              <Bar dataKey="bike" name="Ciclismo" stackId="v" fill="#f59e0b" />
              <Bar dataKey="swim" name="Natación" stackId="v" fill="#0ea5e9" />
              <Bar dataKey="gym" name="Gimnasio" stackId="v" fill="#f43f5e" />
              {showBrick && (
                <Bar dataKey="brick" name="Brick" stackId="v" fill="#fb923c" radius={[3, 3, 0, 0]} />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
