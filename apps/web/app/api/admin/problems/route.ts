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

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.response) return guard.response;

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

    const problem = await prisma.problem.create({
      data: {
        ...buildAdminProblemData(input),
        tags: { connect: tagIds.map((id) => ({ id })) },
      },
      select: { id: true, slug: true, title: true },
    });

    return NextResponse.json(problem, {
      status: 201,
    });
  } catch (error) {
    if (isPrismaError(error, "P2002")) {
      return jsonError("A problem with that slug already exists.", 409);
    }
    console.error("Failed to create problem:", error);
    return jsonError("Failed to create problem.", 500);
  }
}
