import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react/ssr";
import { cn } from "cn";

export function SectionTitle({
  className,
  ...props
}: React.ComponentProps<"h2">) {
  return (
    <h2
      className={cn(
        "text-[clamp(21px,2vw,28px)] leading-[1.16] font-[555] tracking-[-0.052em]",
        className,
      )}
      {...props}
    />
  );
}

export function SectionHeader({
  title,
  viewAllHref,
  viewAllLabel = "View all",
  className,
}: {
  title: string;
  viewAllHref?: string;
  viewAllLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <SectionTitle>{title}</SectionTitle>
      {viewAllHref && (
        <Link
          prefetch={false}
          href={viewAllHref}
          className="group flex items-center gap-1 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
        >
          {viewAllLabel}
          <ArrowRightIcon
            size={14}
            className="transition-transform group-hover:translate-x-0.5"
          />
        </Link>
      )}
    </div>
  );
}
