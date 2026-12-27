"use client";

import { useEffect, useRef, useState } from "react";

// Audit decision #2: every failed optimistic flow shows a bottom-left toast
// instead of console-only errors. Call notifyUpdateFailed() from any failure
// path; <UpdateFailedToast /> (mounted once in the root layout) renders the
// message. Repeated failures just reset the timer.
const DEFAULT_MESSAGE = "Update failed, reverted change.";
const TOAST_DURATION_MS = 4000;

type Listener = (message: string) => void;
const listeners = new Set<Listener>();

export function notifyUpdateFailed(message: string = DEFAULT_MESSAGE) {
  for (const listener of listeners) {
    listener(message);
  }
}

export function UpdateFailedToast() {
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const show = (msg: string) => {
      setMessage(msg);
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
      {message}
    </div>
  );
}