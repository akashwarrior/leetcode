"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  CalendarIcon,
  ArrowUpRightIcon,
  ClockIcon,
  CrownIcon,
  FileTextIcon,
  LockIcon,
  MedalIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { useNow } from "@/hooks/use-now";
import {
  formatContestDateTime,
  getContestDurationMinutes,
  getContestStatus,
} from "@/lib/contests/status";
import { DifficultyBadge } from "@/components/shared/difficulty-badge";
import { PageTitle } from "@/components/shared/page-heading";
import { SectionTitle } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ContestCountdown } from "./contest-countdown";
import { TrophyPrint } from "./trophy-print";
import { ContestMeta } from "./contest-meta";
import { ContestRegistrationButton } from "./contest-registration-button";

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return <CrownIcon size={14} className="text-warning" />;
  }
  if (rank === 2) {
    return <MedalIcon size={14} className="text-muted-foreground" />;
  }
  if (rank === 3) {
    return <MedalIcon size={14} className="text-warning" />;
  }
  return (
    <span className="font-mono text-xs tabular-nums text-muted-foreground">
      {rank}
    </span>
  );
}

type LeaderboardEntry = {
  rank: number;
  username: string;
  score: number;
  penalty: number;
};

type ContestProblemItem = {
  id: string;
  slug: string;
  title: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  order: number;
  points: number;
  solved: boolean;
};

type ContestDetailData = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  isRegistered: boolean;
  problemCount: number;
  participantCount: number;
  problems: ContestProblemItem[];
  leaderboard: LeaderboardEntry[];
};

export function ContestDetail({
  contest,
  canViewProblems,
  initialNow,
}: {
  contest: ContestDetailData;
  canViewProblems: boolean;
  initialNow: string;
}) {
  const router = useRouter();
  const initialStatus = getContestStatus(
    contest.startTime,
    contest.endTime,
    new Date(initialNow),
  );
  const now = useNow(initialStatus !== "COMPLETED", initialNow);
  const status = getContestStatus(contest.startTime, contest.endTime, now);

  const previousStatus = useRef(initialStatus);
  useEffect(() => {
    if (status !== previousStatus.current) {
      previousStatus.current = status;
      router.refresh();
    }
  }, [router, status]);

  const duration = getContestDurationMinutes(
    contest.startTime,
    contest.endTime,
  );
  const isUpcoming = status === "UPCOMING";
  const isLive = status === "LIVE";
  const isPast = status === "COMPLETED";
  useEffect(() => {
    if (!isLive) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 30_000);
    return () => clearInterval(timer);
  }, [isLive, router]);
  const statusLabel = isLive ? "Live" : isUpcoming ? "Upcoming" : "Completed";

  const primaryProblem = contest.problems[0];
  const problemUrl = (slug: string) =>
    `/contests/${contest.slug}/problems/${slug}`;

  return (
    <div className="pb-18">
      <Button
        variant="link"
        className="mb-4 px-0 text-foreground"
        nativeButton={false}
        render={<Link href="/contests" prefetch={false} />}
      >
        <ArrowLeftIcon data-icon="inline-start" /> All contests
      </Button>
      <header className="flex items-center justify-between gap-5 rounded-2xl bg-foreground px-6 py-6 text-background sm:py-8 sm:pr-[6%] sm:pl-[4%] dark:bg-card dark:text-foreground">
        <div className="min-w-0">
          <div className="mb-2.5 flex flex-wrap gap-2.5 text-sm font-[560] text-primary">
            <span>{statusLabel}</span>
            {contest.isRegistered && !isPast && <span>Registered</span>}
          </div>
          <PageTitle className="text-[clamp(29px,9vw,36px)] text-balance sm:text-[clamp(36px,4vw,56px)]">
            {contest.title}
          </PageTitle>
          {contest.description && (
            <p className="mt-2.5 max-w-[42em] text-[15px] wrap-anywhere opacity-85 sm:mt-3.5">
              {contest.description}
            </p>
          )}
          <ContestMeta
            className="mt-5.5 text-[13px] text-current opacity-80"
            items={[
              [CalendarIcon, formatContestDateTime(contest.startTime)],
              [ClockIcon, `${duration} min`],
              [
                FileTextIcon,
                `${contest.problemCount} ${contest.problemCount === 1 ? "problem" : "problems"}`,
              ],
              [
                UsersIcon,
                `${contest.participantCount.toLocaleString("en-US")} joined`,
              ],
            ]}
          />
        </div>
        <TrophyPrint
          className="w-1/4 shrink-0 text-primary max-sm:hidden"
          strokeClassName="stroke-foreground dark:stroke-card"
        />
      </header>

      <div className="mt-7 grid gap-[clamp(32px,5vw,74px)] sm:mt-10.5 lg:grid-cols-[minmax(0,1fr)_minmax(254px,28%)]">
        <div className="flex min-w-0 flex-col gap-10.5">
          <section id="problem-set">
            <SectionTitle className="mb-4.5">Problem set</SectionTitle>
            {isUpcoming || !canViewProblems ? (
              <Empty className="border-y">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <LockIcon />
                  </EmptyMedia>
                  <EmptyDescription>
                    {isUpcoming
                      ? "Problems unlock when the contest starts."
                      : "Only registered participants can view problems during the contest. Statements are available after the round ends."}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : contest.problems.length ? (
              <Table>
                <TableBody>
                  {contest.problems.map((problem) => (
                    <TableRow key={problem.id} className="group relative h-17">
                      <TableCell className="w-8 font-mono text-[13px] text-muted-foreground">
                        {String(problem.order).padStart(2, "0")}
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        <Link
                          prefetch={false}
                          href={problemUrl(problem.slug)}
                          className="text-[15px] font-[545] tracking-[-0.03em] wrap-anywhere after:absolute after:inset-0 sm:text-[17px]"
                        >
                          {problem.title}
                        </Link>
                        {problem.solved && (
                          <Badge
                            variant="outline"
                            className="ml-2 text-success"
                          >
                            Solved
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="w-20 font-mono text-[13px] text-muted-foreground">
                        {problem.points} pts
                      </TableCell>
                      <TableCell className="w-24">
                        <DifficultyBadge difficulty={problem.difficulty} />
                      </TableCell>
                      <TableCell className="w-8 max-sm:hidden">
                        <ArrowUpRightIcon className="text-muted-foreground group-hover:text-primary" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <Empty className="border-y">
                <EmptyDescription>
                  No problems linked to this contest yet.
                </EmptyDescription>
              </Empty>
            )}
          </section>
          <section id="leaderboard">
            <SectionTitle className="mb-4.5">
              {isPast
                ? "Final standings"
                : isLive
                  ? "Live standings"
                  : "Leaderboard"}
            </SectionTitle>
            {isUpcoming || !contest.leaderboard.length ? (
              <Empty className="border-y">
                <EmptyDescription>
                  {isUpcoming
                    ? "Standings appear when the round begins."
                    : "No scores have been recorded for this round."}
                </EmptyDescription>
              </Empty>
            ) : (
              <Table aria-label="Contest standings" className="tabular-nums">
                <TableHeader>
                  <TableRow>
                    <TableHead>Rank</TableHead>
                    <TableHead>Coder</TableHead>
                    <TableHead className="text-right">Score</TableHead>
                    <TableHead className="text-right">Penalty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contest.leaderboard.map((entry) => (
                    <TableRow key={entry.username}>
                      <TableCell aria-label={`Rank ${entry.rank}`}>
                        <RankBadge rank={entry.rank} />
                      </TableCell>
                      <TableCell className="font-medium">
                        <Link
                          href={`/u/${entry.username}`}
                          prefetch={false}
                          className="hover:text-primary hover:underline"
                        >
                          {entry.username}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right">
                        {entry.score}
                      </TableCell>
                      <TableCell className="text-right">
                        {entry.penalty}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-7 max-lg:contents">
          {!isPast && (
            <Card className="bg-muted ring-0 max-lg:-order-1">
              <CardHeader>
                <CardTitle>{isUpcoming ? "Starts in" : "Ends in"}</CardTitle>
                <CardDescription className="text-lg text-foreground">
                  <ContestCountdown
                    target={isUpcoming ? contest.startTime : contest.endTime}
                    now={now}
                    expiredLabel={isLive ? "Finalizing" : "Started"}
                  />
                </CardDescription>
              </CardHeader>
              <CardFooter className="border-0 bg-transparent">
                {isUpcoming ? (
                  <ContestRegistrationButton
                    contestSlug={contest.slug}
                    contestTitle={contest.title}
                    initialRegistered={contest.isRegistered}
                    size="lg"
                    className="w-full"
                  />
                ) : canViewProblems ? (
                  <Button
                    size="lg"
                    className="w-full"
                    nativeButton={false}
                    render={
                      <Link
                        prefetch={false}
                        href={
                          primaryProblem
                            ? problemUrl(primaryProblem.slug)
                            : "#problem-set"
                        }
                      />
                    }
                  >
                    {primaryProblem ? "Enter round" : "View problem set"}
                    <ArrowUpRightIcon data-icon="inline-end" />
                  </Button>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Registration closed when the round started.
                  </p>
                )}
              </CardFooter>
            </Card>
          )}
          <section>
            <SectionTitle className="mb-4.5">Rules</SectionTitle>
            <ol className="text-sm text-muted-foreground">
              {[
                "Register before the round starts to compete.",
                "You can submit each problem multiple times before the deadline.",
                "Higher scores rank first. A lower penalty breaks a tie.",
                "After the round ends, read any statement or practice public problems without affecting standings.",
              ].map((rule, index) => (
                <li key={rule} className="flex gap-4 border-t py-4">
                  <span className="font-mono text-[13px] leading-relaxed text-foreground">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {rule}
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
