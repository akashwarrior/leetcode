import { requireAdminPage } from "@/lib/auth/guards";
import { PageSummary, PageTitle } from "@/components/shared/page-heading";
import { prisma } from "@/lib/db";
import { getEnabledLanguages } from "@/lib/problems/queries";
import { ProblemForm } from "@/components/admin/problem-form";

export default async function NewProblemPage() {
  await requireAdminPage();
  const [languages, tags] = await Promise.all([
    getEnabledLanguages(),
    prisma.tag.findMany({
      orderBy: { name: "asc" },
      select: { name: true },
      take: 100,
    }),
  ]);

  return (
    <div>
      <div className="mb-8">
        <PageTitle>New problem</PageTitle>
        <PageSummary>
          Every test case is validated against the signature on save.
        </PageSummary>
      </div>

      <ProblemForm
        mode="create"
        languages={languages}
        tagSuggestions={tags.map((tag) => tag.name)}
      />
    </div>
  );
}
