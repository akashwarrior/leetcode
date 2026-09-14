import { NextResponse } from "next/server";
import { isPrismaError, prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { jsonError, parseJsonBody } from "@/lib/http";
import { buildAdminContestData } from "@/lib/contests/queries";
import { adminContestSchema } from "@/lib/contests/schema";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

  const { id } = await params;

  const parsed = await parseJsonBody(request, adminContestSchema);
  if (parsed.response) return parsed.response;
  const input = parsed.data;

  try {
    const contest = await prisma.contest.update({
      where: { id },
      data: {
        ...buildAdminContestData(input),
        problems: {
          deleteMany: {},
          createMany: { data: input.problems },
        },
      },
      select: { id: true, slug: true, title: true },
    });

    return NextResponse.json(contest);
  } catch (error) {
    if (isPrismaError(error, "P2025"))
      return jsonError("Contest not found.", 404);
    if (isPrismaError(error, "P2003")) {
      return jsonError("One or more referenced problems do not exist.", 400);
    }
    if (isPrismaError(error, "P2002")) {
      return jsonError("A contest with that slug already exists.", 409);
    }
    console.error("Failed to update contest:", error);
    return jsonError("Failed to update contest.", 500);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

  const { id } = await params;

  try {
    await prisma.contest.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (isPrismaError(error, "P2025")) {
      return jsonError("Contest not found.", 404);
    }
    console.error("Failed to delete contest:", error);
    return jsonError("Failed to delete contest.", 500);
  }
}
