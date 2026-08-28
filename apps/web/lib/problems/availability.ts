import type { Prisma } from "@/lib/db";

export function liveContestProblemWhere(
  now: Date,
): Prisma.ContestProblemWhereInput {
  return {
    contest: { isHidden: false, startTime: { lte: now }, endTime: { gt: now } },
  };
}

export function practiceProblemWhere(
  now = new Date(),
): Prisma.ProblemWhereInput {
  return {
    isHidden: false,
    contestProblems: { none: liveContestProblemWhere(now) },
  };
}
