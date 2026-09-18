import { createRun } from "@/lib/executions/routes";

export async function POST(request: Request) {
  return createRun(request);
}
