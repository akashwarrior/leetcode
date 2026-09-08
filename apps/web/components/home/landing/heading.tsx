import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRightIcon } from "@phosphor-icons/react/ssr";
import { cn } from "cn";

export function LandingHeading({ className, ...props }: ComponentProps<"h2">) {
  return (
    <h2
      className={cn(
        "text-[clamp(30px,8vw,36px)] leading-[1.1] font-[540] tracking-[-0.064em] text-balance after:text-primary after:content-['.'] sm:text-[clamp(34px,3.85vw,53px)]",
        className,
      )}
      {...props}
    />
  );
}

export function LandingText({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "text-base leading-[1.55] text-pretty text-muted-foreground sm:text-[clamp(16px,1.32vw,20px)]",
        className,
      )}
      {...props}
    />
  );
}

export function ArrowLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex w-fit items-center gap-2.25 font-[540]",
        className,
      )}
    >
      {children}
      <ArrowUpRightIcon className="size-5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
    </Link>
  );
}
