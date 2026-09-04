import { prisma, type Prisma } from "@/lib/db";
import type { AdminContestInput } from "./schema";

export function buildAdminContestData(input: AdminContestInput) {
  return {
    slug: input.slug,
    title: input.title,
    description: input.description || null,
    startTime: new Date(input.startTime),
    endTime: new Date(input.endTime),
    isHidden: input.isHidden,
  };
}

export async function listPublicContests(userId?: string) {
  const contests = await prisma.contest.findMany({
    where: { isHidden: false },
    select: {
      id: true,
      slug: true,
      title: true,
      startTime: true,
      endTime: true,
      _count: { select: { participations: true, problems: true } },
      participations: {
        where: { userId: userId ?? "" },
        select: { id: true },
        take: 1,
      },
    },
    orderBy: { startTime: "desc" },
  });

  return contests.map((contest) => ({
    id: contest.id,
    slug: contest.slug,
    title: contest.title,
    startTime: contest.startTime.toISOString(),
    endTime: contest.endTime.toISOString(),
    participantCount: contest._count.participations,
    problemCount: contest._count.problems,
    isRegistered: contest.participations.length > 0,
  }));
}

export const standingsQuery = {
  orderBy: [
    { score: "desc" },
    { penalty: "asc" },
    { registeredAt: "asc" },
    { id: "asc" },
  ],
  take: 100,
  select: {
    userId: true,
    score: true,
    penalty: true,
    user: { select: { username: true } },
  },
} satisfies Prisma.ContestParticipationFindManyArgs;

// Rows are sorted by score and penalty. Tied players share a competition rank.
export function rankStandings(
  rows: Prisma.ContestParticipationGetPayload<typeof standingsQuery>[],
  userId?: string,
) {
  let rank = 0;
  return rows.map(({ score, penalty, user, userId: participantId }, index) => {
    const previous = rows[index - 1];
    if (!previous || previous.score !== score || previous.penalty !== penalty)
      rank = index + 1;
    return {
      rank,
      score,
      penalty,
      username: user.username,
      isYou: participantId === userId,
    };
  });
}

export async function getPublicContestBySlug(slug: string, userId?: string) {
  const contest = await prisma.contest.findFirst({
    where: { slug, isHidden: false },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      startTime: true,
      endTime: true,
      ratingFinalized: true,
      problems: {
        orderBy: { order: "asc" },
        select: {
          order: true,
          points: true,
          problem: {
            select: { id: true, slug: true, title: true, difficulty: true },
          },
        },
      },
      participations: standingsQuery,
      _count: { select: { participations: true } },
    },
  });

  if (!contest) return null;

  const [registration, solved] = userId
    ? await Promise.all([
        prisma.contestParticipation.findUnique({
          where: { userId_contestId: { userId, contestId: contest.id } },
          select: { id: true },
        }),
        prisma.submission.findMany({
          where: { contestId: contest.id, userId, status: "ACCEPTED" },
          select: { problemId: true },
          distinct: ["problemId"],
        }),
      ])
    : [null, []];
  const solvedIds = new Set(solved.map((s) => s.problemId));
  const { participations } = contest;

  return {
    id: contest.id,
    slug: contest.slug,
    title: contest.title,
    description: contest.description,
    startTime: contest.startTime.toISOString(),
    endTime: contest.endTime.toISOString(),
    ratingFinalized: contest.ratingFinalized,
    participantCount: contest._count.participations,
    isRegistered: Boolean(registration),
    problems: contest.problems.map(({ order, points, problem }) => ({
      ...problem,
      order,
      points,
      solved: solvedIds.has(problem.id),
    })),
    standings: rankStandings(participations, userId),
  };
}

export async function getTopRatedUsers(limit = 10) {
  return prisma.user.findMany({
    where: { rating: { gt: 0 } },
    orderBy: [{ rating: "desc" }, { id: "asc" }],
    take: limit,
    select: { username: true, rating: true, globalRank: true },
  });
}

export async function getUpcomingContests(limit = 3) {
  const contests = await prisma.contest.findMany({
    where: { isHidden: false, endTime: { gt: new Date() } },
    orderBy: { startTime: "asc" },
    take: limit,
    select: {
      id: true,
      slug: true,
      title: true,
      startTime: true,
      endTime: true,
      _count: { select: { participations: true, problems: true } },
    },
  });

  return contests.map((contest) => ({
    id: contest.id,
    slug: contest.slug,
    title: contest.title,
    startTime: contest.startTime.toISOString(),
    endTime: contest.endTime.toISOString(),
    participantCount: contest._count.participations,
    problemCount: contest._count.problems,
  }));
}
