"use client";

import { useEffect, useState } from "react";

/**
 * Returns a ticking Date initialized from a server-captured ISO string so the
 * initial client render matches SSR markup without hydration warnings.
 */
export function useNow(
  enabled = true,
  initialNow?: string,
  intervalMs = 1000,
): Date {
  const [now, setNow] = useState(() =>
    initialNow ? new Date(initialNow) : new Date(),
  );

  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs]);

  return now;
}
