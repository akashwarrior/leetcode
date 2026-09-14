import Link from "next/link";
import { PencilSimpleIcon, PlusIcon } from "@phosphor-icons/react/ssr";
import { requireAdminPage } from "@/lib/auth/guards";
import { formatContestDateTime } from "@/lib/contests/status";
import { prisma } from "@/lib/db";
import { AdminDeleteButton } from "@/components/admin/delete-button";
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

export default async function AdminContestsPage() {
  await requireAdminPage();
  const contests = await prisma.contest.findMany({
    orderBy: { startTime: "desc" },
    select: {
      id: true,
      slug: true,
      title: true,
      startTime: true,
      endTime: true,
      isHidden: true,
      ratingFinalized: true,
      _count: {
        select: { problems: true, participations: true },
      },
    },
  });

  return (
    <div>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <PageTitle>Contests</PageTitle>
          <PageSummary>
            {contests.length} contest{contests.length === 1 ? "" : "s"} total
          </PageSummary>
        </div>
        <Button
          size="lg"
          nativeButton={false}
          render={<Link href="/admin/contests/new" />}
        >
          <PlusIcon data-icon="inline-start" />
          New contest
        </Button>
      </div>

      {contests.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyDescription>
              No contests yet. Schedule your first round.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ItemGroup className="gap-0 divide-y border-y">
          {contests.map((contest) => (
            <Item key={contest.id} className="flex-wrap rounded-none px-0 py-5">
              <ItemContent className="min-w-0">
                <ItemTitle className="flex-wrap">
                  <Link
                    href={`/contests/${contest.slug}`}
                    prefetch={false}
                    className="max-w-full truncate text-base hover:underline hover:underline-offset-4"
                  >
                    {contest.title}
                  </Link>
                  {contest.isHidden && (
                    <Badge variant="secondary">Hidden</Badge>
                  )}
                  {contest.ratingFinalized && (
                    <Badge variant="outline" className="text-success">
                      Rated
                    </Badge>
                  )}
                </ItemTitle>
                <ItemDescription className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="font-mono wrap-anywhere">
                    {contest.slug}
                  </span>
                  <span>
                    {formatContestDateTime(contest.startTime.toISOString())}
                  </span>
                  <span>
                    {contest._count.problems} problem
                    {contest._count.problems === 1 ? "" : "s"}
                  </span>
                  <span>
                    {contest._count.participations} participant
                    {contest._count.participations === 1 ? "" : "s"}
                  </span>
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={<Link href={`/admin/contests/${contest.id}/edit`} />}
                >
                  <PencilSimpleIcon data-icon="inline-start" />
                  Edit
                </Button>
                <AdminDeleteButton
                  url={`/api/admin/contests/${contest.id}`}
                  label={`"${contest.title}"`}
                  confirmMessage={`Delete "${contest.title}"? Participations and standings will be removed (submissions are kept and unlinked).`}
                />
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}
    </div>
  );
}
