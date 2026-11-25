import * as React from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { BottomNav } from "@/components/layout/BottomNav";

export default function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Sidebar fija en escritorio (md:) */}
      <Sidebar />

      {/* Header compacto superior en móvil */}
      <Header />

      {/* Contenedor principal con margen lateral en escritorio y espacio inferior en móvil */}
      <main className="flex-1 md:pl-64 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-10">
        <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          {children}
        </div>
      </main>

      {/* Barra de navegación inferior fija en móvil */}
      <BottomNav />
    </div>
  );
}
