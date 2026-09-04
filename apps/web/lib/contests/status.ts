export type ContestStatus = "UPCOMING" | "LIVE" | "COMPLETED";

export function getContestStatus(
  startTime: Date | string,
  endTime: Date | string,
  now: Date | number = Date.now(),
): ContestStatus {
  const nowMs = typeof now === "number" ? now : now.getTime();
  const startMs = new Date(startTime).getTime();
  const endMs = new Date(endTime).getTime();

  if (nowMs < startMs) return "UPCOMING";
  if (nowMs < endMs) return "LIVE";
  return "COMPLETED";
}

export function getContestDurationMinutes(
  startTime: Date | string,
  endTime: Date | string,
): number {
  const diffMs = new Date(endTime).getTime() - new Date(startTime).getTime();
  return Math.max(0, Math.round(diffMs / 60_000));
}

const contestDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

export function formatContestDateTime(value: Date | string): string {
  return `${contestDateFormatter.format(new Date(value))} UTC`;
}
