import { cn } from "cn";

export function ContestDate({
  date,
  className,
}: {
  date: Date;
  className?: string;
}) {
  return (
    <time
      dateTime={date.toISOString()}
      className={cn(
        "grid overflow-hidden rounded-lg border bg-card text-center text-xs font-[550]",
        className,
      )}
    >
      <span className="bg-primary px-2 py-0.5 text-primary-foreground">
        {date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}
      </span>
      <strong className="py-0.75 text-xl font-[555] tracking-[-0.04em] sm:text-[23px]">
        {date.getUTCDate()}
      </strong>
    </time>
  );
}
