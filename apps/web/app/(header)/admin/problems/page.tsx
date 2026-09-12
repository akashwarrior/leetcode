import Link from "next/link";
import { PencilSimpleIcon, PlusIcon } from "@phosphor-icons/react/ssr";
import { requireAdminPage } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { AdminDeleteButton } from "@/components/admin/delete-button";
import { DifficultyBadge } from "@/components/shared/difficulty-badge";
import { PageSummary, PageTitle } from "@/components/shared/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";

export default async function AdminProblemsPage() {
  await requireAdminPage();
  const todayKey = new Date().toISOString().slice(0, 10);
  const problems = await prisma.problem.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      slug: true,
      title: true,
      difficulty: true,
      isHidden: true,
      dailyDate: true,
      tags: { select: { name: true } },
      _count: { select: { submissions: true } },
    },
  });

  return (
    <div>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <PageTitle>Problems</PageTitle>
          <PageSummary>
            {problems.length} problem{problems.length === 1 ? "" : "s"} total
          </PageSummary>
        </div>
        <Button
          size="lg"
          nativeButton={false}
          render={<Link href="/admin/problems/new" />}
        >
          <PlusIcon data-icon="inline-start" />
          New problem
        </Button>
      </div>

      {problems.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyDescription>
              No problems yet. Create your first one.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ItemGroup className="gap-0 divide-y border-y">
          {problems.map((problem) => (
            <Item key={problem.id} className="flex-wrap rounded-none px-0 py-5">
              <ItemContent className="min-w-0">
                <ItemTitle className="flex-wrap">
                  <Link
                    href={`/problems/${problem.slug}`}
                    prefetch={false}
                    className="max-w-full truncate text-base hover:underline hover:underline-offset-4"
                  >
                    {problem.title}
                  </Link>
                  <DifficultyBadge difficulty={problem.difficulty} />
                  {problem.isHidden && (
                    <Badge variant="secondary">Hidden</Badge>
                  )}
                  {problem.dailyDate?.toISOString().slice(0, 10) ===
                    todayKey && (
                    <Badge variant="outline" className="text-warning">
                      Daily
                    </Badge>
                  )}
                </ItemTitle>
                <ItemDescription className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="font-mono wrap-anywhere">
                    {problem.slug}
                  </span>
                  <span>
                    {problem._count.submissions} submission
                    {problem._count.submissions === 1 ? "" : "s"}
                  </span>
                  {problem.tags.length > 0 && (
                    <span>{problem.tags.map((t) => t.name).join(", ")}</span>
                  )}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={<Link href={`/admin/problems/${problem.id}/edit`} />}
                >
                  <PencilSimpleIcon data-icon="inline-start" />
                  Edit
                </Button>
                <AdminDeleteButton
                  url={`/api/admin/problems/${problem.id}`}
                  label={`"${problem.title}"`}
                  confirmMessage={`Delete "${problem.title}"? Its ${problem._count.submissions} submissions and progress data will be removed too.`}
                />
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}
    </div>
  );
}
