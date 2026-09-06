import "dotenv/config";
import { prisma } from "@/lib/db";
import { ensureDailyProblem } from "@/lib/problems/daily";

/**
 * Picks today's daily problem (a no-op when one is already set). The web app
 * also does this lazily, so cron is optional.
 * Intended for cron, e.g. `0 0 * * * pnpm rotate-daily`.
 */
async function main() {
  const problem = await ensureDailyProblem();

  if (!problem) {
    console.error(
      "No public problems available to feature as the daily problem.",
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `Daily problem for ${new Date().toISOString().slice(0, 10)}: ${problem.title} (${problem.slug}, ${problem.difficulty})`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
