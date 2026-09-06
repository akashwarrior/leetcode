import Link from "next/link";
import {
  ArrowRightIcon,
  CalendarIcon,
  CheckCircleIcon,
  FireIcon,
  LightningIcon,
  TrendUpIcon,
  TrophyIcon,
} from "@phosphor-icons/react/ssr";
import { prisma } from "@/lib/db";
import type { SessionUser } from "@/lib/auth";
import { getUpcomingContests } from "@/lib/contests/queries";
import { SolveProgress } from "@/components/profile/solve-progress";
import { ensureDailyProblem } from "@/lib/problems/daily";
import {
  getPracticeTopics,
  getRecentUserProblems,
} from "@/lib/problems/queries";
import { buildAchievements } from "@/lib/users/achievements";
import {
  getUserActivity,
  getUserLanguageStats,
  countProblems,
} from "@/lib/users/queries";
import { cn } from "cn";
import { LiveContestCountdown } from "@/components/contests/contest-countdown";
import { AchievementsGrid } from "@/components/profile/achievements-grid";
import { ActivityHeatmap } from "@/components/profile/activity-heatmap";
import { DifficultyBadge } from "@/components/shared/difficulty-badge";
import { ProblemStatusIcon } from "@/components/shared/problem-status-icon";
import { PageTitle } from "@/components/shared/page-heading";
import {
  SectionHeader,
  SectionTitle,
} from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { StatCard } from "@/components/shared/stat-card";

function DailyCalendar({
  day,
  className,
}: {
  day: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      viewBox="0 0 284 194"
      fill="currentColor"
    >
      <g transform="translate(96 3) skewY(11)">
        {Array.from({ length: 8 }, (_, i) => (
          <path
            key={i}
            transform={`translate(${-4 * i} ${i * 4})`}
            stroke="var(--primary)"
            strokeWidth="1.4"
            d="M0 15H24V0H40V15H94V0H110V15H134V137H0Z"
          />
        ))}
        <path d="M-17 70H95V154H-17Z" fill="var(--primary)" />
        <text
          x="39"
          y="135"
          fontWeight="650"
          fontSize="66"
          letterSpacing="-4"
          textAnchor="middle"
        >
          {day}
        </text>
      </g>
      <path d="M36 31h8v12h12v8H44v12h-8V51H24v-8h12zM232 126h7v10h10v7h-10v10h-7v-10h-10v-7h10zM30 126h10v10H30zM251 81h9v9h-9z" />
    </svg>
  );
}

export async function Dashboard({ user }: { user: SessionUser }) {
  const [
    dailyProblem,
    recentProblemRows,
    problemTotals,
    upcomingContests,
    topics,
    { activity, streak },
    solvedCount,
    contestsCount,
    languageStats,
  ] = await Promise.all([
    ensureDailyProblem(),
    getRecentUserProblems(user.id),
    countProblems(),
    getUpcomingContests(),
    getPracticeTopics(),
    getUserActivity(user.id),
    countProblems(user.id),
    prisma.contestParticipation.count({
      where: { userId: user.id, contest: { isHidden: false } },
    }),
    getUserLanguageStats(user.id),
  ]);

  const totalSolved = solvedCount.total;
  const achievements = buildAchievements({
    totalSolved,
    hardSolved: solvedCount.hard,
    streak,
    contestsJoined: contestsCount,
    rating: user.rating ?? 0,
    languagesUsed: languageStats.filter((stat) => stat.accepted > 0).length,
  });

  const dailyProblemStatus = dailyProblem
    ? (
        await prisma.userProblem.findUnique({
          where: {
            userId_problemId: { userId: user.id, problemId: dailyProblem.id },
          },
          select: { status: true },
        })
      )?.status
    : undefined;

  const recentProblems = recentProblemRows.map((entry) => ({
    ...entry.problem,
    status: entry.status,
  }));

  const firstName = user.name.split(" ")[0];
  const now = new Date();
  const serverNow = now.toISOString();

  return (
    <div className="w-full pb-12">
      <div className="flex flex-wrap items-center justify-between gap-4.5 pb-7.5">
        <PageTitle>Welcome, {firstName}</PageTitle>
        <Button
          size="lg"
          nativeButton={false}
          render={<Link href="/problems" />}
        >
          Browse problems
          <ArrowRightIcon weight="bold" data-icon="inline-end" />
        </Button>
      </div>
      <div className="mb-7 grid grid-cols-2 border-y sm:mb-[clamp(32px,3.2vw,48px)] sm:grid-cols-4">
        <StatCard label="Day streak" value={streak} icon={FireIcon} />
        <StatCard
          label="Problems solved"
          value={totalSolved}
          icon={CheckCircleIcon}
        />
        <StatCard
          label="Global rank"
          value={
            typeof user.globalRank === "number" ? `#${user.globalRank}` : "—"
          }
          icon={TrophyIcon}
        />
        <StatCard
          label="Contest rating"
          value={user.rating ?? "—"}
          icon={TrendUpIcon}
        />
      </div>
      <div className="grid gap-[clamp(32px,5vw,72px)] pb-10.5 lg:grid-cols-[minmax(0,1fr)_28%]">
        <div className="flex min-w-0 flex-col gap-9">
          {dailyProblem ? (
            <Link
              href={`/problems/${dailyProblem.slug}`}
              prefetch={false}
              className="group relative flex items-center justify-between gap-3 rounded-2xl bg-primary p-5.5 text-primary-foreground sm:px-[5%] sm:py-[clamp(24px,2.5vw,38px)]"
            >
              <div className="min-w-0">
                <p className="mb-3 flex items-center gap-2 text-sm font-medium">
                  <LightningIcon weight="fill" size={17} />
                  Daily challenge
                </p>
                <h2 className="pr-[25%] text-[clamp(28px,3vw,46px)] leading-[1.1] font-[555] tracking-[-0.06em] wrap-anywhere sm:pr-0">
                  {dailyProblem.title}
                </h2>
                <div className="mt-3 flex items-center gap-1.5 text-[13px] font-medium sm:gap-2 sm:text-sm">
                  <span className="capitalize">
                    {dailyProblem.difficulty.toLowerCase()}
                  </span>
                  <span aria-hidden="true">·</span>
                  {dailyProblemStatus === "SOLVED"
                    ? "Solved"
                    : dailyProblemStatus === "ATTEMPTED"
                      ? "Continue solving"
                      : "Start solving"}
                  <ArrowRightIcon
                    className="shrink-0 transition-transform group-hover:translate-x-1"
                    size={17}
                  />
                </div>
              </div>
              <DailyCalendar
                day={now.getUTCDate()}
                className="absolute top-[18%] right-[4%] w-1/4 shrink-0 transition-transform duration-200 ease-out group-hover:-translate-y-1 sm:static sm:w-[30%] sm:max-w-55"
              />
            </Link>
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>Daily challenge not available yet</EmptyTitle>
              </EmptyHeader>
            </Empty>
          )}
          <div>
            <SectionHeader
              title="Recent problems"
              viewAllHref="/problems"
              className="mb-3"
            />

            <div className="overflow-hidden">
              {recentProblems.length > 0 ? (
                recentProblems.map((problem, index) => (
                  <Link
                    key={problem.id}
                    prefetch={false}
                    href={`/problems/${problem.slug}`}
                    className={cn(
                      "group flex items-center gap-3 py-4 transition-colors hover:bg-muted",
                      index < recentProblems.length - 1 &&
                        "border-b border-border",
                    )}
                  >
                    <ProblemStatusIcon status={problem.status} />
                    <span className="flex-1 truncate text-base font-medium transition-colors group-hover:text-foreground">
                      {problem.title}
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="hidden items-center gap-1 sm:flex">
                        {problem.tags.slice(0, 2).map((tag) => (
                          <Badge key={tag.id} variant="secondary">
                            {tag.name}
                          </Badge>
                        ))}
                      </div>
                      <DifficultyBadge difficulty={problem.difficulty} />
                    </div>
                  </Link>
                ))
              ) : (
                <div className="border-t py-6 text-sm text-muted-foreground">
                  Problems you try will appear here.
                </div>
              )}
            </div>
          </div>
          <div className="min-w-0 border-t border-border pt-5 pb-2">
            <SectionHeader
              title="Achievements"
              viewAllHref={`/u/${user.username}`}
              viewAllLabel="View profile"
              className="mb-4"
            />
            <AchievementsGrid achievements={achievements} />
          </div>

          <div className="min-w-0 border-t border-border pt-5 pb-2">
            <SectionHeader
              title="Activity"
              viewAllHref={`/u/${user.username}`}
              viewAllLabel="View profile"
              className="mb-4"
            />
            <ActivityHeatmap data={activity} />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-7">
          <div className="min-w-0 pb-2">
            <SectionTitle className="mb-4">Solve progress</SectionTitle>
            <SolveProgress solved={solvedCount} totals={problemTotals} />
            <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
              <span className="text-muted-foreground">Total</span>
              <span className="font-mono tabular-nums text-foreground">
                {totalSolved}
                <span className="text-muted-foreground">
                  /{problemTotals.total}
                </span>
              </span>
            </div>
          </div>

          <div className="min-w-0 border-t border-border pt-5 pb-2">
            <SectionHeader
              title="Upcoming contests"
              viewAllHref="/contests"
              className="mb-4"
            />
            <div className="flex flex-col gap-1">
              {upcomingContests.length > 0 ? (
                upcomingContests.map((contest) => (
                  <Link
                    key={contest.id}
                    prefetch={false}
                    href={`/contests/${contest.slug}`}
                    className="group flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-muted"
                  >
                    <div className="flex size-8 shrink-0 items-center justify-center rounded bg-muted">
                      <CalendarIcon
                        size={13}
                        className="text-muted-foreground"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium transition-colors group-hover:text-foreground">
                        {contest.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <LiveContestCountdown
                          target={contest.startTime}
                          initialNow={serverNow}
                          className="text-[10px]"
                        />
                        <span className="text-muted-foreground">·</span>
                        {contest.problemCount}{" "}
                        {contest.problemCount === 1 ? "problem" : "problems"}
                      </p>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  No rounds scheduled yet.
                </p>
              )}
            </div>
          </div>

          <div className="min-w-0 border-t border-border pt-5 pb-2">
            <SectionTitle className="mb-3">Topics</SectionTitle>
            <div className="flex flex-wrap gap-1.5">
              {topics.map((topic) => (
                <Button
                  key={topic.name}
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={
                    <Link
                      href={`/problems?tags=${encodeURIComponent(topic.name)}`}
                    />
                  }
                >
                  {topic.name}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
