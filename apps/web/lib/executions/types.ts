import type { Prisma, SubmissionStatus } from "@/lib/db";

export type ExecutionType = "RUN" | "SUBMIT";

export type ExecutionTestCase = {
  input: Record<string, unknown>;
  expectedAnswer?: unknown;
  actualAnswer?: unknown;
  status?: "PASSED" | "FAILED";
  output?: string;
};

export type ExecutionResult = {
  id: string;
  type: ExecutionType;
  status: SubmissionStatus;
  passedTestCases: number;
  totalTestCases: number;
  testCases: ExecutionTestCase[];
  memoryInKb?: number;
  timeInMs?: number;
  errorMessage: string | null;
};

export type CachedExecutionPayload = ExecutionResult & { userId: string };

export const SUBMISSION_SUMMARY_SELECT = {
  id: true,
  sourceCode: true,
  status: true,
  timeInMs: true,
  memoryInKb: true,
  passedTestCases: true,
  totalTestCases: true,
  firstFailedCase: true,
  errorMessage: true,
  languageId: true,
  problemId: true,
  contestId: true,
  createdAt: true,
  language: {
    select: { name: true },
  },
} satisfies Prisma.SubmissionSelect;

export type SubmissionSummary = Prisma.SubmissionGetPayload<{
  select: typeof SUBMISSION_SUMMARY_SELECT;
}>;

export function isTerminalStatus(status: SubmissionStatus): boolean {
  return status !== "QUEUED" && status !== "RUNNING";
}

export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  QUEUED: "Queued",
  RUNNING: "Running",
  ACCEPTED: "Accepted",
  WRONG_ANSWER: "Wrong Answer",
  TIME_LIMIT_EXCEEDED: "Time Limit Exceeded",
  MEMORY_LIMIT_EXCEEDED: "Memory Limit Exceeded",
  JUDGE_ERROR: "Judge Error",
  RUNTIME_ERROR: "Runtime Error",
  COMPILATION_ERROR: "Compilation Error",
};
