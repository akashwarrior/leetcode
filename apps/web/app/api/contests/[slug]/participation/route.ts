import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/guards";
import { jsonError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

type Context = RouteContext<"/api/contests/[slug]/participation">;

/** Registers (PUT) or unregisters (DELETE) the user before the round starts. */
async function updateRegistration(context: Context, register: boolean) {
  const authResult = await requireSession();
  if (authResult.response) return authResult.response;
  const userId = authResult.session.user.id;

  const limited = await rateLimit("contest-participation", userId, 20, 60);
  if (limited) return limited;

  const { slug } = await context.params;

  try {
    return await prisma.$transaction(async (tx) => {
      const [contest] = await tx.$queryRaw<{ id: string; startTime: Date }[]>`
        SELECT id, "startTime" FROM "Contest"
        WHERE slug = ${slug} AND NOT "isHidden" FOR SHARE
      `;
      if (!contest) return jsonError("Contest not found.", 404);
      if (new Date() >= contest.startTime) {
        return jsonError("Registration closed when the round started.", 409);
      }

      const where = { userId, contestId: contest.id };
      if (register) {
        await tx.contestParticipation.createMany({
          data: [where],
          skipDuplicates: true,
        });
      } else {
        await tx.contestParticipation.deleteMany({ where });
        await tx.notification.deleteMany({
          where: { id: `reminder:${userId}:${contest.id}`, userId },
        });
      }
      return new NextResponse(null, { status: 204 });
    });
  } catch (error) {
    console.error("Failed to update contest registration:", error);
    return jsonError("Failed to update contest registration.", 500);
  }
}

export const PUT = (_request: Request, context: Context) =>
  updateRegistration(context, true);

export const DELETE = (_request: Request, context: Context) =>
  updateRegistration(context, false);
