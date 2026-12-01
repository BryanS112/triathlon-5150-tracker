"use client";

import * as React from "react";
import { Download, Share, X } from "lucide-react";
import { usePwa } from "@/components/pwa/PwaProvider";
import { cn } from "@/lib/utils";

interface PwaInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export function PwaInstallButton({
  compact = false,
  className,
}: PwaInstallButtonProps) {
  const { canInstall, isIosInstallable, isInstalled, promptInstall } = usePwa();
  const [showIosHint, setShowIosHint] = React.useState(false);

  if (isInstalled || (!canInstall && !isIosInstallable)) {
    return null;
  }

  const handleClick = () => {
    if (canInstall) {
      void promptInstall();
    } else if (isIosInstallable) {
      setShowIosHint((v) => !v);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Instalar aplicación"
        title="Instalar 5150 Tracker en tu dispositivo"
        className={cn(
          compact
            ? "inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            : "inline-flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 h-8 text-xs font-medium text-muted-foreground transition-colors hover:border-champagne/40 hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className
        )}
      >
        <Download className="size-3.5 shrink-0 text-champagne" aria-hidden="true" />
        {!compact && <span>Instalar app</span>}
      </button>

      {showIosHint && (
        <div
          role="dialog"
          aria-label="Instalar en iPhone o iPad"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-3 right-3 z-50 mx-auto max-w-sm rounded-xl border border-border bg-card p-3.5 text-xs text-foreground shadow-xl md:bottom-5 md:left-auto md:right-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <p className="font-display font-semibold text-foreground">
                Instalar 5150 Tracker en iOS
              </p>
              <p className="text-muted-foreground leading-relaxed">
                Toca el botón{" "}
                <Share className="inline size-3.5 text-champagne align-text-bottom" />{" "}
                <strong>Compartir</strong> en Safari y luego elige{" "}
                <strong>“Agregar a inicio”</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowIosHint(false)}
              aria-label="Cerrar ayuda de instalación"
              className="rounded-md p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
