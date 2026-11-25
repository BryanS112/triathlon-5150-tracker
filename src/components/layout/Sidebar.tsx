"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flag, LogOut } from "lucide-react";
import {
  NAV_ITEMS,
  SECONDARY_NAV_ITEMS,
} from "@/components/layout/nav-items";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Button } from "@/components/ui/button";
import { signOut } from "@/app/auth/actions";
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
        className={cn(
          "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all",
          isActive
            ? "bg-[#181c24] text-[#e6e7ee] ring-1 ring-inset ring-white/10 shadow-sm"
            : "text-[#8f96a3] hover:bg-white/[0.04] hover:text-[#e6e7ee]"
        )}
      >
        <Icon
          className={cn(
            "size-4 shrink-0 transition-colors",
            isActive
              ? "text-[#c7b59d]"
              : "text-[#6f7785] group-hover:text-[#c7b59d]"
          )}
        />
        <span className="truncate">{item.title}</span>
      </Link>
    );
  };

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-white/5 bg-[#090b0f] z-30">
      {/* Header / Brand */}
      <div className="px-5 pt-6 pb-4 space-y-3 border-b border-white/5">
        <Link href="/" className="flex items-center gap-2.5 group">
          <span className="size-2 rounded-full bg-[#c7b59d] shadow-[0_0_8px_rgba(199,181,157,0.65)]" />
          <span className="font-display text-sm font-semibold tracking-[0.14em] uppercase text-[#e6e7ee] group-hover:text-[#c7b59d] transition-colors">
            5150 TRACKER
          </span>
        </Link>

        <div className="inline-flex w-full items-center gap-2 rounded-md border border-white/5 bg-[#13161d] px-2.5 py-1.5 text-[10px] font-mono font-medium uppercase tracking-[0.14em] text-[#8f96a3]">
          <Flag className="size-3 shrink-0 text-[#c7b59d]" />
          <span className="truncate">{raceBadge}</span>
        </div>
      </div>

      {/* Navegación Principal */}
      <nav
        className="flex-1 space-y-1 px-3 py-4 overflow-y-auto"
        aria-label="Navegación principal"
      >
        <div className="space-y-1">{NAV_ITEMS.map(renderLink)}</div>

        <div className="px-3 pb-1.5 pt-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5c6472]">
          Sistema & Atleta
        </div>
        <div className="space-y-1">{SECONDARY_NAV_ITEMS.map(renderLink)}</div>
      </nav>

      {/* Footer: Ficha de atleta + acciones */}
      <div className="border-t border-white/5 p-3 space-y-2 bg-[#090b0f]">
        <Link
          href="/zones"
          className="flex items-center gap-3 rounded-xl border border-white/5 bg-[#13161d] p-2.5 transition-colors hover:border-[#c7b59d]/30"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#c7b59d] text-[#0c0e13] font-display text-xs font-bold tracking-tight">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#e6e7ee]">
              {athleteName}
            </p>
            <p className="truncate text-[10px] text-[#8f96a3]">
              {athleteSubtitle}
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-1">
          <ThemeToggle
            showLabel
            className="flex-1 justify-start gap-2.5 px-2.5 h-8 text-xs text-[#8f96a3] hover:text-[#e6e7ee] hover:bg-white/[0.04]"
          />
          <form action={signOut}>
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="size-8 text-[#8f96a3] hover:text-[#e57373] hover:bg-[#e57373]/10"
            >
              <LogOut className="size-3.5" />
            </Button>
          </form>
        </div>
      </div>
    </aside>
  );
}
