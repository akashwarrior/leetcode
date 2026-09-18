import { NextResponse } from "next/server";
import { prisma, type Prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/guards";
import { jsonError } from "@/lib/http";
import { getRun } from "@/lib/executions/queue";
import {
  SUBMISSION_STATUS_LABELS,
  type ExecutionResult,
} from "@/lib/executions/types";

const SUBMISSION_EXECUTION_SELECT = {
  id: true,
  status: true,
  passedTestCases: true,
  totalTestCases: true,
  memoryInKb: true,
  timeInMs: true,
  errorMessage: true,
} satisfies Prisma.SubmissionSelect;

function jsonNoStore(result: ExecutionResult) {
  return NextResponse.json(result, {
    headers: { "Cache-Control": "no-store" },
  });
}

function submissionToExecution(
  submission: Prisma.SubmissionGetPayload<{
    select: typeof SUBMISSION_EXECUTION_SELECT;
  }>,
): ExecutionResult {
  const { status, errorMessage } = submission;
  return {
    id: submission.id,
    type: "SUBMIT",
    status,
    passedTestCases: submission.passedTestCases,
    totalTestCases: submission.totalTestCases,
    testCases: [],
    memoryInKb: submission.memoryInKb ?? undefined,
    timeInMs: submission.timeInMs ?? undefined,
    errorMessage:
      status === "QUEUED" || status === "RUNNING" || status === "ACCEPTED"
        ? null
        : errorMessage || SUBMISSION_STATUS_LABELS[status],
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await requireSession();
  if (authResult.response) return authResult.response;
  const userId = authResult.session.user.id;
  const { id } = await params;

  try {
    // Runs are ephemeral. A submission is final only after its scores and
    // statistics have committed in the same Postgres transaction.
    if (id.startsWith("run_")) {
      const run = await getRun(id, userId);
      if (run) return jsonNoStore(run);
    } else {
      const submission = await prisma.submission.findFirst({
        where: { id, userId },
        select: SUBMISSION_EXECUTION_SELECT,
      });
      if (submission) return jsonNoStore(submissionToExecution(submission));
    }
    return jsonError("Execution not found.", 404);
  } catch (error) {
    console.error("Failed to fetch execution:", error);
    return jsonError("Failed to fetch execution.", 503);
  }
}
