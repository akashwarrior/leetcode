import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma, type Prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/guards";
import { jsonError, parseJsonBody, parsePagination } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import {
  buildQueuedExecution,
  enqueueExecutionJob,
  MAX_CONCURRENT_RUNS,
  runRequestSchema,
  submissionRequestSchema,
  verifyProblemAndLanguage,
} from "@/lib/executions/queue";
import { SUBMISSION_SUMMARY_SELECT } from "@/lib/executions/types";

// Shared handlers for /api/{executions,submissions} and their contest variants.

async function getContestAdmission(
  slug: string,
  userId: string,
  problemId: string,
  tx?: Prisma.TransactionClient,
) {
  const db = tx ?? prisma;
  if (tx) {
    // Serialize admission with rating finalization at the end of the round.
    await tx.$queryRaw`SELECT id FROM "Contest" WHERE slug = ${slug} FOR UPDATE`;
  }

  const contest = await db.contest.findFirst({
    where: { slug, isHidden: false, problems: { some: { problemId } } },
    select: {
      id: true,
      startTime: true,
      endTime: true,
      participations: { where: { userId }, select: { id: true }, take: 1 },
    },
  });
  if (!contest)
    return { response: jsonError("Contest problem not found.", 404) };

  const now = new Date();
  if (now < contest.startTime || now >= contest.endTime) {
    return { response: jsonError("This round is not accepting entries.", 409) };
  }
  if (!contest.participations.length) {
    return {
      response: jsonError("Registration is required for this round.", 403),
    };
  }

  return { contestId: contest.id, admittedAt: now };
}

export async function createRun(request: Request, contestSlug?: string) {
  const authResult = await requireSession();
  if (authResult.response) return authResult.response;
  const userId = authResult.session.user.id;

  const limited = await rateLimit(
    "executions",
    userId,
    30,
    60,
    "Too many runs.",
  );
  if (limited) return limited;

  const parsed = await parseJsonBody(request, runRequestSchema);
  if (parsed.response) return parsed.response;
  const { problemId, languageId, sourceCode, customInput } = parsed.data;

  try {
    if (contestSlug) {
      const admission = await getContestAdmission(
        contestSlug,
        userId,
        problemId,
      );
      if (admission.response) return admission.response;
    }

    const problemError = await verifyProblemAndLanguage({
      problemId,
      languageId,
      allowHiddenProblem: Boolean(contestSlug),
    });
    if (problemError) return problemError;

    const payload = buildQueuedExecution(`run_${crypto.randomUUID()}`, "RUN");
    const admitted = await enqueueExecutionJob(payload, userId, {
      problemId,
      languageId,
      sourceCode,
      allowHiddenProblem: String(Boolean(contestSlug)),
      ...(customInput && { customInput: JSON.stringify(customInput) }),
    });
    if (!admitted) {
      return jsonError(
        "Wait for your current runs to finish before starting another.",
        429,
        { "Retry-After": "3" },
      );
    }

    return NextResponse.json(payload, { status: 202 });
  } catch (error) {
    console.error("Failed to enqueue execution:", error);
    return jsonError(
      "Execution queue is temporarily unavailable. Please try again.",
      503,
    );
  }
}

export async function listSubmissions(request: Request, contestSlug?: string) {
  const authResult = await requireSession();
  if (authResult.response) return authResult.response;
  const userId = authResult.session.user.id;

  const { searchParams } = new URL(request.url);
  const problemId = searchParams.get("problemId")?.trim() || undefined;
  const { offset, limit } = parsePagination(searchParams, {
    defaultLimit: 10,
    maxLimit: 50,
  });

  try {
    const where = {
      userId,
      ...(contestSlug
        ? { contest: { slug: contestSlug, isHidden: false } }
        : { contestId: null }),
      ...(problemId ? { problemId } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.submission.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: offset,
        take: limit,
        select: SUBMISSION_SUMMARY_SELECT,
      }),
      prisma.submission.count({ where }),
    ]);

    return NextResponse.json({
      items,
      total,
      limit,
      offset,
      hasMore: offset + items.length < total,
    });
  } catch (error) {
    console.error("Failed to list submissions:", error);
    return jsonError("Failed to fetch submissions.", 500);
  }
}

export async function createSubmission(request: Request, contestSlug?: string) {
  const authResult = await requireSession();
  if (authResult.response) return authResult.response;
  const userId = authResult.session.user.id;

  const limited = await rateLimit(
    "submissions",
    userId,
    15,
    60,
    "Too many submissions.",
  );
  if (limited) return limited;

  const parsed = await parseJsonBody(request, submissionRequestSchema);
  if (parsed.response) return parsed.response;
  const { problemId, languageId, sourceCode } = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Serialize the count and insert for this user, including practice requests.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(1, hashtext(${userId}))`;
      const inFlight = await tx.submission.count({
        where: { userId, status: { in: ["QUEUED", "RUNNING"] } },
      });
      if (inFlight >= MAX_CONCURRENT_RUNS) {
        return {
          response: jsonError(
            "Wait for your current submissions to finish before submitting again.",
            429,
            { "Retry-After": "3" },
          ),
        };
      }

      const admission = contestSlug
        ? await getContestAdmission(contestSlug, userId, problemId, tx)
        : undefined;
      if (admission?.response) return { response: admission.response };

      const problemError = await verifyProblemAndLanguage(
        {
          problemId,
          languageId,
          allowHiddenProblem: Boolean(admission),
        },
        tx,
      );
      if (problemError) return { response: problemError };

      const created = await tx.submission.create({
        data: {
          problemId,
          languageId,
          sourceCode,
          userId,
          contestId: admission?.contestId,
          ...(admission ? { createdAt: admission.admittedAt } : {}),
          status: "QUEUED",
        },
        select: { id: true },
      });

      return { submission: created };
    });
    if (result.response) return result.response;
    const { submission } = result;

    const payload = buildQueuedExecution(submission.id, "SUBMIT");

    try {
      await enqueueExecutionJob(payload, userId);
    } catch (queueError) {
      console.error("Failed to enqueue submission:", queueError);
      const failureMessage =
        "Execution queue is temporarily unavailable. Please try again.";

      await prisma.submission
        .updateMany({
          where: { id: submission.id, status: "QUEUED" },
          data: { status: "RUNTIME_ERROR", errorMessage: failureMessage },
        })
        .catch((err) =>
          console.error("Failed to mark unqueued submission as error:", err),
        );

      return jsonError(failureMessage, 503);
    }

    return NextResponse.json(payload, {
      status: 201,
    });
  } catch (error) {
    console.error("Failed to create submission:", error);
    return jsonError("Failed to create submission.", 500);
  }
}
