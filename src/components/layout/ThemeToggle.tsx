"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

interface ThemeToggleProps {
  showLabel?: boolean;
  className?: string;
}

const emptySubscribe = () => () => {};

export function ThemeToggle({ showLabel = false, className }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const isDark = mounted && resolvedTheme === "dark";

  const toggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size={showLabel ? "default" : "icon"}
      onClick={toggleTheme}
      aria-label={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      title={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      className={className}
    >
      {mounted ? (
        isDark ? (
          <Sun className="size-4 text-primary" />
        ) : (
          <Moon className="size-4 text-muted-foreground" />
        )
      ) : (
        <span className="size-4" />
      )}
      {showLabel && (
        <span className="text-sm font-medium">
          {mounted ? (isDark ? "Modo Claro" : "Modo Oscuro") : "Tema"}
        </span>
      )}
    </Button>
  );
}
