import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "@/lib/auth/guards";
import { standingsQuery, rankStandings } from "@/lib/contests/queries";
import { prisma } from "@/lib/db";
import { liveContestProblemWhere } from "@/lib/problems/availability";
import { RoundBar, type RoundInfo } from "@/components/contests/round-bar";
import { ProblemDescription } from "@/components/problems/problem-workspace";
import {
  SolveWorkspace,
  workspaceProblemSelect,
} from "@/components/problems/solve-workspace";
import { ArrowUpRightIcon, FlagCheckeredIcon } from "@phosphor-icons/react/ssr";
import { Alert, AlertAction, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default async function ContestProblemPage({
  params,
}: PageProps<"/contests/[slug]/problems/[problemSlug]">) {
  const { slug, problemSlug } = await params;
  const session = await getServerSession();
  const userId = session?.user.id;
  const contest = await prisma.contest.findFirst({
    where: { slug, isHidden: false },
    select: {
      id: true,
      title: true,
      startTime: true,
      endTime: true,
      participations: {
        where: { userId: userId ?? "" },
        select: { score: true, penalty: true },
        take: 1,
      },
    },
  });
  const now = new Date();
  if (!contest || now < contest.startTime) notFound();
  const live = now < contest.endTime;
  const entry = contest.participations[0];
  if (live && (!userId || !entry)) notFound();

  const [problems, current, solved, standings, ahead] = await Promise.all([
    prisma.contestProblem.findMany({
      where: { contestId: contest.id },
      orderBy: { order: "asc" },
      select: {
        order: true,
        points: true,
        problem: { select: { id: true, slug: true, title: true } },
      },
    }),
    prisma.contestProblem.findFirst({
      where: { contestId: contest.id, problem: { slug: problemSlug } },
      select: {
        problem: {
          select: {
            ...workspaceProblemSelect,
            _count: {
              select: {
                contestProblems: { where: liveContestProblemWhere(now) },
              },
            },
          },
        },
      },
    }),
    entry && userId
      ? prisma.submission.findMany({
          where: { contestId: contest.id, userId, status: "ACCEPTED" },
          select: { problemId: true },
          distinct: ["problemId"],
        })
      : [],
    prisma.contestParticipation.findMany({
      where: { contestId: contest.id },
      ...standingsQuery,
    }),
    entry &&
      prisma.contestParticipation.count({
        where: {
          contestId: contest.id,
          OR: [
            { score: { gt: entry.score } },
            { score: entry.score, penalty: { lt: entry.penalty } },
          ],
        },
      }),
  ]);
  if (!current) notFound();

  const solvedIds = new Set(solved.map((row) => row.problemId));
  const round: RoundInfo = {
    slug,
    title: contest.title,
    startTime: contest.startTime.toISOString(),
    endTime: contest.endTime.toISOString(),
    initialNow: now.toISOString(),
    live,
    score: entry?.score,
    rank: ahead === undefined ? undefined : ahead + 1,
    standings: rankStandings(standings, userId),
    currentSlug: problemSlug,
    problems: problems.map(({ problem, order, points }) => ({
      slug: problem.slug,
      title: problem.title,
      order,
      points,
      solved: solvedIds.has(problem.id),
    })),
  };

  if (!live) {
    const { problem } = current;
    return (
      <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-muted">
        <RoundBar round={round} />
        <main className="overflow-auto px-3 pb-6">
          <Alert className="mx-auto mt-2 mb-3 max-w-210">
            <FlagCheckeredIcon />
            <AlertTitle>Contest scoring is closed.</AlertTitle>
            {!problem.isHidden && problem._count.contestProblems === 0 && (
              <AlertAction>
                <Button
                  size="sm"
                  variant="outline"
                  nativeButton={false}
                  render={<Link href={`/problems/${problemSlug}`} />}
                >
                  Practice problem
                  <ArrowUpRightIcon weight="bold" data-icon="inline-end" />
                </Button>
              </AlertAction>
            )}
          </Alert>
          <div className="mx-auto max-w-210 rounded-xl border bg-card">
            <ProblemDescription
              problem={{
                id: problem.id,
                title: problem.title,
                difficulty: problem.difficulty,
                timeLimitMs: problem.timeLimitMs,
                memoryLimitKb: problem.memoryLimitKb,
                totalSubmissions: problem.totalSubmissions,
                totalAccepted: problem.totalAccepted,
                markdown: problem.markdown,
                hints: problem.hints,
                tags: problem.tags,
              }}
            />
          </div>
        </main>
      </div>
    );
  }

  return <SolveWorkspace problem={current.problem} round={round} />;
}
