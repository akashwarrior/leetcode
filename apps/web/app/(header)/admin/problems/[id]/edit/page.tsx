import { notFound } from "next/navigation";
import { PageSummary, PageTitle } from "@/components/shared/page-heading";
import { requireAdminPage } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { getEnabledLanguages, parseStarterCodes } from "@/lib/problems/queries";
import { problemSignatureSchema } from "@/lib/problems/schema";
import {
  ProblemForm,
  type ProblemFormInitial,
} from "@/components/admin/problem-form";

const DEFAULT_SIGNATURE: ProblemFormInitial["signature"] = {
  entrypoint: "solve",
  returnType: "int_array",
  judgeMode: "exact",
  parameters: [{ name: "nums", type: "int_array" }],
};

export default async function EditProblemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;

  const [problem, languages, tags] = await Promise.all([
    prisma.problem.findUnique({
      where: { id },
      select: {
        id: true,
        slug: true,
        title: true,
        difficulty: true,
        isHidden: true,
        timeLimitMs: true,
        memoryLimitKb: true,
        markdown: true,
        hints: true,
        signature: true,
        testCases: true,
        starterCodes: true,
        tags: { select: { name: true } },
      },
    }),
    getEnabledLanguages(),
    prisma.tag.findMany({
      orderBy: { name: "asc" },
      select: { name: true },
      take: 100,
    }),
  ]);

  if (!problem) {
    notFound();
  }

  const parsedSignature = problemSignatureSchema.safeParse(problem.signature);
  const rawTestCases = Array.isArray(problem.testCases)
    ? (problem.testCases as unknown[])
    : [];
  const testCases = rawTestCases
    .filter(
      (
        testCase,
      ): testCase is {
        input: Record<string, unknown>;
        expected: unknown;
        hidden?: boolean;
      } =>
        typeof testCase === "object" &&
        testCase !== null &&
        "input" in testCase &&
        "expected" in testCase,
    )
    .map((testCase) => ({
      input: testCase.input,
      expected: testCase.expected,
      hidden: Boolean(testCase.hidden),
    }));

  const initial: ProblemFormInitial = {
    slug: problem.slug,
    title: problem.title,
    difficulty: problem.difficulty,
    isHidden: problem.isHidden,
    timeLimitMs: problem.timeLimitMs,
    memoryLimitKb: problem.memoryLimitKb,
    markdown: problem.markdown,
    hints: problem.hints,
    tags: problem.tags.map((tag) => tag.name),
    signature: parsedSignature.success
      ? parsedSignature.data
      : DEFAULT_SIGNATURE,
    testCases:
      testCases.length > 0
        ? testCases
        : [{ input: {}, expected: null, hidden: true }],
    starterCodes: parseStarterCodes(problem.starterCodes),
  };

  return (
    <div>
      <div className="mb-8">
        <PageTitle>Edit problem</PageTitle>
        <PageSummary className="font-mono text-sm">{problem.slug}</PageSummary>
      </div>

      <ProblemForm
        mode="edit"
        problemId={problem.id}
        languages={languages}
        tagSuggestions={tags.map((tag) => tag.name)}
        initial={initial}
      />
    </div>
  );
}
