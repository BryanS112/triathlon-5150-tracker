"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { cn } from "@/lib/utils";

const MOBILE_ITEMS = NAV_ITEMS.filter((item) => !item.href.includes("#")).slice(
  0,
  5
);

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación inferior móvil"
      className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-background/92 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid grid-cols-5 h-16 px-1">
        {MOBILE_ITEMS.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "text-champagne font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <div
                className={cn(
                  "flex items-center justify-center rounded-full px-2.5 py-1 transition-colors",
                  isActive
                    ? "bg-champagne/15 text-champagne ring-1 ring-inset ring-champagne/25"
                    : ""
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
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
