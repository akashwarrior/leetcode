import { createSubmission, listSubmissions } from "@/lib/executions/routes";

export async function GET(request: Request) {
  return listSubmissions(request);
}

export async function POST(request: Request) {
  return createSubmission(request);
}
