import { NextResponse } from "next/server";
import { isPrismaError, prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/guards";
import { jsonError, parseJsonBody } from "@/lib/http";
import {
  buildAdminProblemData,
  findUnknownLanguageIds,
  resolveTagIds,
} from "@/lib/problems/queries";
import { adminProblemSchema } from "@/lib/problems/schema";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

  const { id } = await params;

  const existing = await prisma.problem.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    return jsonError("Problem not found.", 404);
  }

  const parsed = await parseJsonBody(request, adminProblemSchema);
  if (parsed.response) return parsed.response;
  const input = parsed.data;

  const unknownLanguages = await findUnknownLanguageIds(
    input.starterCodes.map((s) => s.languageId),
  );
  if (unknownLanguages.length > 0) {
    return jsonError(
      `Unknown language IDs: ${unknownLanguages.join(", ")}`,
      400,
    );
  }

  try {
    const tagIds = await resolveTagIds(input.tags);

    const problem = await prisma.problem.update({
      where: { id },
      data: {
        ...buildAdminProblemData(input),
        tags: { set: tagIds.map((tagId) => ({ id: tagId })) },
      },
      select: { id: true, slug: true, title: true },
    });

    return NextResponse.json(problem);
  } catch (error) {
    if (isPrismaError(error, "P2002")) {
      return jsonError("A problem with that slug already exists.", 409);
    }
    console.error("Failed to update problem:", error);
    return jsonError("Failed to update problem.", 500);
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
    await prisma.problem.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (isPrismaError(error, "P2025")) {
      return jsonError("Problem not found.", 404);
    }
    console.error("Failed to delete problem:", error);
    return jsonError("Failed to delete problem.", 500);
  }
}
