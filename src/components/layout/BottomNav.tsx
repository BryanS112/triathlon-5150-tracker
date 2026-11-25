"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación inferior móvil"
      className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-background/75 backdrop-blur-xl supports-[backdrop-filter]:bg-background/65 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid grid-cols-5 h-16 px-1">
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
                "flex flex-col items-center justify-center gap-1 rounded-lg py-1 text-[10px] font-medium transition-colors",
                isActive
                  ? "text-primary font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <div
                className={cn(
                  "flex items-center justify-center rounded-full px-2.5 py-1 transition-colors",
                  isActive ? "bg-primary/12 text-primary ring-1 ring-inset ring-primary/20" : ""
                )}
              >
                <Icon className="size-4 shrink-0" />
              </div>
              <span className="truncate max-w-full px-0.5 leading-none">
                {item.shortTitle}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
