import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getRedis } from "@/lib/redis";

export async function GET() {
  const checks: { database: "ok" | "error"; redis: "ok" | "error" } = {
    database: "ok",
    redis: "ok",
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    console.error("Health check database failure:", error);
    checks.database = "error";
  }

  try {
    const redis = await getRedis();
    await redis.ping();
  } catch (error) {
    console.error("Health check redis failure:", error);
    checks.redis = "error";
  }

  const healthy = checks.database === "ok" && checks.redis === "ok";

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      checks,
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
