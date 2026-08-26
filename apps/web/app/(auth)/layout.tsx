import Link from "next/link";
import { ArrowUpRightIcon } from "@phosphor-icons/react/ssr";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Brand, BrandMark } from "@/components/shared/brand";
import { Button } from "@/components/ui/button";

function PixelPoster() {
  return (
    <svg viewBox="0 0 480 510" fill="none">
      <g transform="translate(110 31) skewY(13)">
        {Array.from({ length: 13 }, (_, i) => (
          <g
            key={i}
            transform={`translate(${-i * 7} ${i * 8})`}
            className="stroke-primary"
            strokeWidth="0.38"
          >
            <BrandMark size={340} />
          </g>
        ))}
      </g>
    </svg>
  );
}

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="app-width flex h-18 items-center gap-3 md:h-21.5 md:gap-5">
        <Link href="/" prefetch={false} className="mr-auto">
          <Brand />
        </Link>
        <ThemeToggle />
        <Button
          variant="ghost"
          nativeButton={false}
          render={<Link href="/problems" />}
        >
          Browse problems
          <ArrowUpRightIcon weight="bold" data-icon="inline-end" />
        </Button>
      </header>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-5 pt-2 pb-10 lg:grid lg:max-w-[1680px] lg:grid-cols-[48%_52%] lg:items-center lg:gap-0 lg:p-0">
        <div
          aria-hidden="true"
          className="grid h-30 place-items-center self-stretch overflow-hidden rounded-xl bg-primary text-primary-foreground sm:h-36 lg:mb-5 lg:ml-5 lg:h-auto lg:rounded-2xl [&>svg]:size-full lg:[&>svg]:h-auto lg:[&>svg]:max-h-[68svh] lg:[&>svg]:w-4/5"
        >
          <PixelPoster />
        </div>
        <main className="flex w-full justify-center lg:px-10 lg:pt-11 lg:pb-20">
          <div className="w-full max-w-sm">{children}</div>
        </main>
      </div>
    </div>
  );
}
