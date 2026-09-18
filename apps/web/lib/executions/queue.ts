import { z } from "zod";
import { prisma, type Prisma } from "@/lib/db";
import { jsonError } from "@/lib/http";
import { getRedis } from "@/lib/redis";
import { practiceProblemWhere } from "@/lib/problems/availability";
import { parseStarterCodes } from "@/lib/problems/queries";
import type {
  CachedExecutionPayload,
  ExecutionResult,
  ExecutionType,
} from "./types";

const EXECUTION_STREAM_KEY = "code-executions";
const EXECUTION_CACHE_PREFIX = "executions:";
const ACTIVE_RUNS_PREFIX = "active-runs:";

const MAX_SOURCE_CODE_LENGTH = 100_000;
const MAX_CUSTOM_INPUT_LENGTH = 10_000;
const ACTIVE_RUN_WINDOW_SECONDS = 600;
export const MAX_CONCURRENT_RUNS = 3;

export const runRequestSchema = z.strictObject({
  problemId: z.string().trim().min(1, "Problem ID is required").max(128),
  languageId: z.string().trim().min(1, "Language ID is required").max(32),
  sourceCode: z
    .string()
    .refine((v) => v.trim().length > 0, "Source code cannot be empty")
    .refine(
      (v) => Buffer.byteLength(v) <= MAX_SOURCE_CODE_LENGTH,
      `Source code cannot exceed ${MAX_SOURCE_CODE_LENGTH} bytes`,
    ),
  customInput: z
    .record(z.string(), z.unknown())
    .refine(
      (v) => Buffer.byteLength(JSON.stringify(v)) <= MAX_CUSTOM_INPUT_LENGTH,
      `Custom input cannot exceed ${MAX_CUSTOM_INPUT_LENGTH} bytes`,
    )
    .optional(),
});

export const submissionRequestSchema = runRequestSchema.omit({
  customInput: true,
});

function envInt(name: string, fallback: number): number {
  const parsed = Number(process.env[name]);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function buildQueuedExecution(
  id: string,
  type: ExecutionType,
): ExecutionResult {
  return {
    id,
    type,
    status: "QUEUED",
    passedTestCases: 0,
    totalTestCases: 0,
    testCases: [],
    errorMessage: null,
  };
}

export async function getRun(
  id: string,
  userId: string,
): Promise<ExecutionResult | null> {
  const redis = await getRedis();
  const raw = await redis.get(EXECUTION_CACHE_PREFIX + id);
  if (!raw) return null;
  const { userId: owner, ...result } = JSON.parse(
    raw,
  ) as CachedExecutionPayload;
  return owner === userId ? result : null;
}

// Admission, the initial poll result and XADD must be atomic. Refuse new work
// when full, since trimming a stream can silently discard unjudged entries.
const ENQUEUE = `
  if redis.call("XLEN", KEYS[1]) >= tonumber(ARGV[1]) then
    return redis.error_reply("Execution queue is full")
  end
  if #KEYS == 3 then
    local now = tonumber(redis.call("TIME")[1])
    local window = tonumber(ARGV[2])
    redis.call("ZREMRANGEBYSCORE", KEYS[2], "-inf", now - window)
    if redis.call("ZCARD", KEYS[2]) >= tonumber(ARGV[3]) then return 0 end
    redis.call("ZADD", KEYS[2], now, ARGV[4])
    redis.call("EXPIRE", KEYS[2], window)
    redis.call("SET", KEYS[3], ARGV[5], "EX", ARGV[6])
  end
  redis.call("XADD", KEYS[1], "*", unpack(ARGV, 7))
  return 1
`;

export async function enqueueExecutionJob(
  payload: ExecutionResult,
  userId: string,
  fields: Record<string, string> = {},
) {
  const redis = await getRedis();
  const { id, type } = payload;
  const keys = [EXECUTION_STREAM_KEY];
  if (type === "RUN")
    keys.push(ACTIVE_RUNS_PREFIX + userId, EXECUTION_CACHE_PREFIX + id);
  const admitted = await redis.eval(ENQUEUE, {
    keys,
    arguments: [
      String(envInt("REDIS_STREAM_MAX_LEN", 10_000)),
      String(ACTIVE_RUN_WINDOW_SECONDS),
      String(MAX_CONCURRENT_RUNS),
      id,
      JSON.stringify({ ...payload, userId }),
      String(envInt("EXECUTION_RESULT_TTL_SECONDS", 900)),
      ...Object.entries({ ...fields, id, type, userId }).flat(),
    ],
  });
  return admitted === 1;
}

/** Returns an error response when the problem/language pair cannot be judged. */
export async function verifyProblemAndLanguage(
  input: {
    problemId: string;
    languageId: string;
    allowHiddenProblem: boolean;
  },
  db: Prisma.TransactionClient = prisma,
) {
  const [problem, language] = await Promise.all([
    db.problem.findFirst({
      where: {
        id: input.problemId,
        ...(input.allowHiddenProblem ? {} : practiceProblemWhere()),
      },
      select: { id: true, starterCodes: true },
    }),
    db.language.findFirst({
      where: { id: input.languageId, isEnabled: true },
      select: { id: true },
    }),
  ]);

  if (!problem) {
    return jsonError(
      input.allowHiddenProblem
        ? "Problem not found."
        : "Problem is not available for practice.",
      404,
    );
  }
  if (!language) {
    return jsonError("Selected language is not available.", 400);
  }
  const starters = parseStarterCodes(problem.starterCodes);
  if (!starters.some((s) => s.languageId === input.languageId)) {
    return jsonError(
      "Selected language is not supported for this problem.",
      400,
    );
  }
  return null;
}
