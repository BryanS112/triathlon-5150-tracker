import { type LucideIcon, Clock } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ModulePlaceholderProps {
  title: string;
  subtitle: string;
  description: string;
  phaseBadge: string;
  icon: LucideIcon;
  highlights: string[];
}

export function ModulePlaceholder({
  title,
  subtitle,
  description,
  phaseBadge,
  icon: Icon,
  highlights,
}: ModulePlaceholderProps) {
  return (
    <div className="space-y-6">
      {/* Encabezado de página */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-5">
        <div className="flex items-center gap-3.5">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
            <Icon className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {title}
            </h1>
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <Badge variant="accent" className="w-fit gap-1.5 py-1 px-3">
          <Clock className="size-3.5" />
          <span>{phaseBadge}</span>
        </Badge>
      </div>

      {/* Tarjeta de estado placeholder */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base font-semibold">
              Alcance del módulo
            </CardTitle>
            <Badge variant="secondary" className="text-xs font-mono">
              5150 Cartagena
            </Badge>
          </div>
          <CardDescription className="text-sm leading-relaxed pt-1">
            {description}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-muted/40 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Funcionalidades planificadas ({phaseBadge})
            </p>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm text-foreground"
                >
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
