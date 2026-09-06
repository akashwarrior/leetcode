import { prisma, type Prisma } from "@/lib/db";
import { practiceProblemWhere } from "./availability";

function utcToday(now: Date): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}

const DAILY_PROBLEM_SELECT = {
  id: true,
  slug: true,
  title: true,
  difficulty: true,
  totalSubmissions: true,
  totalAccepted: true,
  tags: { select: { name: true } },
} as const;

/**
 * Returns today's daily problem, picking one lazily on first visit if none is
 * scheduled yet (preferring least-recently featured public problems).
 */
export async function ensureDailyProblem() {
  const now = new Date();
  const today = utcToday(now);
  const available = practiceProblemWhere(now);

  const current = (db: Prisma.TransactionClient) =>
    db.problem.findFirst({
      where: { ...available, dailyDate: today },
      select: DAILY_PROBLEM_SELECT,
    });
  const scheduled = await current(prisma);
  if (scheduled) return scheduled;

  return prisma.$transaction(async (tx) => {
    // Serialize rotation on a cache miss, including when today's pick is
    // removed from practice by a live contest.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(3, 0)`;
    const selected = await current(tx);
    if (selected) return selected;

    const candidate = await tx.problem.findFirst({
      where: {
        ...available,
        OR: [{ dailyDate: null }, { dailyDate: { lt: today } }],
      },
      orderBy: [{ dailyDate: { sort: "asc", nulls: "first" } }, { id: "asc" }],
      select: { id: true },
    });
    if (!candidate) return null;
    await tx.problem.updateMany({
      where: { dailyDate: today },
      data: { dailyDate: null },
    });
    return tx.problem.update({
      where: { id: candidate.id },
      data: { dailyDate: today },
      select: DAILY_PROBLEM_SELECT,
    });
  });
}
