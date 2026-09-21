import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { practiceProblemWhere } from "@/lib/problems/availability";
import {
  SolveWorkspace,
  workspaceProblemSelect,
} from "@/components/problems/solve-workspace";

export default async function ProblemPage({
  params,
}: PageProps<"/problems/[slug]">) {
  const { slug } = await params;
  const problem = await prisma.problem.findFirst({
    where: { slug, ...practiceProblemWhere() },
    select: workspaceProblemSelect,
  });
  if (!problem) notFound();

  return <SolveWorkspace problem={problem} />;
}
