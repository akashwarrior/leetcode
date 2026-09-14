import { NextResponse } from "next/server";
import { isPrismaError, prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { jsonError, parseJsonBody } from "@/lib/http";
import { buildAdminContestData } from "@/lib/contests/queries";
import { adminContestSchema } from "@/lib/contests/schema";

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

  const parsed = await parseJsonBody(request, adminContestSchema);
  if (parsed.response) return parsed.response;
  const input = parsed.data;

  try {
    const contest = await prisma.contest.create({
      data: {
        ...buildAdminContestData(input),
        problems: {
          createMany: { data: input.problems },
        },
      },
      select: { id: true, slug: true, title: true },
    });

    return NextResponse.json(contest, {
      status: 201,
    });
  } catch (error) {
    if (isPrismaError(error, "P2003")) {
      return jsonError("One or more referenced problems do not exist.", 400);
    }
    if (isPrismaError(error, "P2002")) {
      return jsonError("A contest with that slug already exists.", 409);
    }
    console.error("Failed to create contest:", error);
    return jsonError("Failed to create contest.", 500);
  }
}
