import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Footprints,
  Bike,
  Waves,
  Dumbbell,
  Flame,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import {
  formatMinutes,
  type WeekKpis as WeekKpisData,
} from "@/lib/dashboard-metrics";

interface KpiTileProps {
  label: string;
  value: string;
  sub?: string;
  icon: LucideIcon;
  iconClass?: string;
}

function KpiTile({ label, value, sub, icon: Icon, iconClass }: KpiTileProps) {
  return (
    <Card className="p-3.5 transition-colors hover:border-primary/25">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        <Icon className={`size-3.5 ${iconClass ?? ""}`} />
        {label}
      </div>
      <p className="mt-2 font-display text-2xl font-semibold leading-none tracking-tight tabular-nums text-foreground">
        {value}
      </p>
      {sub && (
        <p className="mt-1.5 text-[11px] text-muted-foreground tabular-nums">
          {sub}
        </p>
      )}
    </Card>
  );
}

export function WeekKpis({ kpis }: { kpis: WeekKpisData }) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Semana actual (Lun–Dom)
        </h2>
        <Link
          href="/calendar"
          className="text-xs font-medium text-primary hover:underline"
        >
          Ver calendario →
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <KpiTile
          label="Cumplimiento"
          icon={CheckCircle2}
          iconClass="text-moss"
          value={
            kpis.compliancePct !== null ? `${kpis.compliancePct}%` : "—"
          }
          sub={
            kpis.plannedCount > 0
              ? `${kpis.completedCount} de ${kpis.plannedCount} sesiones`
              : "Sin sesiones planificadas"
          }
        />
        <KpiTile
          label="Tiempo entrenado"
          icon={Clock}
          iconClass="text-champagne"
          value={formatMinutes(kpis.totalMinutes)}
        />
        <KpiTile
          label="Carga 7 días"
          icon={Flame}
          iconClass="text-champagne"
          value={`${kpis.acuteLoad7d.toLocaleString("es-CO")}`}
          sub="Carga estimada (sRPE)"
        />
        <KpiTile
          label="Aguda : Crónica"
          icon={Flame}
          iconClass="text-slate-tone"
          value={
            kpis.acuteChronicRatio !== null
              ? kpis.acuteChronicRatio.toFixed(2)
              : "—"
          }
          sub={`Crónica ${kpis.chronicLoadWeeklyAvg.toLocaleString("es-CO")}/sem · sRPE`}
        />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <KpiTile
          label="Carrera"
          icon={Footprints}
          iconClass="text-moss"
          value={`${kpis.runKm} km`}
        />
        <KpiTile
          label="Ciclismo"
          icon={Bike}
          iconClass="text-umber"
          value={`${kpis.bikeKm} km`}
        />
        <KpiTile
          label="Natación"
          icon={Waves}
          iconClass="text-slate-tone"
          value={`${kpis.swimM.toLocaleString("es-CO")} m`}
        />
        <KpiTile
          label="Gimnasio"
          icon={Dumbbell}
          iconClass="text-champagne"
          value={`${kpis.gymSessions}`}
          sub={kpis.gymSessions === 1 ? "sesión" : "sesiones"}
        />
      </div>
    </section>
  );
}
