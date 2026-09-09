import { brandName } from "@/lib/brand";
import { prisma, type Difficulty, type ProblemStatus } from "@/lib/db";
import { hashPassword } from "better-auth/crypto";

const DIFFICULTIES: Difficulty[] = ["EASY", "MEDIUM", "HARD"];

const TAGS = [
  "Array",
  "Hash Table",
  "Dynamic Programming",
  "String",
  "Math",
  "Tree",
  "Graph",
  "Sliding Window",
  "Two Pointers",
  "Binary Search",
] as const;

const SLUGS = [
  "two-sum-variant-1",
  "two-sum-variant-2",
  "two-sum-variant-3",
  "two-sum-variant-4",
  "two-sum-variant-5",
] as const;

const LANGUAGES = [
  { id: "javascript", name: "JavaScript", extension: "js" },
  { id: "cpp", name: "C++", extension: "cpp" },
  { id: "python", name: "Python", extension: "py" },
] as const;

const CONTEST_COUNT = 5;
const PROBLEMS_PER_CONTEST = 4;
const ACTIVITY_DAYS = 180;

const JS_STARTER_CODE = `/**
 * @param {number[]} nums
 * @param {number} target
 * @return {number[]}
 */
function twoSum(nums, target) {
  // Write your code here
}
`;

const CPP_STARTER_CODE = `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        // Write your code here
    }
};
`;

const PYTHON_STARTER_CODE = `class Solution:
    def twoSum(self, nums: list[int], target: int) -> list[int]:
        # Write your code here
        pass
`;

const SIGNATURE = {
  entrypoint: "twoSum",
  returnType: "int_array",
  // The two indices may be returned in either order.
  judgeMode: "unordered",
  parameters: [
    { name: "nums", type: "int_array" },
    { name: "target", type: "int" },
  ],
} as const;

const TEST_CASES = [
  {
    input: { nums: [2, 7, 11, 15], target: 9 },
    expected: [0, 1],
    hidden: false,
  },
  {
    input: { nums: [3, 2, 4], target: 6 },
    expected: [1, 2],
    hidden: false,
  },
  {
    input: { nums: [3, 3], target: 6 },
    expected: [0, 1],
    hidden: false,
  },
  {
    input: { nums: [-1, -2, -3, -4, -5], target: -8 },
    expected: [2, 4],
    hidden: true,
  },
  {
    input: { nums: [0, 4, 3, 0], target: 0 },
    expected: [0, 3],
    hidden: true,
  },
] as const;

function utcMidnight(daysFromToday = 0): Date {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + daysFromToday);
  return date;
}

function problemMarkdown(index: number) {
  return `# Two Sum Variant ${index}

Given an array of integers \`nums\` and an integer \`target\`, return indices of the two numbers such that they add up to \`target\`.

You may assume that each input has exactly one solution, and you may not use the same element twice.

## Example

\`\`\`text
Input: nums = [2,7,11,15], target = 9
Output: [0,1]
\`\`\`

## Constraints

- 2 <= nums.length <= 10^4
- -10^9 <= nums[i] <= 10^9
- -10^9 <= target <= 10^9
`;
}

async function seedLanguages() {
  await prisma.language.createMany({
    data: LANGUAGES.map((language) => ({
      ...language,
      isEnabled: true,
    })),
  });
}

async function seedTags() {
  await prisma.tag.createMany({
    data: TAGS.map((name) => ({ name })),
  });

  return prisma.tag.findMany({
    select: { id: true, name: true },
  });
}

async function seedProblems(tags: { id: string; name: string }[]) {
  const problems: { id: string; slug: string }[] = [];

  for (let i = 0; i < SLUGS.length; i += 1) {
    const index = i + 1;
    const slug = SLUGS[i]!;
    const totalSubmissions = index * 137;
    const totalAccepted = Math.floor(totalSubmissions * (0.42 + i * 0.07));

    const problem = await prisma.problem.create({
      data: {
        slug,
        title: `Two Sum Variant ${index}`,
        difficulty: DIFFICULTIES[i % DIFFICULTIES.length]!,
        isHidden: false,
        timeLimitMs: 2000,
        memoryLimitKb: 262_144,
        totalSubmissions,
        totalAccepted,
        markdown: problemMarkdown(index),
        hints: ["Use a hash map.", "Store complements as you scan."],
        signature: SIGNATURE,
        testCases: TEST_CASES,
        starterCodes: [
          { languageId: "javascript", code: JS_STARTER_CODE },
          { languageId: "cpp", code: CPP_STARTER_CODE },
          { languageId: "python", code: PYTHON_STARTER_CODE },
        ],
        // Only the first problem is the "daily" challenge. Assigning future
        // dailyDate values to the rest breaks getDailyProblem(today) lookups
        // and creates confusion, so leave the rest null.
        dailyDate: i === 0 ? utcMidnight(0) : null,
        tags: {
          connect: tags
            .filter((_, tagIndex) => (tagIndex + i) % 3 === 0)
            .map((tag) => ({ id: tag.id })),
        },
      },
      select: { id: true, slug: true },
    });

    problems.push(problem);
  }

  return problems;
}

async function seedContests(problemIds: string[]) {
  for (let i = 0; i < CONTEST_COUNT; i++) {
    const startTime = new Date();
    startTime.setUTCMinutes(0, 0, 0);
    startTime.setUTCDate(startTime.getUTCDate() + i);
    startTime.setUTCHours(15);

    const endTime = new Date(startTime);
    endTime.setUTCMinutes(endTime.getUTCMinutes() + 90);

    const contest = await prisma.contest.create({
      data: {
        slug: `contest-${i}`,
        title: `Weekly Contest ${i + 1}`,
        description: `Weekly ranked contest ${i + 1}: ${PROBLEMS_PER_CONTEST} algorithmic problems in 90 minutes.`,
        startTime,
        endTime,
        isHidden: false,
      },
      select: { id: true },
    });

    const selectedProblems = Array.from(
      { length: Math.min(PROBLEMS_PER_CONTEST, problemIds.length) },
      (_, index) => problemIds[(i + index) % problemIds.length]!,
    );

    await prisma.contestProblem.createMany({
      data: selectedProblems.map((problemId, index) => ({
        contestId: contest.id,
        problemId,
        order: index + 1,
        points: (index + 1) * 3,
      })),
    });
  }
}

async function seedDemoUser(problemIds: string[]) {
  const userId = "seed-demo-user";
  const activity = Array.from({ length: ACTIVITY_DAYS }, (_, index) => {
    const dayOffset = ACTIVITY_DAYS - 1 - index;
    const weekday = index % 7;
    const recentBoost = index > 130 ? 2 : index > 90 ? 1 : 0;
    const base = weekday < 5 ? 1 : 0;
    const submissionCount = Math.min(
      4,
      base + recentBoost + (index % 4 === 0 ? 1 : 0),
    );

    return {
      userId,
      date: utcMidnight(-dayOffset),
      submissionCount,
    };
  }).filter((entry) => entry.submissionCount > 0);

  const demoEmail = "demo@bitwise.test";
  const demoPassword = process.env.SEED_DEMO_PASSWORD ?? "demo12345";
  const user = {
    id: await seedCredentialUser({
      id: userId,
      name: "Demo User",
      email: demoEmail,
      username: "demo_user",
      role: "USER",
      password: demoPassword,
    }),
  };

  console.log(
    `Demo sign-in: ${demoEmail}${process.env.SEED_DEMO_PASSWORD ? "" : ` (password: ${demoPassword})`}.`,
  );

  await prisma.user.update({
    where: { id: user.id },
    data: {
      globalRank: 1,
      rating: 1675,
    },
  });

  const userProblems: {
    userId: string;
    problemId: string;
    status: ProblemStatus;
  }[] = problemIds.map((problemId, index) => ({
    userId: user.id,
    problemId,
    status: index % 2 === 0 ? "SOLVED" : "ATTEMPTED",
  }));

  await prisma.userProblem.createMany({ data: userProblems });

  await prisma.activity.createMany({ data: activity });

  return user.id;
}

/**
 * Creates a user with a working email/password sign-in. Credential accounts
 * live in the `account` table with providerId "credential" and accountId set
 * to the user id — mirroring what better-auth's sign-up flow writes.
 */
async function seedCredentialUser({
  id,
  name,
  email,
  username,
  role,
  password,
}: {
  id: string;
  name: string;
  email: string;
  username: string;
  role: "ADMIN" | "USER";
  password: string;
}) {
  const user = await prisma.user.create({
    data: {
      id,
      name,
      email,
      username,
      role,
      emailVerified: true,
      updatedAt: new Date(),
    },
    select: { id: true },
  });

  await prisma.account.create({
    data: {
      id: `${id}-credential`,
      accountId: user.id,
      providerId: "credential",
      password: await hashPassword(password),
      userId: user.id,
      updatedAt: new Date(),
    },
  });

  return user.id;
}

async function seedAdminUser() {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@bitwise.test";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "admin12345";

  const adminId = await seedCredentialUser({
    id: "seed-admin-user",
    name: `${brandName} Admin`,
    email,
    username: "admin",
    role: "ADMIN",
    password,
  });

  console.log(
    `Seeded admin ${email}${process.env.SEED_ADMIN_PASSWORD ? "" : ` (password: ${password})`}.`,
  );
  return adminId;
}

async function clearDatabase() {
  await prisma.verification.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.userProblem.deleteMany();
  await prisma.submission.deleteMany();
  await prisma.contestProblem.deleteMany();
  await prisma.contest.deleteMany();
  await prisma.problem.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.language.deleteMany();
  await prisma.user.deleteMany();
}

function isLocalDatabase(url: string) {
  try {
    const { hostname } = new URL(url);
    return hostname === "localhost" || hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

async function main() {
  // Destructive seed: refuse to wipe a non-local database unless explicitly
  // confirmed, and never fall back to the default passwords there.
  if (!isLocalDatabase(process.env.DATABASE_URL ?? "")) {
    if (process.env.ALLOW_SEED_WIPE !== "true") {
      throw new Error(
        "Refusing to seed: this wipes all application data on a non-local database. Set ALLOW_SEED_WIPE=true to confirm.",
      );
    }
    for (const name of ["SEED_ADMIN_PASSWORD", "SEED_DEMO_PASSWORD"]) {
      if ((process.env[name] ?? "").length < 8) {
        throw new Error(
          `Refusing to seed a non-local database with a default password: set ${name} (8+ characters).`,
        );
      }
    }
  }

  console.log("Clearing database...");
  await clearDatabase();

  console.log("Seeding languages...");
  await seedLanguages();

  console.log("Seeding tags...");
  const tags = await seedTags();

  console.log(`Seeding ${SLUGS.length} problems...`);
  const problems = await seedProblems(tags);

  const problemIds = problems.map((p) => p.id);

  console.log(`Seeding ${CONTEST_COUNT} contests...`);
  await seedContests(problemIds);

  console.log("Seeding admin and demo users...");
  await seedAdminUser();
  await seedDemoUser(problemIds);

  console.log(
    `Seeded ${problems.length} problems, ${CONTEST_COUNT} contests, admin, and demo user progress.`,
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
