import Link from "next/link";
import {
  FireIcon,
  TrendUpIcon,
  FlagIcon,
  GithubLogoIcon,
  TrophyIcon,
} from "@phosphor-icons/react/ssr";
import { getServerSession } from "@/lib/auth/guards";
import { PageTitle } from "@/components/shared/page-heading";
import { progressPercent } from "@/lib/format";
import { Progress } from "@/components/ui/progress";
import { buildAchievements } from "@/lib/users/achievements";
import type { getUserPublicProfile } from "@/lib/users/queries";
import { StatCard } from "@/components/shared/stat-card";
import { SectionTitle } from "@/components/shared/section-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { SolveProgress } from "./solve-progress";
import { AchievementsGrid } from "./achievements-grid";
import { ActivityHeatmap } from "./activity-heatmap";

type PublicProfile = NonNullable<
  Awaited<ReturnType<typeof getUserPublicProfile>>
>;

export async function ProfileOverview({ profile }: { profile: PublicProfile }) {
  const session = await getServerSession();
  const {
    user,
    solvedCounts: solved,
    totalProblems,
    languageStats,
    activity,
    contestHistory,
  } = profile;

  const streak = user.streak;
  const languagesUsed = languageStats.filter((s) => s.accepted > 0).length;
  const achievements = buildAchievements({
    totalSolved: solved.total,
    hardSolved: solved.hard,
    streak,
    contestsJoined: user._count.contestParticipations,
    rating: user.rating,
    languagesUsed,
  });

  const githubUrl =
    user.githubUrl && /^https:\/\/(www\.)?github\.com\//.test(user.githubUrl)
      ? user.githubUrl
      : null;

  return (
    <div>
      <header className="relative isolate flex flex-wrap items-center gap-3.5 overflow-hidden rounded-2xl bg-foreground px-5 py-6 text-background dark:bg-card dark:text-foreground before:absolute before:inset-y-0 before:right-0 before:left-[80%] before:-z-10 before:bg-[repeating-conic-gradient(var(--color-primary)_0_25%,transparent_0_50%)_100%_50%/26px_26px] before:mask-[linear-gradient(105deg,transparent_12%,#0002_52%,#000_99%)] sm:flex-nowrap sm:gap-6 sm:px-[4%] sm:py-[clamp(32px,4vw,58px)] sm:before:left-[53%] sm:before:bg-size-[48px_48px]">
        <Avatar className="size-13 rounded-md after:rounded-md sm:size-22 sm:rounded-xl sm:after:rounded-xl">
          {user.image && (
            <AvatarImage
              src={user.image}
              alt={user.name}
              className="rounded-[inherit]"
            />
          )}
          <AvatarFallback className="rounded-[inherit] bg-primary text-[28px] font-[620] tracking-[-0.06em] text-primary-foreground sm:text-5xl">
            {user.name.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 basis-[calc(100%-66px)] text-sm sm:flex-1 sm:basis-auto sm:text-base">
          <PageTitle className="text-[28px] sm:text-[clamp(34px,4vw,56px)]">
            {user.name}
          </PageTitle>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 break-all text-background/75 dark:text-foreground/75">
            @{user.username}
            {githubUrl && (
              <a
                className="inline-flex items-center gap-1 text-sm hover:text-background dark:hover:text-foreground"
                target="_blank"
                rel="noreferrer"
                href={githubUrl}
              >
                <GithubLogoIcon size={17} />
                GitHub
              </a>
            )}
          </div>
        </div>
        {session?.user.id === user.id && (
          <Button
            variant="secondary"
            size="lg"
            nativeButton={false}
            render={<Link href="/settings" />}
          >
            Edit profile
          </Button>
        )}
      </header>
      <div className="mb-7 grid grid-cols-2 py-2.5 sm:mb-[clamp(32px,3.2vw,48px)] sm:grid-cols-4">
        <StatCard label="Day streak" value={streak} icon={FireIcon} />
        <StatCard
          label="Contests entered"
          value={user._count.contestParticipations}
          icon={FlagIcon}
        />
        <StatCard
          label="Global rank"
          value={user.globalRank ? "#" + user.globalRank : "—"}
          icon={TrophyIcon}
        />
        <StatCard
          label="Contest rating"
          value={user.rating}
          icon={TrendUpIcon}
        />
      </div>
      <div className="grid gap-[clamp(32px,5vw,72px)] pb-10.5 lg:grid-cols-[minmax(0,1fr)_28%]">
        <div className="min-w-0 space-y-9">
          <div className="grid items-center gap-6.5 sm:grid-cols-[1fr_1.6fr]">
            <div>
              <SectionTitle>Solved problems</SectionTitle>
              <p className="mt-2 text-muted-foreground">
                <strong className="mr-2 text-5xl font-[555] tracking-[-.06em] text-foreground">
                  {solved.total}
                </strong>{" "}
                / {totalProblems.total}
              </p>
            </div>
            <SolveProgress solved={solved} totals={totalProblems} />
          </div>
          <div className="border-t border-border pt-5">
            <SectionTitle className="mb-4">Activity</SectionTitle>
            <ActivityHeatmap data={activity} />
          </div>
          {contestHistory.length > 0 && (
            <div className="border-t border-border pt-5">
              <SectionTitle className="mb-4">Recent contests</SectionTitle>
              <div className="space-y-1">
                {contestHistory.map((entry) => (
                  <Link
                    key={entry.contest.slug}
                    prefetch={false}
                    href={`/contests/${entry.contest.slug}`}
                    className="group -mx-2 flex items-center justify-between gap-3 rounded px-2 py-1.5 transition-colors duration-200 ease-out hover:bg-muted/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm text-foreground">
                        {entry.contest.title}
                      </p>
                      <p className="font-mono text-[13px] text-muted-foreground">
                        {new Date(entry.contest.endTime).toLocaleDateString(
                          "en-US",
                          {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            timeZone: "UTC",
                          },
                        )}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-[13px] tabular-nums text-foreground">
                        {entry.rank ? `#${entry.rank}` : "—"}
                      </p>
                      <p className="font-mono text-[13px] tabular-nums text-muted-foreground">
                        {entry.score} pts
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {languageStats.length > 0 && (
            <div className="border-t border-border pt-5">
              <SectionTitle className="mb-4">Languages</SectionTitle>
              <div className="space-y-2.5">
                {languageStats.map((stat) => (
                  <div key={stat.languageId} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] text-foreground">
                        {stat.name}
                      </span>
                      <span className="font-mono text-[13px] tabular-nums text-muted-foreground">
                        {stat.accepted}/{stat.total} accepted
                      </span>
                    </div>
                    <Progress
                      aria-label={`${stat.name} acceptance`}
                      value={progressPercent(stat.accepted, stat.total)}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <aside className="max-w-120 min-w-0 lg:max-w-none">
          <SectionTitle className="mb-5 flex items-center justify-between">
            Achievements
            <span className="text-sm font-normal tracking-normal text-muted-foreground">
              {achievements.filter((a) => a.unlocked).length} /{" "}
              {achievements.length}
            </span>
          </SectionTitle>
          <AchievementsGrid
            achievements={achievements}
            className="grid-cols-3 sm:grid-cols-3 xl:grid-cols-3"
          />
        </aside>
      </div>
    </div>
  );
}
