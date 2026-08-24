import { brandName } from "@/lib/brand";
import { cn } from "cn";

export function BrandMark({
  size = 20,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={cn("shrink-0", className)}
      fill="currentColor"
    >
      <path
        fillRule="evenodd"
        d="M4 4h16v16h32v8h8v24h-8v8H4zm16 30v12h24V34z"
      />
      <path d="M28 4h10v10H28z" />
    </svg>
  );
}

export function Brand({
  size = "md",
  className,
}: {
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span className={cn("flex items-center gap-2 text-primary", className)}>
      <BrandMark size={size === "sm" ? 25 : 30} />
      <span
        className={cn(
          "font-[635] tracking-[-0.06em] text-foreground",
          size === "sm" ? "text-xl" : "text-[21px] sm:text-2xl",
        )}
      >
        {brandName}
      </span>
    </span>
  );
}
