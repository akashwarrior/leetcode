import type { Icon } from "@phosphor-icons/react";
import { cn } from "cn";

export function ContestMeta({
  items,
  className,
}: {
  items: [Icon, string][];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground sm:gap-x-4 sm:text-[13px]",
        className,
      )}
    >
      {items.map(([ItemIcon, label]) => (
        <span key={label} className="flex items-center gap-1 sm:gap-1.5">
          <ItemIcon className="size-4" />
          {label}
        </span>
      ))}
    </div>
  );
}
