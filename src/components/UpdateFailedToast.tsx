"use client";

import { useEffect, useRef, useState } from "react";

// Audit decision #2: every failed optimistic flow shows a bottom-left toast
// reading "Update failed, reverted change." instead of console-only errors.
// Call notifyUpdateFailed() from any failure path; <UpdateFailedToast /> (mounted
// once in Budget.tsx) renders the message. Repeated failures just reset the timer.
const MESSAGE = "Update failed, reverted change.";
const TOAST_DURATION_MS = 4000;

type Listener = () => void;
const listeners = new Set<Listener>();

export function notifyUpdateFailed() {
  for (const listener of listeners) {
    listener();
  }
}

export function UpdateFailedToast() {
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const show = () => {
      setVisible(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setVisible(false), TOAST_DURATION_MS);
    };
    listeners.add(show);
    return () => {
      listeners.delete(show);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground shadow-lg"
    >
      {MESSAGE}
    </div>
  );
}