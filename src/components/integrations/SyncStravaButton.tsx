"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { syncStravaActivities } from "@/app/(app)/integrations/actions";
import { cn } from "@/lib/utils";

interface SyncStravaButtonProps {
  configured: boolean;
  connected: boolean;
  className?: string;
}

export function SyncStravaButton({
  configured,
  connected,
  className,
}: SyncStravaButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [message, setMessage] = React.useState<
    { kind: "ok" | "error"; text: string } | null
  >(null);

  if (!configured || !connected) {
    return (
      <Link
        href="/integrations"
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          className
        )}
      >
        <RefreshCw className="size-4" />
        <span>{configured ? "Conectar Strava" : "Strava: configurar"}</span>
      </Link>
    );
  }

  const handleSync = () => {
    setMessage(null);
    startTransition(async () => {
      const res = await syncStravaActivities();
      if (!res.ok) {
        setMessage({ kind: "error", text: res.error });
        return;
      }
      const { inserted, duplicates, ignored } = res.data;
      setMessage({
        kind: "ok",
        text: `${inserted} nuevas · ${duplicates} ya existentes · ${ignored} omitidas (otro deporte)`,
      });
      router.refresh();
    });
  };

  return (
    <div className={cn("flex flex-col items-start gap-1.5", className)}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleSync}
        disabled={pending}
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <RefreshCw className="size-4" />
        )}
        <span>Sincronizar Strava</span>
      </Button>
      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={cn(
            "text-xs tabular-nums",
            message.kind === "error" ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
