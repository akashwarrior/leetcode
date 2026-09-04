"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRightIcon,
  ClockIcon,
  FileTextIcon,
  CrownSimpleIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { ContestDate } from "./contest-date";
import { TrophyPrint } from "./trophy-print";
import { useNow } from "@/hooks/use-now";
import { cn } from "cn";
import { PageTitle } from "@/components/shared/page-heading";
import { SectionTitle } from "@/components/shared/section-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
} from "@/components/ui/empty";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  getContestDurationMinutes,
  getContestStatus,
  type ContestStatus,
} from "@/lib/contests/status";

import { ContestCountdown } from "./contest-countdown";
import { ContestMeta } from "./contest-meta";
import { ContestRegistrationButton } from "./contest-registration-button";

type ContestScheduleItem = {
  id: string;
  slug: string;
  title: string;
  startTime: string;
  endTime: string;

  problemCount: number;
  participantCount: number;
  isRegistered: boolean;
};

type TopRatedUser = {
  username: string;
  rating: number;
  globalRank: number | null;
};

type ContestUserSnapshot = {
  username: string;
  globalRank: number | null;
  rating: number;
  streak: number;
  solvedTotal: number;
  attended: number;
};

type FilterValue = "ALL" | ContestStatus;

const FILTERS: { id: FilterValue; label: string }[] = [
  { id: "ALL", label: "All" },
  { id: "LIVE", label: "Live" },
  { id: "UPCOMING", label: "Upcoming" },
  { id: "COMPLETED", label: "Completed" },
];

function ContestCard({
  contest,
  now,
}: {
  contest: ContestScheduleItem;
  now: Date;
}) {
  const { isRegistered } = contest;
  const status = getContestStatus(contest.startTime, contest.endTime, now);
  const duration = getContestDurationMinutes(
    contest.startTime,
    contest.endTime,
  );
  const href = `/contests/${contest.slug}`;

  const date = new Date(contest.startTime);
  return (
    <article className="group relative grid grid-cols-[48px_minmax(0,1fr)] items-start gap-x-3.5 gap-y-2.5 border-b py-4.5 sm:grid-cols-[60px_minmax(0,1fr)_auto] sm:items-center sm:gap-5.5 sm:py-5.5">
      <ContestDate date={date} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-muted-foreground">
          <span
            className={cn(status === "LIVE" && "font-semibold text-success")}
          >
            {status === "LIVE"
              ? "Live"
              : status === "UPCOMING"
                ? "Upcoming"
                : "Completed"}
          </span>
          <span aria-hidden="true">·</span>
          <time dateTime={date.toISOString()}>
            {date.toISOString().slice(11, 16)} UTC
          </time>
          {isRegistered && status === "LIVE" && (
            <span className="text-success">Registered</span>
          )}
        </div>
        <Link
          href={href}
          prefetch={false}
          className="mt-1 mb-2 inline-block text-[clamp(19px,1.65vw,23px)] leading-tight font-[555] tracking-[-0.04em] wrap-anywhere after:absolute after:inset-0"
        >
          {contest.title}
        </Link>
        <ContestMeta
          items={[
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
        {status !== "COMPLETED" && (
          <p className="mt-2 text-[13px] text-muted-foreground">
            {status === "LIVE" ? "Ends in " : "Starts in "}
            <ContestCountdown
              target={status === "LIVE" ? contest.endTime : contest.startTime}
              now={now}
              expiredLabel={status === "LIVE" ? "Finalizing" : "Started"}
            />
          </p>
        )}
      </div>
      <div className="relative col-start-2 flex flex-wrap items-center gap-2 sm:col-start-auto lg:flex-col lg:items-stretch">
        {status === "UPCOMING" && (
          <ContestRegistrationButton
            contestSlug={contest.slug}
            contestTitle={contest.title}
            initialRegistered={isRegistered}
          />
        )}
        <Button
          variant={status === "LIVE" ? "default" : "ghost"}
          nativeButton={false}
          render={<Link href={href} prefetch={false} />}
        >
          {status === "LIVE"
            ? "Enter"
            : status === "UPCOMING"
              ? "Details"
              : "Results"}
          <ArrowUpRightIcon weight="bold" data-icon="inline-end" />
        </Button>
      </div>
    </article>
  );
}

export function ContestList({
  contests,
  topUsers,
  myStats,
  initialNow,
}: {
  contests: ContestScheduleItem[];
  topUsers: TopRatedUser[];
  myStats: ContestUserSnapshot | null;
  initialNow: string;
}) {
  const [filter, setFilter] = useState<FilterValue>("ALL");
  const hasActiveContest = useMemo(() => {
    const initial = new Date(initialNow);
    return contests.some(
      (c) => getContestStatus(c.startTime, c.endTime, initial) !== "COMPLETED",
    );
  }, [contests, initialNow]);
  const now = useNow(hasActiveContest, initialNow);

  const orderedContests = useMemo(() => {
    const statusOrder: Record<ContestStatus, number> = {
      LIVE: 0,
      UPCOMING: 1,
      COMPLETED: 2,
    };

    return [...contests].sort((left, right) => {
      const leftStatus = getContestStatus(left.startTime, left.endTime, now);
      const rightStatus = getContestStatus(right.startTime, right.endTime, now);

      if (leftStatus !== rightStatus) {
        return statusOrder[leftStatus] - statusOrder[rightStatus];
      }

      const leftStart = new Date(left.startTime).getTime();
      const rightStart = new Date(right.startTime).getTime();
      return leftStatus === "COMPLETED"
        ? rightStart - leftStart
        : leftStart - rightStart;
    });
  }, [contests, now]);

  const filteredContests = orderedContests.filter(
    (contest) =>
      filter === "ALL" ||
      getContestStatus(contest.startTime, contest.endTime, now) === filter,
  );

  return (
    <div className="pb-18">
      <header className="grid grid-cols-[1fr_32%] items-center gap-x-0 gap-y-3 rounded-2xl bg-primary p-6 text-primary-foreground sm:flex sm:justify-between sm:gap-5 sm:py-5.5 sm:pr-[6%] sm:pl-[4%]">
        <div className="contents sm:block">
          <PageTitle className="text-[clamp(36px,10vw,48px)] leading-[1.05] font-[570] tracking-[-0.07em] after:text-current sm:text-[clamp(48px,5vw,70px)]">
            Contests
          </PageTitle>
          <p className="col-span-full row-start-2 text-sm leading-[1.45] text-pretty sm:mt-3.5 sm:max-w-[25em] sm:text-[clamp(15px,1.25vw,18px)]">
            Compete in a timed round or practice problems from past contests at
            your own pace.
          </p>
        </div>
        <TrophyPrint className="w-full shrink-0 sm:w-[29%]" />
      </header>
      <div className="mt-7 grid gap-[clamp(32px,5vw,74px)] sm:mt-10.5 lg:grid-cols-[minmax(0,1fr)_minmax(254px,28%)]">
        <section>
          <div className="mb-3.5 flex min-h-10.5 flex-wrap items-center justify-between gap-3.5 sm:mb-4.5">
            <SectionTitle>
              Schedule{" "}
              <span className="align-middle text-sm font-normal tracking-normal text-muted-foreground">
                ({filteredContests.length})
              </span>
            </SectionTitle>
            <ToggleGroup
              aria-label="Contest status"
              value={[filter]}
              onValueChange={([value]) => {
                if (value) setFilter(value as FilterValue);
              }}
              variant="outline"
              className="max-sm:w-full"
            >
              {FILTERS.map(({ id, label }) => (
                <ToggleGroupItem key={id} value={id} className="max-sm:flex-1">
                  {label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          {filteredContests.length > 0 ? (
            <div className="border-t">
              {filteredContests.map((contest) => (
                <ContestCard key={contest.id} contest={contest} now={now} />
              ))}
            </div>
          ) : (
            <Empty className="border-y" role="status">
              <EmptyHeader>
                <EmptyDescription>
                  {filter === "LIVE"
                    ? "No contests are live right now."
                    : filter === "UPCOMING"
                      ? "No upcoming contests are scheduled."
                      : filter === "COMPLETED"
                        ? "No contests have finished yet."
                        : "No contests are scheduled yet."}
                </EmptyDescription>
              </EmptyHeader>
              {contests.length > 0 && (
                <EmptyContent>
                  <Button variant="outline" onClick={() => setFilter("ALL")}>
                    View all contests
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          )}
        </section>
        <aside className="grid items-start gap-5 sm:grid-cols-2 sm:gap-7.5 lg:block">
          <section>
            <div className="mb-4.5 flex min-h-10.5 items-center justify-between gap-3.5">
              <SectionTitle>Top rated</SectionTitle>
              <span className="text-sm text-muted-foreground">Rating</span>
            </div>
            <ItemGroup className="gap-0 divide-y border-y">
              {!topUsers.length && (
                <p className="py-4.5 text-sm text-muted-foreground">
                  Ratings appear after the first scored contest.
                </p>
              )}
              {topUsers.map((user, index) => (
                <Item
                  key={user.username}
                  size="sm"
                  className="rounded-none px-0 py-3.5"
                  render={
                    <Link href={`/u/${user.username}`} prefetch={false} />
                  }
                >
                  <ItemMedia className="w-5 justify-center font-mono text-xs text-muted-foreground">
                    {index === 0 ? (
                      <CrownSimpleIcon
                        weight="fill"
                        aria-label="First"
                        className="size-5 text-primary"
                      />
                    ) : (
                      String(index + 1).padStart(2, "0")
                    )}
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="text-base wrap-anywhere">
                      {user.username}
                    </ItemTitle>
                    <ItemDescription className="text-xs">
                      {user.globalRank
                        ? `Global rank #${user.globalRank}`
                        : "Unranked"}
                    </ItemDescription>
                  </ItemContent>
                  <span className="font-mono text-sm font-medium">
                    {user.rating}
                  </span>
                </Item>
              ))}
            </ItemGroup>
          </section>
          <Card className="relative mt-0 gap-0 overflow-hidden bg-foreground px-6 pt-6.5 pb-9 text-background ring-0 after:absolute after:inset-x-0 after:bottom-0 after:h-4 after:bg-[repeating-conic-gradient(var(--color-primary)_0_25%,transparent_0_50%)_0_0/16px_16px] lg:mt-7.5 dark:bg-card dark:text-foreground">
            <CardHeader className="p-0">
              <CardTitle className="text-2xl font-[555] tracking-[-0.052em]">
                {myStats ? "Your stats" : "Join a contest"}
                <span className="text-primary">.</span>
              </CardTitle>
              <CardDescription className="mt-1 text-sm text-background/75 wrap-anywhere dark:text-foreground/75">
                {myStats
                  ? `${myStats.username} · ${myStats.globalRank ? `Rank #${myStats.globalRank}` : "Rank pending"}`
                  : "Sign in to register for a round and track your rating."}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0 pt-5">
              {myStats && (
                <dl className="mb-5 grid grid-cols-2 gap-3">
                  {[
                    { label: "Rating", value: myStats.rating },
                    { label: "Solved", value: myStats.solvedTotal },
                    { label: "Attended", value: myStats.attended },
                    { label: "Streak", value: `${myStats.streak}d` },
                  ].map(({ label, value }) => (
                    <div key={label}>
                      <dt className="text-xs opacity-70">{label}</dt>
                      <dd className="text-lg font-[540]">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <Button
                size="lg"
                nativeButton={false}
                render={
                  <Link
                    prefetch={false}
                    href={myStats ? `/u/${myStats.username}` : "/sign-in"}
                  />
                }
              >
                {myStats ? "View profile" : "Sign in"}
                <ArrowUpRightIcon weight="bold" data-icon="inline-end" />
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
