import { notFound } from "next/navigation";
import { getServerSession } from "@/lib/auth/guards";
import { getPublicContestBySlug } from "@/lib/contests/queries";
import { finalizeContestRatings } from "@/lib/contests/rating";
import { getContestStatus } from "@/lib/contests/status";
import { ContestDetail } from "@/components/contests/contest-detail";

export default async function ContestDetailPage({
  params,
}: PageProps<"/contests/[slug]">) {
  const now = new Date();
  const { slug } = await params;
  const session = await getServerSession();
  const contest = await getPublicContestBySlug(slug, session?.user.id);
  if (!contest) notFound();

  const status = getContestStatus(contest.startTime, contest.endTime, now);
  if (status === "COMPLETED" && !contest.ratingFinalized) {
    await finalizeContestRatings(contest.id).catch((error) => {
      console.error("Failed to finalize contest ratings:", error);
    });
  }

  const canViewProblems =
    status === "COMPLETED" || (status === "LIVE" && contest.isRegistered);
  const { problems, standings, ...rest } = contest;

  return (
    <ContestDetail
      contest={{
        ...rest,
        problemCount: problems.length,
        problems: canViewProblems ? problems : [],
        leaderboard: status === "UPCOMING" ? [] : standings,
      }}
      canViewProblems={canViewProblems}
      initialNow={now.toISOString()}
    />
  );
}
