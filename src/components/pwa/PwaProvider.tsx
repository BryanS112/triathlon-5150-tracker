"use client";

import * as React from "react";
import { WifiOff } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaContextValue {
  canInstall: boolean;
  isIosInstallable: boolean;
  isInstalled: boolean;
  isOnline: boolean;
  promptInstall: () => Promise<void>;
}

const PwaContext = React.createContext<PwaContextValue>({
  canInstall: false,
  isIosInstallable: false,
  isInstalled: false,
  isOnline: true,
  promptInstall: async () => {},
});

export function usePwa() {
  return React.useContext(PwaContext);
}

const LOCAL_CACHE_KEY = "triathlon_5150_backup_cache_v1";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

function getOnlineSnapshot() {
  return navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

function subscribeStandalone(cb: () => void) {
  const mql = window.matchMedia?.("(display-mode: standalone)");
  mql?.addEventListener?.("change", cb);
  window.addEventListener("appinstalled", cb);
  return () => {
    mql?.removeEventListener?.("change", cb);
    window.removeEventListener("appinstalled", cb);
  };
}

function getStandaloneSnapshot() {
  return Boolean(
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true
  );
}

function getServerFalse() {
  return false;
}

function subscribeNoop() {
  return () => {};
}

function getIosInstallableSnapshot() {
  const standalone = getStandaloneSnapshot();
  const ua = window.navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/.test(ua) &&
    !(window as Window & { MSStream?: unknown }).MSStream;
  return isIos && !standalone;
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [acceptedInstall, setAcceptedInstall] = React.useState(false);

  const isOnline = React.useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );
  const isStandalone = React.useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    getServerFalse
  );
  const isIosInstallable = React.useSyncExternalStore(
    subscribeNoop,
    getIosInstallableSnapshot,
    getServerFalse
  );

  const isInstalled = isStandalone || acceptedInstall;

  React.useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => {});
    }

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setAcceptedInstall(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  // Sincronizar copia de respaldo local en segundo plano cuando hay conexión
  React.useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;

    const refreshLocalCache = async () => {
      try {
        const res = await fetch("/api/backup", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const json = await res.json();
        if (!cancelled && json && typeof json === "object") {
          window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(json));
        }
      } catch {
        // Silencioso si está sin conexión o aún compilando
      }
    };

    const timer = window.setTimeout(refreshLocalCache, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOnline]);

  const promptInstall = React.useCallback(async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
      setAcceptedInstall(true);
    }
  }, [deferredPrompt]);

  const value = React.useMemo(
    () => ({
      canInstall: Boolean(deferredPrompt) && !isInstalled,
      isIosInstallable: isIosInstallable && !isInstalled,
      isInstalled,
      isOnline,
      promptInstall,
    }),
    [deferredPrompt, isInstalled, isIosInstallable, isOnline, promptInstall]
  );

  return (
    <PwaContext.Provider value={value}>
      {children}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-3 right-3 z-40 mx-auto flex max-w-sm items-center justify-center gap-2 rounded-full border border-umber/40 bg-card/95 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-lg backdrop-blur-md md:bottom-4 md:left-auto md:right-4"
        >
          <WifiOff className="size-3.5 shrink-0 text-umber" aria-hidden="true" />
          <span>Modo sin conexión · Usando caché local</span>
        </div>
      )}
    </PwaContext.Provider>
  );
}
