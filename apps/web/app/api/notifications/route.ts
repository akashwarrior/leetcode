import { NextResponse } from "next/server";
import { formatContestDateTime } from "@/lib/contests/status";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/guards";
import { jsonError } from "@/lib/http";

const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Generates "contest starts soon" notifications lazily for any registered
 * contest beginning within the next 24 hours that hasn't already produced one.
 */
async function ensureContestReminders(userId: string) {
  const now = new Date();
  const soon = new Date(now.getTime() + REMINDER_WINDOW_MS);

  const upcoming = await prisma.contestParticipation.findMany({
    where: {
      userId,
      contest: {
        isHidden: false,
        startTime: { gt: now, lte: soon },
      },
    },
    select: {
      contest: {
        select: { id: true, slug: true, title: true, startTime: true },
      },
    },
  });

  if (upcoming.length === 0) return;

  // Stable IDs also deduplicate concurrent requests from multiple tabs.
  const reminders = upcoming.map(({ contest }) => ({
    id: `reminder:${userId}:${contest.id}`,
    userId,
    type: "CONTEST_STARTING" as const,
    title: `${contest.title} starts soon`,
    body: `Your round starts at ${formatContestDateTime(contest.startTime)}.`,
    href: `/contests/${contest.slug}`,
  }));
  await prisma.notification.createMany({
    data: reminders,
    skipDuplicates: true,
  });
}

async function listUserNotifications(userId: string) {
  await ensureContestReminders(userId);

  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.notification.count({
      where: { userId, read: false },
    }),
  ]);

  return { items, unreadCount };
}

export async function GET() {
  const authResult = await requireSession();
  if (authResult.response) return authResult.response;

  try {
    const data = await listUserNotifications(authResult.session.user.id);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Failed to fetch notifications:", error);
    return jsonError("Failed to load notifications.", 500);
  }
}

/** Marks every notification as read. */
export async function PATCH() {
  const authResult = await requireSession();
  if (authResult.response) return authResult.response;

  try {
    const result = await prisma.notification.updateMany({
      where: { userId: authResult.session.user.id, read: false },
      data: { read: true },
    });
    return NextResponse.json({ updatedCount: result.count });
  } catch (error) {
    console.error("Failed to update notifications:", error);
    return jsonError("Failed to update notifications.", 500);
  }
}
