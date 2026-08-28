export function formatMemory(kb?: number | null): string {
  if (kb === undefined || kb === null) return "N/A";
  if (kb < 1024) return `${kb} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function timeAgo(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function acceptanceRate(accepted: number, submissions: number): number {
  if (submissions <= 0) return 0;
  return (accepted / submissions) * 100;
}

export function progressPercent(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, (count / total) * 100);
}
