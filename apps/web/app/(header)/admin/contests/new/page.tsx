import { requireAdminPage } from "@/lib/auth/guards";
import { PageSummary, PageTitle } from "@/components/shared/page-heading";
import { prisma } from "@/lib/db";
import { ContestForm } from "@/components/admin/contest-form";

export default async function NewContestPage() {
  await requireAdminPage();
  const problems = await prisma.problem.findMany({
    orderBy: { title: "asc" },
    select: { id: true, title: true, slug: true },
  });

  return (
    <div>
      <div className="mb-8">
        <PageTitle>New contest</PageTitle>
        <PageSummary>
          Schedule a round and attach problems with scoring.
        </PageSummary>
      </div>

      <ContestForm mode="create" problems={problems} />
    </div>
  );
}
