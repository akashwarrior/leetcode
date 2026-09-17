import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/guards";
import { jsonError } from "@/lib/http";

/** Marks one of the user's notifications as read. */
export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await requireSession();
  if (authResult.response) return authResult.response;
  const { id } = await params;

  try {
    const { count } = await prisma.notification.updateMany({
      where: { id, userId: authResult.session.user.id },
      data: { read: true },
    });
    if (count === 0) return jsonError("Notification not found.", 404);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Failed to update notification:", error);
    return jsonError("Failed to update notification.", 500);
  }
}
