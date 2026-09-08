import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  ArrowUpIcon,
  ArrowUpRightIcon,
} from "@phosphor-icons/react/ssr";
import { prisma } from "@/lib/db";
import {
  getContestDurationMinutes,
  getContestStatus,
} from "@/lib/contests/status";
import { cn } from "cn";
import { ContestDate } from "@/components/contests/contest-date";
import { SiteHeader } from "@/components/layout/header";
import { Brand } from "@/components/shared/brand";
import { topics } from "@/components/shared/topics";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SortDemo, TwoSumWarmup } from "./demos";
import { ArrowLink, LandingHeading, LandingText } from "./heading";

/** Stacked prints use the same skew as the Pixel mark on auth. */
function CodePoster({ className }: { className?: string }) {
  const bracket =
    "M0 104h36V68h36V32h76v66h-36v36H76v36h36v36h36v66H72v-36H36v-36H0Z";
  return (
    <svg className={className} viewBox="0 0 640 446" aria-hidden="true">
      <defs>
        <g id="code-print">
          <path d={bracket} />
          <path d="M198 308l92-308h76l-92 308z" />
          <path d={bracket} transform="translate(564 0) scale(-1 1)" />
        </g>
      </defs>
      <g
        transform="translate(70 -12) skewY(13)"
        fill="currentColor"
        stroke="var(--primary)"
        strokeWidth="2.3"
      >
        {Array.from({ length: 9 }, (_, i) => (
          <use key={i} href="#code-print" x={-8 * i} y={9 * i} />
        ))}
      </g>
    </svg>
  );
}

function ProgressPoster({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 522 294" aria-hidden="true">
      <defs>
        <g id="progress-print" transform="skewY(13)">
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x={35 - 5 * i} y={7 * i} width="62" height="295" />
          ))}
        </g>
      </defs>
      <g
        fill="var(--primary)"
        stroke="var(--primary-foreground)"
        strokeWidth="2"
      >
        {Array.from({ length: 7 }, (_, step) => (
          <use
            key={step}
            href="#progress-print"
            x={70 * step}
            y={218 - step * 34}
          />
        ))}
      </g>
    </svg>
  );
}

type Topic = (typeof topics)[number]["tag"];
const skills: Record<Topic, string> = {
  Array: "Scan a sequence for a pattern.",
  Graph: "Find a path between two nodes.",
  "Binary Search": "Cut the search range in half at each step.",
  Tree: "Explore branches in depth or by level.",
  "Hash Table": "Look up values you’ve already seen.",
  "Two Pointers": "Move two indices to find a pair.",
};

function TopicMark({ tag }: { tag: Topic }) {
  return (
    <svg
      viewBox="0 0 64 40"
      aria-hidden="true"
      fill="currentColor"
      className="w-11 shrink-0 sm:w-16 md:max-lg:w-11"
    >
      {tag === "Graph" || tag === "Tree" ? (
        <>
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            d={
              tag === "Graph"
                ? "M6 21 24 6 52 11 39 34 6 21 52 11 M24 6 39 34"
                : "M6 34 17 20 32 6 47 20 58 34 M17 20 28 34 M47 20 36 34"
            }
          />
          {(tag === "Graph"
            ? [
                [6, 21],
                [24, 6],
                [52, 11],
                [39, 34],
              ]
            : [
                [6, 34],
                [17, 20],
                [32, 6],
                [47, 20],
                [58, 34],
                [28, 34],
                [36, 34],
              ]
          ).map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="4.6"
              fill={i === 1 ? "var(--primary)" : undefined}
            />
          ))}
        </>
      ) : tag === "Hash Table" ? (
        <>
          <path
            d="M10 8 50 20 M10 32 50 8 M10 20 50 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          {[8, 20, 32].map((y, i) => (
            <g key={y}>
              <circle cx="9" cy={y} r="4" />
              <rect
                x="44"
                y={y - 4}
                width="16"
                height="8"
                rx="2"
                fill={i === 1 ? "var(--primary)" : undefined}
              />
            </g>
          ))}
        </>
      ) : (
        (tag === "Array"
          ? [14, 28, 20, 32, 10]
          : tag === "Binary Search"
            ? [10, 16, 22, 28, 34]
            : [22, 22, 22, 22, 22]
        ).map((height, i) => (
          <rect
            key={i}
            x={3 + i * 12}
            y={(tag === "Two Pointers" ? 31 : 36) - height}
            height={height}
            width="9"
            rx="1.5"
            fill={
              (tag === "Two Pointers" ? i === 0 || i === 4 : i === 2)
                ? "var(--primary)"
                : undefined
            }
          />
        ))
      )}
    </svg>
  );
}

function TopicIndex() {
  return (
    <section id="library" className="scroll-mt-6 py-12 sm:py-20 lg:py-28">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3.5 md:mb-9">
        <LandingHeading>Practice by topic</LandingHeading>
        <ArrowLink href="/problems">All problems</ArrowLink>
      </div>
      <div className="grid gap-x-[6%] md:grid-cols-2">
        {topics.map(({ tag, name }) => (
          <Link
            key={tag}
            href={"/problems?" + new URLSearchParams({ tags: tag })}
            className="group flex items-center gap-3 border-t py-4 sm:py-5.25 md:gap-[clamp(16px,2vw,32px)]"
          >
            <TopicMark tag={tag} />
            <div>
              <strong className="text-[19px] font-[550] tracking-[-0.04em] sm:text-[22px]">
                {name}
              </strong>
              <LandingText className="mt-0.5 text-sm sm:text-[15px]">
                {skills[tag]}
              </LandingText>
            </div>
            <ArrowUpRightIcon className="ml-auto size-5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
          </Link>
        ))}
      </div>
    </section>
  );
}

async function readSchedule(now: Date) {
  const select = {
    slug: true,
    title: true,
    startTime: true,
    endTime: true,
    _count: { select: { problems: true } },
  } as const;
  const upcoming = await prisma.contest.findMany({
    where: { isHidden: false, endTime: { gt: now } },
    select,
    orderBy: { startTime: "asc" },
    take: 3,
  });
  const entries = upcoming.length
    ? upcoming
    : await prisma.contest.findMany({
        where: { isHidden: false, endTime: { lte: now } },
        select,
        orderBy: { startTime: "desc" },
        take: 3,
      });
  return { entries, hasUpcoming: upcoming.length > 0 };
}

async function ContestSchedule() {
  const now = new Date();
  const schedule = await readSchedule(now).catch((error) => {
    console.error("Unable to load the landing page contest schedule", error);
    return null;
  });
  if (!schedule)
    return (
      <p className="text-muted-foreground">
        Visit the contests page for dates and standings.
      </p>
    );
  const { entries, hasUpcoming } = schedule;
  if (!entries.length)
    return (
      <p className="text-muted-foreground">
        New contest dates will appear here when the schedule is published.
      </p>
    );
  return (
    <>
      <h3 className="mb-3.5 text-sm font-medium text-muted-foreground sm:text-[15px]">
        {hasUpcoming ? "Contest schedule" : "Past contests"}
      </h3>
      {entries.map((contest) => {
        const status = getContestStatus(
          contest.startTime,
          contest.endTime,
          now,
        );
        return (
          <Link
            href={`/contests/${contest.slug}`}
            key={contest.slug}
            prefetch={false}
            className="group flex w-full items-center gap-3 border-t py-4.5 last:pb-0 sm:gap-5"
          >
            <ContestDate
              date={contest.startTime}
              className="min-w-11.75 sm:min-w-14.5"
            />
            <div>
              <strong className="text-[17px] font-[550] tracking-[-0.035em] sm:text-xl">
                {contest.title}
              </strong>
              <small className="mt-1 block text-xs font-[420] text-muted-foreground sm:text-sm">
                {status === "LIVE"
                  ? "Live"
                  : contest.startTime.toISOString().slice(11, 16) + " UTC"}{" "}
                ·{" "}
                {getContestDurationMinutes(contest.startTime, contest.endTime)}{" "}
                min · {contest._count.problems}{" "}
                {contest._count.problems === 1 ? "problem" : "problems"}
              </small>
            </div>
            <ArrowUpRightIcon className="ml-auto size-5 shrink-0 group-hover:text-primary" />
          </Link>
        );
      })}
    </>
  );
}

const ctaClass = "h-12 gap-3 px-5 text-[15px] font-[575]";

function Sections() {
  return (
    <div>
      <section className="mx-3 rounded-2xl bg-primary text-primary-foreground lg:mx-auto lg:w-[min(1640px,100%-40px)]">
        <div className="app-width grid items-center gap-9 px-[4%] pt-11 pb-8 md:grid-cols-[53%_45%] md:justify-between md:gap-0 md:px-0 md:py-[clamp(60px,6.7vw,106px)]">
          <div>
            <h1 className="text-[clamp(34px,10.9vw,68px)] leading-none font-[570] tracking-[-0.07em] text-balance md:text-[clamp(42px,5.8vw,79px)]">
              Practice for your
              <br />
              coding interview.
            </h1>
            <p className="mt-4.75 mb-5.5 max-w-[22em] text-base leading-[1.48] text-balance md:mt-6 md:mb-7.25 md:text-[clamp(16px,1.32vw,19px)]">
              Pick a problem and test your solution in Python, JavaScript, or
              C++.
            </p>
            <Button
              size="lg"
              className={cn(
                ctaClass,
                "bg-foreground text-background hover:bg-foreground/85 dark:bg-background dark:text-foreground",
              )}
              nativeButton={false}
              render={<Link href="/problems" />}
            >
              Start practicing{" "}
              <ArrowRightIcon weight="bold" data-icon="inline-end" />
            </Button>
          </div>
          <CodePoster className="w-[min(86%,340px)] justify-self-center md:w-full" />
        </div>
      </section>
      <div className="app-width">
        <SortDemo />
        <TwoSumWarmup />
        <TopicIndex />
        <section
          id="contests"
          className="grid scroll-mt-6 items-center gap-9 border-t py-12 sm:py-20 md:grid-cols-[40%_minmax(0,1fr)] md:gap-[6%] lg:py-28"
        >
          <div>
            <LandingHeading>Coding contests</LandingHeading>
            <LandingText className="mt-4.5 max-w-[29em] md:max-w-[23em]">
              Join a timed round or work through a past contest at your own
              pace.
            </LandingText>
            <ArrowLink href="/contests" className="mt-5.5">
              Browse contests
            </ArrowLink>
          </div>
          <div>
            <Suspense fallback={<p>Loading contests…</p>}>
              <ContestSchedule />
            </Suspense>
          </div>
        </section>
      </div>
      <section className="mx-3 overflow-hidden rounded-2xl bg-foreground text-background lg:mx-auto lg:w-[min(1640px,100%-40px)] dark:bg-card dark:text-foreground">
        <div className="app-width grid items-center px-[4%] md:grid-cols-[53%_45%] md:justify-between md:px-0">
          <div className="pt-9.5 pb-8 md:py-[clamp(54px,5vw,82px)]">
            <LandingHeading>Track your progress</LandingHeading>
            <LandingText className="mt-4.5 max-w-[29em] text-current opacity-80 md:max-w-[23em]">
              Build a streak, revisit past solutions, and pick up a new problem
              each day.
            </LandingText>
            <Button
              size="lg"
              className={cn(ctaClass, "mt-5.5")}
              nativeButton={false}
              render={<Link href="/sign-up" />}
            >
              Create an account
              <ArrowRightIcon weight="bold" data-icon="inline-end" />
            </Button>
          </div>
          <ProgressPoster className="w-[min(90%,360px)] self-end justify-self-end md:w-full" />
        </div>
      </section>
    </div>
  );
}

const questions = [
  [
    "Can I try a problem without signing in?",
    "Yes. Open a problem and write your solution in the editor. Sign in to submit code and save your progress.",
  ],
  [
    "Which languages can I use?",
    "Use Python, JavaScript, or C++ in the editor. You can switch languages in the problem editor.",
  ],
  [
    "How do I know if my solution works?",
    "Run the examples or try a custom input. When you submit, the judge also checks hidden test cases and reports the result.",
  ],
  [
    "Can I practice after a contest ends?",
    "Yes. Open a past contest to see the problem set and solve it without a timer.",
  ],
];

function Questions() {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="link" className="px-0 text-foreground" />}
      >
        FAQ
      </DialogTrigger>
      <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Common questions</DialogTitle>
        </DialogHeader>
        {questions.map(([q, a]) => (
          <div key={q}>
            <h3 className="mb-1 font-medium">{q}</h3>
            <p className="text-muted-foreground">{a}</p>
          </div>
        ))}
      </DialogContent>
    </Dialog>
  );
}

function Footer() {
  return (
    <footer className="app-width pb-8">
      <div className="relative flex flex-wrap items-center justify-between gap-3 py-7.5 text-[13px] sm:justify-start sm:gap-4 sm:text-sm lg:flex-nowrap lg:gap-6.5">
        <a href="#top" className="max-lg:basis-[85%] lg:mr-auto">
          <Brand />
        </a>
        {[
          ["/problems", "Problems"],
          ["/contests", "Contests"],
        ].map(([href, label]) => (
          <Button
            key={href}
            variant="link"
            className="px-0 text-foreground"
            nativeButton={false}
            render={<Link href={href} />}
          >
            {label}
          </Button>
        ))}
        <Questions />
        <Button
          variant="link"
          className="px-0 text-foreground max-sm:absolute max-sm:top-7 max-sm:right-0"
          nativeButton={false}
          render={<a href="#top" aria-label="Back to top" />}
        >
          <span className="max-sm:hidden">Back to top</span>
          <ArrowUpIcon />
        </Button>
      </div>
    </footer>
  );
}

export function Landing() {
  return (
    <div id="top" className="min-h-svh">
      <SiteHeader initialUser={null} />
      <main className="pt-6 md:pt-8">
        <Sections />
      </main>
      <Footer />
    </div>
  );
}
