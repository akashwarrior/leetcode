import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/guards";
import { jsonError, parsePagination } from "@/lib/http";
import { listPublicProblems, parseDifficulty } from "@/lib/problems/queries";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { offset, limit } = parsePagination(searchParams, {
      defaultLimit: 30,
      maxLimit: 100,
    });

    const rawDifficulty = searchParams.get("difficulty")?.trim();
    const difficulty = parseDifficulty(rawDifficulty);
    if (rawDifficulty && !difficulty) {
      return jsonError("Invalid difficulty filter.", 400);
    }

    const tags = searchParams
      .get("tags")
      ?.split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const search = searchParams.get("q")?.trim() || undefined;

    const session = await getServerSession();
    const page = await listPublicProblems({
      offset,
      limit,
      difficulty,
      tags,
      search,
      userId: session?.user?.id,
    });

    return NextResponse.json(page);
  } catch (error) {
    console.error("Failed to list problems:", error);
    return jsonError("Failed to load problems.", 500);
  }
}
