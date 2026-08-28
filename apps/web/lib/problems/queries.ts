import type { PaginatedResponse } from "@/lib/api";
import {
  prisma,
  type Difficulty,
  type Prisma,
  type ProblemStatus,
} from "@/lib/db";
import type { AdminProblemInput } from "./schema";
import { practiceProblemWhere } from "./availability";

const VALID_DIFFICULTIES = new Set<Difficulty>(["EASY", "MEDIUM", "HARD"]);

export function parseDifficulty(raw?: string | null): Difficulty | undefined {
  const normalized = raw?.trim().toUpperCase();
  return normalized && VALID_DIFFICULTIES.has(normalized as Difficulty)
    ? (normalized as Difficulty)
    : undefined;
}

const PROBLEM_LIST_SELECT = {
  id: true,
  slug: true,
  title: true,
  difficulty: true,
  totalSubmissions: true,
  totalAccepted: true,
  tags: {
    select: { id: true, name: true },
  },
} satisfies Prisma.ProblemSelect;

export type ProblemListItem = Prisma.ProblemGetPayload<{
  select: typeof PROBLEM_LIST_SELECT;
}> & {
  status?: ProblemStatus;
};

export type PublicTestCase = {
  input: Record<string, unknown>;
  expectedAnswer: unknown;
};

type StarterCodeEntry = {
  languageId: string;
  code: string;
};

type StoredTestCase = {
  input: Record<string, unknown>;
  expected: unknown;
  hidden?: boolean;
};

export function parseStarterCodes(raw: unknown): StarterCodeEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (entry): entry is StarterCodeEntry =>
      typeof entry === "object" &&
      entry !== null &&
      typeof (entry as { languageId?: unknown }).languageId === "string" &&
      typeof (entry as { code?: unknown }).code === "string",
  );
}

export function extractPublicTestCases(raw: unknown): PublicTestCase[] {
  if (!Array.isArray(raw)) return [];
  return (raw as StoredTestCase[])
    .filter((tc) => !tc.hidden)
    .map((tc) => ({
      input: tc.input,
      expectedAnswer: tc.expected,
    }));
}

export function buildAdminProblemData(input: AdminProblemInput) {
  return {
    slug: input.slug,
    title: input.title,
    difficulty: input.difficulty,
    isHidden: input.isHidden,
    timeLimitMs: input.timeLimitMs,
    memoryLimitKb: input.memoryLimitKb,
    markdown: input.markdown,
    hints: input.hints,
    signature: input.signature as Prisma.InputJsonValue,
    testCases: input.testCases as Prisma.InputJsonValue,
    starterCodes: input.starterCodes as Prisma.InputJsonValue,
  };
}

export async function listPublicProblems(params: {
  offset?: number;
  limit?: number;
  difficulty?: Difficulty;
  tags?: string[];
  search?: string;
  userId?: string;
}): Promise<PaginatedResponse<ProblemListItem>> {
  const offset = params.offset ?? 0;
  const limit = params.limit ?? 30;

  const where: Prisma.ProblemWhereInput = {
    ...practiceProblemWhere(),
    ...(params.difficulty ? { difficulty: params.difficulty } : {}),
    ...(params.tags?.length
      ? { tags: { some: { name: { in: params.tags } } } }
      : {}),
    ...(params.search
      ? {
          OR: [
            { title: { contains: params.search, mode: "insensitive" } },
            { slug: { contains: params.search, mode: "insensitive" } },
            {
              tags: {
                some: {
                  name: { contains: params.search, mode: "insensitive" },
                },
              },
            },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.problem.findMany({
      where,
      select: PROBLEM_LIST_SELECT,
      orderBy: [{ title: "asc" }, { id: "asc" }],
      skip: offset,
      take: limit,
    }),
    prisma.problem.count({ where }),
  ]);

  let statusByProblemId = new Map<string, ProblemStatus>();
  if (params.userId && rows.length > 0) {
    const progress = await prisma.userProblem.findMany({
      where: {
        userId: params.userId,
        problemId: { in: rows.map((p) => p.id) },
      },
      select: { problemId: true, status: true },
    });
    statusByProblemId = new Map(progress.map((p) => [p.problemId, p.status]));
  }

  return {
    items: rows.map((problem) => ({
      ...problem,
      status: statusByProblemId.get(problem.id),
    })),
    total,
    limit,
    offset,
    hasMore: offset + rows.length < total,
  };
}

export async function getRecentUserProblems(userId: string, limit = 5) {
  return prisma.userProblem.findMany({
    where: { userId, problem: practiceProblemWhere() },
    orderBy: { updatedAt: "desc" },
    take: limit,
    select: {
      status: true,
      updatedAt: true,
      problem: {
        select: {
          id: true,
          slug: true,
          title: true,
          difficulty: true,
          tags: { select: { id: true, name: true } },
        },
      },
    },
  });
}

export async function getPracticeTopics() {
  const tags = await prisma.tag.findMany({
    select: {
      name: true,
      _count: { select: { problems: { where: practiceProblemWhere() } } },
    },
    orderBy: { name: "asc" },
  });
  return tags
    .filter((tag) => tag._count.problems > 0)
    .map((tag) => ({ name: tag.name, count: tag._count.problems }));
}

export async function getEnabledLanguages() {
  return prisma.language.findMany({
    where: { isEnabled: true },
    select: { id: true, name: true, extension: true },
    orderBy: { name: "asc" },
  });
}

export async function resolveTagIds(rawNames: string[]): Promise<string[]> {
  const uniqueNames: string[] = [];
  const seen = new Set<string>();

  for (const raw of rawNames) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueNames.push(trimmed);
  }

  if (uniqueNames.length === 0) return [];

  await prisma.tag.createMany({
    data: uniqueNames.map((name) => ({ name })),
    skipDuplicates: true,
  });

  const tags = await prisma.tag.findMany({
    where: { name: { in: uniqueNames } },
    select: { id: true },
  });

  return tags.map((tag) => tag.id);
}

export async function findUnknownLanguageIds(
  languageIds: string[],
): Promise<string[]> {
  const known = await prisma.language.findMany({
    where: { id: { in: languageIds } },
    select: { id: true },
  });
  const knownSet = new Set(known.map((l) => l.id));
  return languageIds.filter((id) => !knownSet.has(id));
}
