"use client";

import React, { useEffect, useState } from "react";
import { Download, RefreshCw, WifiOff, X } from "lucide-react";
import { Button } from "@/components/ui/primitives";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Registers the cache-safe Service Worker, displays offline state,
 * shows controlled update refresh prompt, and offers non-intrusive
 * Android/Desktop + iOS install instructions (BRD Section 17).
 */
export function PwaManager() {
  const [isOffline, setIsOffline] = useState(false);
  const [updateWaiting, setUpdateWaiting] = useState<ServiceWorker | null>(null);
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissedInstall, setDismissedInstall] = useState(true);

  useEffect(() => {
    setIsOffline(!navigator.onLine);
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    // Check if user dismissed install prompt recently
    const dismissed = localStorage.getItem("likewise_install_dismissed");
    if (!dismissed) setDismissedInstall(false);

    // Detect iOS Safari not yet installed
    const ua = navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua);
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator &&
        (navigator as unknown as { standalone?: boolean }).standalone === true);
    if (isIos && !isStandalone && !dismissed) {
      setShowIosGuide(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    // Register Service Worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          if (reg.waiting) setUpdateWaiting(reg.waiting);
          reg.addEventListener("updatefound", () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener("statechange", () => {
              if (
                newWorker.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                setUpdateWaiting(newWorker);
              }
            });
          });
        })
        .catch(() => {
          // Graceful fallback if SW is unsupported in environment
        });
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  const handleInstall = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
    localStorage.setItem("likewise_install_dismissed", "1");
    setDismissedInstall(true);
  };

  const handleDismiss = () => {
    localStorage.setItem("likewise_install_dismissed", "1");
    setDismissedInstall(true);
    setShowIosGuide(false);
    setInstallEvent(null);
  };

  const applyUpdate = () => {
    if (!updateWaiting) return;
    updateWaiting.postMessage({ type: "SKIP_WAITING" });
    window.location.reload();
  };

  return (
    <>
      {isOffline && (
        <div
          role="status"
          className="fixed top-0 inset-x-0 z-50 bg-forest-800 text-cream px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 shadow-soft"
        >
          <WifiOff className="h-3.5 w-3.5 text-festive-gold" />
          <span>
            You are offline. Private assignments and messages require a connection.
          </span>
        </div>
      )}

      {updateWaiting && (
        <div className="fixed bottom-24 sm:bottom-6 right-4 z-50 max-w-xs rounded-2xl bg-forest-700 text-white p-4 shadow-elevated flex items-center gap-3">
          <RefreshCw className="h-5 w-5 text-festive-gold shrink-0" />
          <div className="text-xs flex-1">
            <p className="font-semibold">New version ready</p>
            <p className="text-white/80">Refresh to load the latest Likewise update.</p>
          </div>
          <Button size="sm" variant="gold" onClick={applyUpdate}>
            Update
          </Button>
        </div>
      )}

      {!dismissedInstall && (installEvent || showIosGuide) && (
        <div className="fixed bottom-24 sm:bottom-6 left-4 z-40 max-w-sm rounded-3xl surface-card p-4 shadow-elevated border border-festive-gold/40">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-2xl bg-forest-700 text-festive-gold flex items-center justify-center shrink-0">
              <Download className="h-5 w-5" />
            </div>
            <div className="flex-1 text-xs space-y-1">
              <p className="font-semibold text-sm text-ink">Install Tolaram Secret Santa</p>
              {installEvent ? (
                <>
                  <p className="text-ink-muted">
                    Add Tolaram Secret Santa to your home screen for instant access to secret messages & reveals.
                  </p>
                  <div className="pt-2 flex gap-2">
                    <Button size="sm" onClick={handleInstall}>
                      Install App
                    </Button>
                    <Button size="sm" variant="ghost" onClick={handleDismiss}>
                      Not now
                    </Button>
                  </div>
                </>
              ) : (
                <p className="text-ink-muted">
                  On iPhone/iPad: tap the <strong>Share</strong> icon in Safari, then choose{" "}
                  <strong>Add to Home Screen</strong>.
                </p>
              )}
            </div>
            <button
              onClick={handleDismiss}
              aria-label="Dismiss install prompt"
              className="text-ink-muted hover:text-ink p-1"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

