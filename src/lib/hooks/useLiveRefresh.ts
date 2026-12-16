import { useEffect, useRef } from "react";

/**
 * Keeps participant screens in sync in real time whenever the Admin updates
 * event details (budget, currency, dates, draw, or reveal status).
 */
export function useLiveRefresh(
  onRefresh: () => void | Promise<void>,
  intervalMs = 10_000
) {
  const callbackRef = useRef(onRefresh);
  callbackRef.current = onRefresh;

  useEffect(() => {
    const trigger = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        void callbackRef.current();
      }
    };

    const timer = window.setInterval(trigger, intervalMs);
    window.addEventListener("focus", trigger);
    document.addEventListener("visibilitychange", trigger);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", trigger);
      document.removeEventListener("visibilitychange", trigger);
    };
  }, [intervalMs]);
}
