import { NextResponse } from "next/server";
import type { z } from "zod";

export function jsonError(
  error: string,
  status: number,
  headers?: HeadersInit,
) {
  return NextResponse.json({ error }, { status, headers });
}

function formatZodError(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid request payload.";
  const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
  return `${path}${issue.message}`;
}

export async function parseJsonBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<
  | { data: z.infer<T>; response?: never }
  | { data?: never; response: NextResponse }
> {
  let raw: unknown;
  try {
    raw = JSON.parse(await request.text(), (key, value) => {
      if (
        key.includes("\0") ||
        (typeof value === "string" && value.includes("\0"))
      )
        throw new Error("Invalid text");
      return value;
    });
  } catch {
    return { response: jsonError("Invalid JSON body.", 400) };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { response: jsonError(formatZodError(parsed.error), 400) };
  }

  return { data: parsed.data };
}

export function parsePagination(
  searchParams: URLSearchParams,
  options: { defaultLimit?: number; maxLimit?: number } = {},
) {
  const defaultLimit = options.defaultLimit ?? 30;
  const maxLimit = options.maxLimit ?? 100;

  const rawOffset = Number(searchParams.get("offset") ?? "0");
  const rawLimit = Number(searchParams.get("limit") ?? String(defaultLimit));

  const offset =
    Number.isInteger(rawOffset) && rawOffset >= 0 && rawOffset <= 2_147_483_647
      ? rawOffset
      : 0;
  const limit =
    Number.isInteger(rawLimit) && rawLimit > 0
      ? Math.min(rawLimit, maxLimit)
      : defaultLimit;

  return { offset, limit };
}
