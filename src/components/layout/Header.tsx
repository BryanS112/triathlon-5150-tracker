import Link from "next/link";
import { Flame, Gauge, LogOut, Plug } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { signOut } from "@/app/auth/actions";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/75 backdrop-blur-xl supports-[backdrop-filter]:bg-background/65 pt-[env(safe-area-inset-top)] md:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Flame className="size-4" />
          </div>
          <div className="flex flex-col">
            <span className="font-display text-sm font-semibold tracking-tight text-foreground leading-none">
              5150 Tracker
            </span>
            <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground mt-0.5">
              Cartagena
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Link
            href="/zones"
            aria-label="Perfil y Zonas"
            title="Perfil y Zonas"
            className={buttonVariants({
              variant: "ghost",
              size: "icon",
              className: "text-muted-foreground",
            })}
          >
            <Gauge className="size-4" />
          </Link>
          <Link
            href="/integrations"
            aria-label="Integraciones"
            title="Integraciones"
            className={buttonVariants({
              variant: "ghost",
              size: "icon",
              className: "text-muted-foreground",
            })}
          >
            <Plug className="size-4" />
          </Link>
          <ThemeToggle />
          <form action={signOut}>
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            >
              <LogOut className="size-4" />
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
