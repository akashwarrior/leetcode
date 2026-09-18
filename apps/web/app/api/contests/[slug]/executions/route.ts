import { createRun } from "@/lib/executions/routes";

export async function POST(
  request: Request,
  { params }: RouteContext<"/api/contests/[slug]/executions">,
) {
  return createRun(request, (await params).slug);
}
