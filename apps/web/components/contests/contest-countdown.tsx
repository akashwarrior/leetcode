"use client";

import { useMemo } from "react";
import { useNow } from "@/hooks/use-now";
import { cn } from "cn";

function getCountdownParts(target: Date, now: Date) {
  const diff = Math.max(0, target.getTime() - now.getTime());
  return {
    diff,
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff % 86_400_000) / 3_600_000),
    minutes: Math.floor((diff % 3_600_000) / 60_000),
    seconds: Math.floor((diff % 60_000) / 1000),
  };
}

export function ContestCountdown({
  target,
  now,
  className,
  expiredLabel = "Started",
  compact = false,
}: {
  target: Date | string;
  now: Date;
  className?: string;
  expiredLabel?: string;
  compact?: boolean;
}) {
  const parsedTarget = useMemo(
    () => (target instanceof Date ? target : new Date(target)),
    [target],
  );
  const { diff, days, hours, minutes, seconds } = getCountdownParts(
    parsedTarget,
    now,
  );

  if (diff === 0) {
    return (
      <span
        className={cn(
          "font-mono text-xs tracking-wider text-success",
          className,
        )}
      >
        {expiredLabel}
      </span>
    );
  }

  return (
    <span className={cn("font-mono tabular-nums text-foreground", className)}>
      {days > 0 ? `${days}d ` : null}
      {compact
        ? `${hours}h ${String(minutes).padStart(2, "0")}m`
        : `${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`}
    </span>
  );
}

/**
 * Self-contained ticking countdown initialized with a server-captured timestamp.
 */
export function LiveContestCountdown({
  target,
  initialNow,
  className,
}: {
  target: Date | string;
  initialNow: string;
  className?: string;
}) {
  const now = useNow(true, initialNow);
  return (
    <ContestCountdown
      target={target}
      now={now}
      compact
      expiredLabel="Live now"
      className={className}
    />
  );
}
