import { getServerSession } from "@/lib/auth/guards";
import {
  getPracticeTopics,
  listPublicProblems,
  parseDifficulty,
} from "@/lib/problems/queries";
import { ProblemList } from "@/components/problems/problem-list";

function parseTags(raw?: string | string[]): string[] {
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return list
    .flatMap((entry) => entry.split(","))
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0 && tag.length <= 64)
    .slice(0, 10);
}

export default async function ProblemsPage({
  searchParams,
}: {
  searchParams: Promise<{
    tags?: string | string[];
    difficulty?: string | string[];
    q?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const tags = parseTags(params.tags);
  const rawDifficulty = Array.isArray(params.difficulty)
    ? params.difficulty[0]
    : params.difficulty;
  const difficulty = parseDifficulty(rawDifficulty);
  const rawSearch = Array.isArray(params.q) ? params.q[0] : params.q;
  const search = rawSearch?.trim() || undefined;

  const session = await getServerSession();
  const [initialPage, allTags] = await Promise.all([
    listPublicProblems({
      offset: 0,
      limit: 30,
      difficulty,
      tags: tags.length > 0 ? tags : undefined,
      search,
      userId: session?.user.id,
    }),
    getPracticeTopics(),
  ]);

  return (
    <ProblemList
      userId={session?.user.id}
      allTags={allTags}
      initialPage={initialPage}
      initialFilters={{
        difficulty,
        tags: tags.length > 0 ? tags : undefined,
        search,
      }}
    />
  );
}
