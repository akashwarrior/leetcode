import { prisma, type Difficulty } from "@/lib/db";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function utcDayKey(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/**
 * Computes a user's live consecutive-day streak from activity dates (UTC).
 * Returns 0 if the most recent activity is older than yesterday so stale
 * DB values don't linger between submissions.
 */
export function resolveCurrentStreak(
  dates: Date[],
  now: Date = new Date(),
): number {
  const days = new Set(dates.map(utcDayKey));
  const today = utcDayKey(now);
  let cursor = days.has(today) ? today : today - MS_PER_DAY;
  if (!days.has(cursor)) return 0;

  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= MS_PER_DAY;
  }
  return streak;
}

/** Public problem counts by difficulty, optionally only those a user solved. */
export async function countProblems(solvedBy?: string) {
  const rows = await prisma.problem.groupBy({
    by: ["difficulty"],
    where: {
      isHidden: false,
      ...(solvedBy && {
        userProblems: { some: { userId: solvedBy, status: "SOLVED" } },
      }),
    },
    _count: { _all: true },
  });

  const counts: Record<Difficulty, number> = { EASY: 0, MEDIUM: 0, HARD: 0 };
  for (const row of rows) {
    counts[row.difficulty] = row._count._all;
  }

  return {
    easy: counts.EASY,
    medium: counts.MEDIUM,
    hard: counts.HARD,
    total: counts.EASY + counts.MEDIUM + counts.HARD,
  };
}

export async function getUserLanguageStats(userId: string) {
  const groups = await prisma.submission.groupBy({
    by: ["languageId", "status"],
    where: { userId, status: { notIn: ["QUEUED", "RUNNING", "JUDGE_ERROR"] } },
    _count: { _all: true },
  });

  if (groups.length === 0) return [];

  const totals = new Map<string, { accepted: number; total: number }>();
  for (const group of groups) {
    const entry = totals.get(group.languageId) ?? { accepted: 0, total: 0 };
    entry.total += group._count._all;
    if (group.status === "ACCEPTED") {
      entry.accepted += group._count._all;
    }
    totals.set(group.languageId, entry);
  }

  const languages = await prisma.language.findMany({
    where: { id: { in: [...totals.keys()] } },
    select: { id: true, name: true },
  });

  const nameById = new Map(languages.map((l) => [l.id, l.name]));

  return [...totals.entries()]
    .map(([languageId, stats]) => ({
      languageId,
      name: nameById.get(languageId) ?? languageId,
      accepted: stats.accepted,
      total: stats.total,
    }))
    .sort((a, b) => b.accepted - a.accepted || b.total - a.total);
}

export async function getUserActivity(userId: string) {
  const days = await prisma.activity.findMany({
    where: { userId, submissionCount: { gt: 0 } },
    select: { date: true, submissionCount: true },
    orderBy: { date: "asc" },
  });
  const now = new Date();
  const since = utcDayKey(now) - 364 * MS_PER_DAY;
  return {
    streak: resolveCurrentStreak(
      days.map(({ date }) => date),
      now,
    ),
    activity: days.filter(({ date }) => date.getTime() >= since),
  };
}

export async function getUserPublicProfile(username: string) {
  const user = await prisma.user.findFirst({
    where: { username: { equals: username, mode: "insensitive" } },
    select: {
      id: true,
      name: true,
      username: true,
      image: true,
      githubUrl: true,
      globalRank: true,
      rating: true,
      createdAt: true,
      _count: {
        select: {
          contestParticipations: { where: { contest: { isHidden: false } } },
        },
      },
    },
  });

  if (!user) return null;

  const [
    solvedCounts,
    totalProblems,
    languageStats,
    { activity, streak },
    contestHistory,
  ] = await Promise.all([
    countProblems(user.id),
    countProblems(),
    getUserLanguageStats(user.id),
    getUserActivity(user.id),
    prisma.contestParticipation.findMany({
      where: { userId: user.id, contest: { isHidden: false } },
      orderBy: { contest: { startTime: "desc" } },
      take: 10,
      select: {
        score: true,
        penalty: true,
        rank: true,
        contest: {
          select: { slug: true, title: true, startTime: true, endTime: true },
        },
      },
    }),
  ]);

  return {
    user: {
      ...user,
      streak,
    },
    solvedCounts,
    totalProblems,
    languageStats,
    activity,
    contestHistory,
  };
}
