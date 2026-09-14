import { notFound } from "next/navigation";
import { PageSummary, PageTitle } from "@/components/shared/page-heading";
import { requireAdminPage } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import {
  ContestForm,
  type ContestFormInitial,
} from "@/components/admin/contest-form";

export default async function EditContestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;

  const [contest, problems] = await Promise.all([
    prisma.contest.findUnique({
      where: { id },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        startTime: true,
        endTime: true,
        isHidden: true,
        problems: {
          orderBy: { order: "asc" },
          select: { problemId: true, order: true, points: true },
        },
      },
    }),
    prisma.problem.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true, slug: true },
    }),
  ]);

  if (!contest) {
    notFound();
  }

  const initial: ContestFormInitial = {
    slug: contest.slug,
    title: contest.title,
    description: contest.description,
    startTime: contest.startTime.toISOString(),
    endTime: contest.endTime.toISOString(),
    isHidden: contest.isHidden,
    problems: contest.problems.map((entry) => ({
      problemId: entry.problemId,
      order: entry.order,
      points: entry.points,
    })),
  };

  return (
    <div>
      <div className="mb-8">
        <PageTitle>Edit contest</PageTitle>
        <PageSummary className="font-mono text-sm">{contest.slug}</PageSummary>
      </div>

      <ContestForm
        mode="edit"
        contestId={contest.id}
        problems={problems}
        initial={initial}
      />
    </div>
  );
}
