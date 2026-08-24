import type { ElementType } from "react";
import { cn } from "cn";

type StatCardProps = {
  label: string;
  value: string | number;
  icon?: ElementType;
  className?: string;
};

export function StatCard({
  label,
  value,
  icon: Icon,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "my-3 pr-0 pl-2.5 odd:pl-0 even:border-l sm:my-5 sm:border-l sm:px-7 sm:first:border-0 sm:first:pl-0",
        className,
      )}
    >
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:gap-2 sm:text-sm">
        {Icon && <Icon size={19} className="shrink-0 text-primary" />}
        {label}
      </div>
      <p className="mt-2 text-3xl leading-[1.1] font-[555] tracking-[-0.048em] tabular-nums sm:text-4xl">
        {value}
      </p>
    </div>
  );
}
