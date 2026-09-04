import "dotenv/config";
import { prisma } from "@/lib/db";
import { finalizePendingContests } from "@/lib/contests/rating";

async function main() {
  const finalized = await finalizePendingContests();

  if (finalized.length === 0) {
    console.log("No contests need rating finalization.");
    return;
  }

  console.log(`Finalized ratings for ${finalized.length} contest(s):`);
  for (const id of finalized) {
    console.log(`  - ${id}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
