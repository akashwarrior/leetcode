import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Brand } from "./brand";
import { PageSummary, PageTitle } from "./page-heading";
import { PixelPrint } from "./pixel-print";

export function StatusPage({
  problem = false,
  retry,
}: {
  problem?: boolean;
  retry?: () => void;
}) {
  return (
    <main className="app-width flex min-h-svh flex-col py-6.5">
      <Link href="/" className="self-start">
        <Brand />
      </Link>
      <section className="grid flex-1 content-center items-center gap-7.5 pt-10 pb-[12svh] md:grid-cols-[40%_auto] md:gap-[8%]">
        <div className="grid aspect-2 place-items-center rounded-2xl bg-primary text-primary-foreground md:aspect-[1.12] [&_svg]:w-[53%] md:[&_svg]:w-[78%]">
          <PixelPrint motif={retry ? "bolt" : "lost"} />
        </div>
        <div>
          <p className="mb-4.5 font-mono text-sm text-muted-foreground">
            {retry ? "Unexpected error" : "Error 404"}
          </p>
          <PageTitle>
            {retry
              ? "Something went wrong"
              : problem
                ? "Problem not found"
                : "Page not found"}
          </PageTitle>
          <PageSummary>
            {retry
              ? "We couldn’t load this page. Try again in a moment."
              : problem
                ? "This problem may have moved or require contest access."
                : "We couldn’t find the page you requested."}
          </PageSummary>
          <div className="mt-7 flex flex-wrap items-center gap-2">
            {retry ? (
              <Button size="lg" onClick={retry}>
                Try again
              </Button>
            ) : (
              <Button
                size="lg"
                nativeButton={false}
                render={<Link href="/problems" />}
              >
                Browse problems
              </Button>
            )}
            <Button
              size="lg"
              variant="ghost"
              nativeButton={false}
              render={<Link href="/" />}
            >
              Go home
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
