import { createSubmission, listSubmissions } from "@/lib/executions/routes";

type Context = RouteContext<"/api/contests/[slug]/submissions">;

export async function GET(request: Request, { params }: Context) {
  return listSubmissions(request, (await params).slug);
}

export async function POST(request: Request, { params }: Context) {
  return createSubmission(request, (await params).slug);
}
