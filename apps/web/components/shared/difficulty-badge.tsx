import { cn } from "cn";

type DifficultyBadgeProps = {
  difficulty: string;
  className?: string;
};

export function DifficultyBadge({
  difficulty,
  className,
}: DifficultyBadgeProps) {
  const level = difficulty === "EASY" ? 1 : difficulty === "MEDIUM" ? 2 : 3;
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-1.5 text-[13px] font-medium capitalize",
        level === 1
          ? "text-success"
          : level === 2
            ? "text-warning"
            : "text-destructive",
        className,
      )}
    >
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="currentColor"
      >
        {[1, 2, 3].map((bar) => (
          <rect
            key={bar}
            x={bar * 5 - 4}
            y={14 - bar * 4}
            width="3.6"
            height={bar * 4}
            rx="1"
            opacity={bar <= level ? 1 : 0.22}
          />
        ))}
      </svg>
      {difficulty.toLowerCase()}
    </span>
  );
}
