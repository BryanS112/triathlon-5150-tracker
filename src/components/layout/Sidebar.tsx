"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, Gauge, LogOut, Plug } from "lucide-react";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Button } from "@/components/ui/button";
import { signOut } from "@/app/auth/actions";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-border bg-card/60 backdrop-blur-xl z-30">
      {/* Header / Brand */}
      <div className="flex h-16 items-center gap-3 px-6 border-b border-border">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Flame className="size-5" />
        </div>
        <div className="flex flex-col">
          <span className="font-display text-base font-semibold tracking-tight text-foreground leading-none">
            5150 Tracker
          </span>
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground mt-1">
            Rumbo a Cartagena
          </span>
        </div>
      </div>

      {/* Navegación Principal */}
      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto" aria-label="Navegación principal">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/80">
          Módulos de Entrenamiento
        </div>
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-primary/12 text-primary ring-1 ring-inset ring-primary/20"
                  : "text-muted-foreground hover:bg-primary/8 hover:text-foreground"
              )}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0 transition-colors",
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground group-hover:text-foreground"
                )}
              />
              <span>{item.title}</span>
            </Link>
          );
        })}
        <div className="px-3 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/80">
          Atleta y conexiones
        </div>
        <Link
          href="/integrations"
          className={cn(
            "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
            pathname.startsWith("/integrations")
              ? "bg-primary/12 text-primary ring-1 ring-inset ring-primary/20"
              : "text-muted-foreground hover:bg-primary/8 hover:text-foreground"
          )}
        >
          <Plug className="size-4 shrink-0" />
          <span>Integraciones</span>
        </Link>
        <Link
          href="/zones"
          className={cn(
            "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
            pathname.startsWith("/zones")
              ? "bg-primary/12 text-primary ring-1 ring-inset ring-primary/20"
              : "text-muted-foreground hover:bg-primary/8 hover:text-foreground"
          )}
        >
          <Gauge className="size-4 shrink-0" />
          <span>Perfil y Zonas</span>
        </Link>
      </nav>

      {/* Footer: Tema y Cerrar Sesión */}
      <div className="border-t border-border p-3 space-y-1.5">
        <ThemeToggle
          showLabel
          className="w-full justify-start gap-3 px-3 text-muted-foreground hover:text-foreground"
        />
        <form action={signOut}>
          <Button
            type="submit"
            variant="ghost"
            className="w-full justify-start gap-3 px-3 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          >
            <LogOut className="size-4" />
            <span>Cerrar sesión</span>
          </Button>
        </form>
      </div>
    </aside>
  );
}
