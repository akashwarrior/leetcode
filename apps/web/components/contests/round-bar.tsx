"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CheckCircleIcon,
  CheckIcon,
  FlagCheckeredIcon,
  TimerIcon,
  TrophyIcon,
} from "@phosphor-icons/react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { BrandMark } from "@/components/shared/brand";
import { PixelPrint } from "@/components/shared/pixel-print";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { cn } from "cn";
import { useNow } from "@/hooks/use-now";
import { Button } from "@/components/ui/button";

type RoundProblem = {
  slug: string;
  title: string;
  order: number;
  points: number;
  solved: boolean;
};

export type RoundInfo = {
  slug: string;
  title: string;
  startTime: string;
  endTime: string;
  initialNow: string;
  live: boolean;
  score?: number;
  rank?: number;
  currentSlug: string;
  problems: RoundProblem[];
  standings: {
    rank: number;
    username: string;
    score: number;
    isYou: boolean;
  }[];
};

function ProblemPicker({ round }: { round: RoundInfo }) {
  const { problems, title } = round;
  const index = problems.findIndex(
    (problem) => problem.slug === round.currentSlug,
  );
  const current = problems[index];
  const href = (problem: RoundProblem) =>
    `/contests/${round.slug}/problems/${problem.slug}`;
  const solved = problems.filter((problem) => problem.solved).length;
  if (!current) return null;
  const step = (
    problem: RoundProblem | undefined,
    label: string,
    Icon: typeof CaretLeftIcon,
  ) => (
    <Button
      variant="ghost"
      size="icon-lg"
      aria-label={label}
      disabled={!problem}
      className="text-muted-foreground max-sm:hidden"
      {...(problem && {
        nativeButton: false,
        render: <Link href={href(problem)} prefetch={false} />,
      })}
    >
      <Icon weight="bold" />
    </Button>
  );
  return (
    <nav
      aria-label="Problem navigation"
      className="col-start-1 row-start-1 flex items-center justify-self-start md:mx-auto md:gap-1 md:justify-self-auto"
    >
      {step(problems[index - 1], "Previous problem", CaretLeftIcon)}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="lg"
              className="text-[15px] font-[550] max-sm:h-6 max-sm:px-0"
            />
          }
          aria-label={`Problem ${index + 1} of ${problems.length}, ${current.title}${current.solved ? ", solved" : ""}. Switch problem`}
        >
          {current.solved && (
            <CheckCircleIcon
              weight="fill"
              aria-hidden
              className="text-success"
            />
          )}
          <span>
            Problem {index + 1}{" "}
            <span className="text-muted-foreground">of {problems.length}</span>
          </span>
          <CaretDownIcon
            weight="bold"
            aria-hidden
            className="text-muted-foreground"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          sideOffset={12}
          align="center"
          aria-label="Contest problems"
          className="w-[min(352px,calc(100vw-24px))]"
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground">{title}</span>
              <span>
                {solved}/{problems.length} solved
              </span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          {problems.map((problem) => (
            <DropdownMenuItem
              key={problem.slug}
              render={<Link href={href(problem)} prefetch={false} />}
              aria-current={problem === current ? "page" : undefined}
              className="gap-3 py-2 aria-[current=page]:bg-accent"
            >
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-md bg-muted font-mono text-[13px] text-muted-foreground",
                  problem.solved && "bg-success/10 text-success",
                  problem === current && "bg-primary text-primary-foreground",
                )}
              >
                {String(problem.order).padStart(2, "0")}
              </span>
              <span className="wrap-anywhere">{problem.title}</span>
              {problem.solved && (
                <CheckIcon
                  weight="bold"
                  aria-label="Solved"
                  className="text-success"
                />
              )}
              <DropdownMenuShortcut className="font-mono tracking-normal">
                {problem.points} pts
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {step(problems[index + 1], "Next problem", CaretRightIcon)}
    </nav>
  );
}

export function RoundBar({
  round,
  children,
}: {
  round: RoundInfo;
  children?: ReactNode;
}) {
  const router = useRouter();
  const now = useNow(round.live, round.initialNow);
  const end = Date.parse(round.endTime);
  const remaining = Math.max(0, end - now.getTime());
  const live = round.live && remaining > 0;
  useEffect(() => {
    if (round.live && !live) router.refresh();
  }, [round.live, live, router]);

  const seconds = Math.ceil(remaining / 1000);
  const time = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  const fraction = Math.min(
    1,
    remaining / Math.max(1, end - Date.parse(round.startTime)),
  );
  const solved = round.problems.filter((problem) => problem.solved);

  return (
    <header
      aria-label="Contest round"
      className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-2 gap-y-1.5 px-3 py-2.5 max-sm:grid-rows-[24px_18px_auto] max-sm:gap-y-0 md:flex md:items-center md:gap-[clamp(10px,1.5vw,24px)] md:p-3 xl:px-5 xl:py-3.75"
    >
      <div className="col-start-1 row-start-2 flex min-w-0 items-center gap-2 lg:gap-3.5">
        <Link
          href="/"
          aria-label="Bitwise home"
          prefetch={false}
          className="shrink-0 text-primary max-sm:hidden"
        >
          <BrandMark size={30} />
        </Link>
        <div className="max-w-67.5 min-w-0">
          <Link
            href={`/contests/${round.slug}`}
            title={round.title}
            prefetch={false}
            className="block truncate text-[15px] font-[595] tracking-[-0.045em] hover:underline hover:underline-offset-3 max-sm:hidden lg:text-lg"
          >
            {round.title}
          </Link>
          {round.score !== undefined && (
            <div
              role="status"
              className="mt-px flex items-center gap-1.25 text-xs font-[470] whitespace-nowrap text-muted-foreground sm:text-[13px]"
            >
              {solved.length > 0 && (
                <CheckCircleIcon
                  weight="fill"
                  aria-hidden
                  className="shrink-0 text-success"
                />
              )}
              <span className="truncate">
                {solved.length === 0
                  ? "None solved"
                  : solved.length === round.problems.length
                    ? `All ${solved.length} solved`
                    : `Solved ${solved.map(({ order }) => `#${order}`).join(", ")}`}
              </span>
              <span aria-hidden>·</span>
              <span className="shrink-0">{round.score} pts</span>
            </div>
          )}
        </div>
        <div className="-my-1 ml-1.5 w-15.5 shrink-0 text-primary max-xl:hidden [&>svg]:h-11.5 [&>svg]:w-full">
          <PixelPrint motif="flag" strokeClassName="stroke-background" />
        </div>
      </div>
      <ProblemPicker round={round} />
      {live ? (
        <div
          role="timer"
          aria-label="Time left"
          className="col-start-2 row-span-2 grid grid-cols-1 items-center gap-x-2.25 gap-y-1.25 self-center font-mono text-[17px] leading-none font-[590] tracking-[-0.045em] lg:grid-cols-[auto_1fr] lg:text-xl"
        >
          <TimerIcon
            weight="bold"
            aria-hidden
            className="row-span-2 size-6.5 text-primary max-lg:hidden"
          />
          <span>{time}</span>
          <Progress
            value={fraction * 100}
            aria-label="Round time remaining"
            className="[&_[data-slot=progress-track]]:rounded-none [&_[data-slot=progress-track]]:bg-border [&_[data-slot=progress-track]]:mask-[repeating-linear-gradient(90deg,black_0_4px,transparent_4px_6px)]"
          />
        </div>
      ) : (
        <span className="col-start-2 row-span-2 flex items-center gap-1.25 self-center text-[13px] whitespace-nowrap">
          <FlagCheckeredIcon
            weight="fill"
            aria-hidden
            className="text-primary"
          />
          Round ended
        </span>
      )}
      <div className="col-start-3 row-span-2 flex shrink-0 items-center gap-1 self-center">
        <Dialog
          onOpenChange={(open) => {
            if (open && live) router.refresh();
          }}
        >
          <DialogTrigger
            render={<Button variant="ghost" size="lg" className="font-mono" />}
            aria-label="Standings"
            title={round.rank ? `Standings · Rank ${round.rank}` : "Standings"}
          >
            <TrophyIcon weight="fill" aria-hidden className="text-primary" />
            {round.rank !== undefined && `#${round.rank}`}
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Standings</DialogTitle>
              <DialogDescription>{round.title}</DialogDescription>
            </DialogHeader>
            {round.standings.length ? (
              <ol className="max-h-[55dvh] overflow-y-auto tabular-nums">
                {round.standings.map((entry) => (
                  <li
                    key={entry.username}
                    className={cn(
                      "flex items-center gap-3.5 border-t p-3",
                      entry.isYou &&
                        "rounded-md border-transparent bg-primary text-primary-foreground",
                    )}
                  >
                    <small className="w-5">{entry.rank}</small>
                    <strong className="mr-auto font-semibold wrap-anywhere">
                      {entry.username}
                      {entry.isYou && <span> (you)</span>}
                    </strong>
                    <span className="shrink-0">{entry.score} pts</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-muted-foreground">No participants yet.</p>
            )}
            <DialogFooter>
              <Button
                variant="link"
                nativeButton={false}
                render={
                  <Link
                    href={`/contests/${round.slug}#leaderboard`}
                    prefetch={false}
                  />
                }
              >
                Full standings
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <ThemeToggle />
      </div>
      {live && children && (
        <div className="col-span-full max-sm:mt-2 md:border-l md:pl-[clamp(10px,1.5vw,24px)] [&>div]:max-md:w-full">
          {children}
        </div>
      )}
    </header>
  );
}
