import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { practiceProblemWhere } from "@/lib/problems/availability";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.BASE_URL ?? "http://localhost:3000";

  const [problems, contests] = await Promise.all([
    prisma.problem.findMany({
      where: practiceProblemWhere(),
      select: { slug: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.contest.findMany({
      where: { isHidden: false },
      select: { slug: true },
      orderBy: { startTime: "desc" },
    }),
  ]);

  return [
    { url: baseUrl, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/problems`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/contests`, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/sign-in`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/sign-up`, changeFrequency: "yearly", priority: 0.3 },
    ...problems.map((problem) => ({
      url: `${baseUrl}/problems/${problem.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...contests.map((contest) => ({
      url: `${baseUrl}/contests/${contest.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
