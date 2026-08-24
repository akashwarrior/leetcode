import type { ComponentProps } from "react";
import { cn } from "cn";

export function PageTitle({ className, ...props }: ComponentProps<"h1">) {
  return (
    <h1
      className={cn(
        "text-[clamp(36px,3.8vw,54px)] leading-[1.09] font-[555] tracking-[-0.065em] wrap-anywhere after:text-primary after:content-['.']",
        className,
      )}
      {...props}
    />
  );
}

export function PageSummary({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "mt-3 text-base leading-[1.55] text-pretty text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
