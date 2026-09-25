import { prisma } from "@/lib/db";

const K_FACTOR = 32;
const MIN_RATING = 800;

type RatedEntry = {
  userId: string;
  rating: number;
  score: number;
  penalty: number;
};

/**
 * Multi-player Elo rating update. Players are ranked by (score DESC, penalty ASC);
 * equal (score, penalty) pairs share a tie (0.5). Returns new integer ratings
 * clamped at MIN_RATING.
 */
export function computeContestRatings(
  entries: RatedEntry[],
): Map<string, number> {
  const result = new Map<string, number>();
  const n = entries.length;
  if (n < 2) {
    for (const entry of entries) {
      result.set(entry.userId, entry.rating);
    }
    return result;
  }

  for (let i = 0; i < n; i += 1) {
    const player = entries[i]!;
    let expected = 0;
    let actual = 0;

    for (let j = 0; j < n; j += 1) {
      if (i === j) continue;
      const opponent = entries[j]!;
      expected +=
        1 / (1 + Math.pow(10, (opponent.rating - player.rating) / 400));

      if (
        player.score > opponent.score ||
        (player.score === opponent.score && player.penalty < opponent.penalty)
      ) {
        actual += 1;
      } else if (
        player.score === opponent.score &&
        player.penalty === opponent.penalty
      ) {
        actual += 0.5;
      }
    }

    const delta = Math.round((K_FACTOR / (n - 1)) * (actual - expected));
    result.set(player.userId, Math.max(MIN_RATING, player.rating + delta));
  }

  return result;
}

/**
 * Finalizes ratings for one ended contest inside a single transaction.
 * Locks the Contest row for idempotence, waits if submissions are still
 * judging, rates only active participants who submitted during the contest
 * window, and updates global ranks.
 */
export async function finalizeContestRatings(
  contestId: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    // Different rounds may share players and update the same global ranks.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(2, 0)`;
    const locked = await tx.$queryRaw<
      {
        id: string;
        slug: string;
        title: string;
        startTime: Date;
        endTime: Date;
        ratingFinalized: boolean;
      }[]
    >`
      SELECT id, slug, title, "startTime", "endTime", "ratingFinalized"
      FROM "Contest"
      WHERE id = ${contestId} AND NOT "isHidden"
      FOR UPDATE
    `;

    const contest = locked[0];
    if (!contest || contest.ratingFinalized || contest.endTime > new Date()) {
      return false;
    }

    const pendingSubmissions = await tx.submission.count({
      where: {
        contestId,
        createdAt: { gte: contest.startTime, lt: contest.endTime },
        status: { in: ["QUEUED", "RUNNING"] },
      },
    });
    if (pendingSubmissions > 0) return false;

    const active = await tx.contestParticipation.findMany({
      where: {
        contestId,
        user: {
          submissions: {
            some: {
              contestId,
              status: { not: "JUDGE_ERROR" },
              createdAt: { gte: contest.startTime, lt: contest.endTime },
            },
          },
        },
      },
      select: {
        userId: true,
        score: true,
        penalty: true,
        user: { select: { rating: true } },
      },
    });

    await tx.$executeRaw`
        WITH ranked AS (
          SELECT id, RANK() OVER (ORDER BY score DESC, penalty ASC)::integer AS r
          FROM "ContestParticipation"
          WHERE "contestId" = ${contestId}
        )
        UPDATE "ContestParticipation" p
        SET rank = ranked.r
        FROM ranked
        WHERE p.id = ranked.id
      `;
    if (active.length >= 2) {
      const updated = computeContestRatings(
        active.map((p) => ({
          userId: p.userId,
          rating: p.user.rating,
          score: p.score,
          penalty: p.penalty,
        })),
      );

      const notifications = [];
      for (const { userId, user } of active) {
        const rating = updated.get(userId)!;
        const delta = rating - user.rating;
        if (delta) {
          await tx.user.update({ where: { id: userId }, data: { rating } });
        }
        const signed = delta >= 0 ? `+${delta}` : String(delta);
        notifications.push({
          userId,
          type: "RATING" as const,
          title: `${contest.title} rated (${signed})`,
          body: `Your contest rating moved from ${user.rating} to ${rating}.`,
          href: `/contests/${contest.slug}`,
        });
      }
      await tx.notification.createMany({ data: notifications });

      await tx.$executeRaw`
        WITH ranked AS (
          SELECT id, RANK() OVER (ORDER BY rating DESC)::integer AS r
          FROM "user"
        )
        UPDATE "user" u
        SET "globalRank" = ranked.r
        FROM ranked
        WHERE u.id = ranked.id
      `;
    }

    await tx.contest.update({
      where: { id: contestId },
      data: { ratingFinalized: true },
    });

    return true;
  });
}

export async function finalizePendingContests(): Promise<string[]> {
  const pending = await prisma.contest.findMany({
    where: {
      isHidden: false,
      ratingFinalized: false,
      endTime: { lte: new Date() },
    },
    select: { id: true },
    orderBy: { endTime: "asc" },
  });

  const finalized: string[] = [];
  for (const contest of pending) {
    if (await finalizeContestRatings(contest.id)) {
      finalized.push(contest.id);
    }
  }
  return finalized;
}
