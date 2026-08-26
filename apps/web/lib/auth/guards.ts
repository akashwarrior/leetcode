import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { NextResponse } from "next/server";
import { auth, type Session } from "@/lib/auth";
import { jsonError } from "@/lib/http";

export const getServerSession = cache(async (): Promise<Session | null> => {
  return auth.api.getSession({ headers: await headers() });
});

type SessionGuardResult =
  | { session: Session; response?: never }
  | { session?: never; response: NextResponse };

export async function requireSession(): Promise<SessionGuardResult> {
  const session = await getServerSession();
  if (!session?.user) {
    return { response: jsonError("Authentication required.", 401) };
  }
  return { session };
}

export async function requireAdmin(): Promise<SessionGuardResult> {
  const authResult = await requireSession();
  if (authResult.response) return authResult;
  if (authResult.session.user.role !== "ADMIN") {
    return { response: jsonError("Admin access required.", 403) };
  }
  return authResult;
}

export async function requireAdminPage(): Promise<Session> {
  const session = await getServerSession();
  if (!session?.user) {
    redirect("/sign-in");
  }
  if (session.user.role !== "ADMIN") {
    notFound();
  }
  return session;
}
