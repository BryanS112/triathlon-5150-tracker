"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { syncWeekToNotion } from "@/app/(app)/integrations/actions";

interface SendWeekToNotionButtonProps {
  weekStartISO: string;
}

export function SendWeekToNotionButton({
  weekStartISO,
}: SendWeekToNotionButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [message, setMessage] = React.useState<
    { kind: "ok" | "error"; text: string } | null
  >(null);

  const handleClick = () => {
    setMessage(null);
    startTransition(async () => {
      const res = await syncWeekToNotion(weekStartISO);
      if (!res.ok) {
        setMessage({ kind: "error", text: res.error });
        return;
      }
      setMessage({
        kind: "ok",
        text: `Notion: ${res.data.created} creadas · ${res.data.updated} actualizadas`,
      });
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={handleClick}
        disabled={pending}
        className="text-muted-foreground"
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Send className="size-4" />
        )}
        <span>Enviar semana a Notion</span>
      </Button>
      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={
            message.kind === "error"
              ? "text-xs text-destructive"
              : "text-xs text-muted-foreground tabular-nums"
          }
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
