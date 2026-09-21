import type { RoundInfo } from "@/components/contests/round-bar";
import { getServerSession } from "@/lib/auth/guards";
import { Provider } from "jotai";
import type { Prisma } from "@/lib/db";
import {
  extractPublicTestCases,
  getEnabledLanguages,
  parseStarterCodes,
} from "@/lib/problems/queries";
import type { CodeEditorLanguage } from "./code-editor";
import { ExecutionProvider } from "./execution-context";
import { ProblemHeader } from "./problem-header";
import { ProblemWorkspace } from "./problem-workspace";

export const workspaceProblemSelect = {
  id: true,
  title: true,
  difficulty: true,
  isHidden: true,
  timeLimitMs: true,
  memoryLimitKb: true,
  totalSubmissions: true,
  totalAccepted: true,
  markdown: true,
  hints: true,
  testCases: true,
  starterCodes: true,
  tags: { select: { id: true, name: true } },
} satisfies Prisma.ProblemSelect;

export async function SolveWorkspace({
  problem,
  round,
}: {
  problem: Prisma.ProblemGetPayload<{ select: typeof workspaceProblemSelect }>;
  round?: RoundInfo;
}) {
  const contest = round && { slug: round.slug, endTime: round.endTime };
  const [enabledLanguages, session] = await Promise.all([
    getEnabledLanguages(),
    getServerSession(),
  ]);
  const draftScope = `${session?.user.id ?? "guest"}:${round ? `contest:${round.slug}` : "practice"}:${problem.id}`;
  const starterCodes = parseStarterCodes(problem.starterCodes);
  const languageById = new Map(enabledLanguages.map((l) => [l.id, l]));

  const editorLanguages: CodeEditorLanguage[] = starterCodes.flatMap((code) => {
    const language = languageById.get(code.languageId);
    return language ? [{ ...language, starterCode: code.code }] : [];
  });

  const initialTestCases = extractPublicTestCases(problem.testCases);

  const workspaceProblem = {
    id: problem.id,
    title: problem.title,
    difficulty: problem.difficulty,
    timeLimitMs: problem.timeLimitMs,
    memoryLimitKb: problem.memoryLimitKb,
    totalSubmissions: problem.totalSubmissions,
    totalAccepted: problem.totalAccepted,
    markdown: problem.markdown,
    hints: problem.hints,
    tags: problem.tags,
  };

  return (
    <Provider key={draftScope}>
      <ExecutionProvider
        problemId={problem.id}
        contest={contest}
        languages={editorLanguages}
        draftScope={draftScope}
      >
        <div
          className={
            round
              ? "grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-muted"
              : "flex h-dvh w-full flex-col overflow-hidden bg-card"
          }
        >
          <ProblemHeader round={round} title={problem.title} />
          <ProblemWorkspace
            problem={workspaceProblem}
            initialTestCases={initialTestCases}
            contest={Boolean(round)}
          />
        </div>
      </ExecutionProvider>
    </Provider>
  );
}
