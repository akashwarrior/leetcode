import { getServerSession } from "@/lib/auth/guards";
import { getTopRatedUsers, listPublicContests } from "@/lib/contests/queries";
import { finalizePendingContests } from "@/lib/contests/rating";
import { prisma } from "@/lib/db";
import { countProblems, getUserActivity } from "@/lib/users/queries";
import { ContestList } from "@/components/contests/contest-list";

async function getMyStats(userId: string) {
  const [user, solved, { streak }] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        username: true,
        globalRank: true,
        rating: true,
        _count: {
          select: {
            contestParticipations: { where: { contest: { isHidden: false } } },
          },
        },
      },
    }),
    countProblems(userId),
    getUserActivity(userId),
  ]);
  if (!user) return null;

  return {
    username: user.username,
    globalRank: user.globalRank,
    rating: user.rating,
    streak,
    solvedTotal: solved.total,
    attended: user._count.contestParticipations,
  };
}

export default async function ContestsPage() {
  const [session] = await Promise.all([
    getServerSession(),
    finalizePendingContests().catch((error) => {
      console.error("Failed to finalize pending contests:", error);
    }),
  ]);
  const userId = session?.user.id;

  const [contests, topUsers, myStats] = await Promise.all([
    listPublicContests(userId),
    getTopRatedUsers(),
    userId ? getMyStats(userId) : null,
  ]);

  return (
    <ContestList
      contests={contests}
      topUsers={topUsers}
      myStats={myStats}
      initialNow={new Date().toISOString()}
    />
  );
}
