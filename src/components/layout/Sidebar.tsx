"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flag } from "lucide-react";
import {
  NAV_ITEMS,
  SECONDARY_NAV_ITEMS,
} from "@/components/layout/nav-items";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { PwaInstallButton } from "@/components/pwa/PwaInstallButton";
import { cn } from "@/lib/utils";

export interface SidebarProps {
  athleteName?: string;
  athleteSubtitle?: string;
  raceBadge?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Sidebar({
  athleteName = "Brayan Sandoval",
  athleteSubtitle = "Categoría 5150 · Amateur Elite",
  raceBadge = "CARTAGENA 5150 · T-314D",
}: SidebarProps) {
  const pathname = usePathname();
  const initials = getInitials(athleteName);

  const renderLink = (item: (typeof NAV_ITEMS)[number]) => {
    const isHashLink = item.href.includes("#");
    const isActive = isHashLink
      ? false
      : item.href === "/"
        ? pathname === "/"
        : pathname.startsWith(item.href);
    const Icon = item.icon;

    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isActive
            ? "bg-muted text-foreground ring-1 ring-inset ring-border"
            : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
        )}
      >
        <Icon
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 transition-colors",
            isActive
              ? "text-champagne"
              : "text-muted-foreground group-hover:text-champagne"
          )}
        />
        <span className="truncate">{item.title}</span>
      </Link>
    );
  };

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-border bg-background z-30">
      {/* Header / Brand */}
      <div className="px-5 pt-6 pb-4 space-y-3 border-b border-border">
        <Link
          href="/"
          className="flex items-center gap-2.5 group rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="size-2 rounded-full bg-champagne" aria-hidden="true" />
          <span className="font-display text-sm font-semibold tracking-[0.14em] uppercase text-foreground group-hover:text-champagne transition-colors">
            5150 TRACKER
          </span>
        </Link>

        <div className="inline-flex w-full items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-[11px] font-mono font-medium uppercase tracking-[0.14em] text-muted-foreground">
          <Flag className="size-3 shrink-0 text-champagne" />
          <span className="truncate">{raceBadge}</span>
        </div>
      </div>

      {/* Navegación Principal */}
      <nav
        className="flex-1 space-y-1 px-3 py-4 overflow-y-auto"
        aria-label="Navegación principal"
      >
        <div className="space-y-1">{NAV_ITEMS.map(renderLink)}</div>

        <div className="px-3 pb-1.5 pt-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Sistema & Atleta
        </div>
        <div className="space-y-1">{SECONDARY_NAV_ITEMS.map(renderLink)}</div>
      </nav>

      {/* Footer: Ficha de atleta + acciones */}
      <div className="border-t border-border p-3 space-y-2 bg-background">
        <Link
          href="/zones"
          className="flex items-center gap-3 rounded-xl border border-border bg-card p-2.5 transition-colors hover:border-champagne/30"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground font-display text-xs font-bold tracking-tight">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-foreground">
              {athleteName}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {athleteSubtitle}
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-1.5">
          <ThemeToggle
            showLabel
            className="flex-1 justify-start gap-2.5 px-2.5 h-9 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/70"
          />
          <PwaInstallButton compact />
        </div>
      </div>
    </aside>
  );
}
