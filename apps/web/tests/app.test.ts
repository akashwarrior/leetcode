import { test } from "node:test";
import assert from "node:assert/strict";
import { parseJsonBody, parsePagination } from "@/lib/http";
import { getContestStatus } from "@/lib/contests/status";
import { rankStandings } from "@/lib/contests/queries";
import { computeContestRatings } from "@/lib/contests/rating";
import { resolveCurrentStreak } from "@/lib/users/queries";
import { extractPublicTestCases } from "@/lib/problems/queries";
import {
  runRequestSchema,
  submissionRequestSchema,
} from "@/lib/executions/queue";
import { isTerminalStatus } from "@/lib/executions/types";

const run = { problemId: "p", languageId: "python", sourceCode: "pass" };

test("the end of a round is exclusive", () => {
  const start = new Date(1000);
  const end = new Date(2000);
  assert.equal(getContestStatus(start, end, 999), "UPCOMING");
  assert.equal(getContestStatus(start, end, 1000), "LIVE");
  assert.equal(getContestStatus(start, end, 1999), "LIVE");
  assert.equal(getContestStatus(start, end, 2000), "COMPLETED");
});

test("equal scores use penalties, and identical results tie", () => {
  const entry = { rating: 1500, score: 3, penalty: 30 };
  const ratings = computeContestRatings([
    { ...entry, userId: "a" },
    { ...entry, userId: "b" },
    { ...entry, penalty: 31, userId: "c" },
  ]);
  assert.deepEqual([...ratings.values()], [1508, 1508, 1484]);
});

test("pagination never accepts zero-length pages or overflowing offsets", () => {
  assert.deepEqual(
    parsePagination(new URLSearchParams("limit=0.5&offset=1e20")),
    { limit: 30, offset: 0 },
  );
  assert.deepEqual(parsePagination(new URLSearchParams("limit=200&offset=5")), {
    limit: 100,
    offset: 5,
  });
});

test("run limits match the worker's UTF-8 byte budgets", () => {
  assert.ok(
    runRequestSchema.safeParse({ ...run, sourceCode: "é".repeat(50_000) })
      .success,
  );
  assert.ok(
    !runRequestSchema.safeParse({ ...run, sourceCode: "é".repeat(50_001) })
      .success,
  );
  assert.ok(
    !runRequestSchema.safeParse({
      ...run,
      customInput: { x: "é".repeat(5000) },
    }).success,
  );
  assert.ok(
    !submissionRequestSchema.safeParse({ ...run, customInput: {} }).success,
  );
  assert.ok(isTerminalStatus("JUDGE_ERROR"));
});

test("reject invalid JSON and NULs before writing to Postgres", async () => {
  for (const body of [
    "{",
    JSON.stringify({ ...run, sourceCode: "bad\0code" }),
  ]) {
    const request = new Request("http://localhost", { method: "POST", body });
    assert.equal(
      (await parseJsonBody(request, runRequestSchema)).response?.status,
      400,
    );
  }
});

test("only public test cases reach the editor", () => {
  const cases = extractPublicTestCases([
    { input: { n: 1 }, expected: 2, hidden: false },
    { input: { n: 3 }, expected: 4, hidden: true },
  ]);
  assert.deepEqual(cases, [{ input: { n: 1 }, expectedAnswer: 2 }]);
});

test("streaks survive a UTC midnight and expire after a missed day", () => {
  const now = new Date("2026-12-01T00:05:00Z");
  const dates = Array.from(
    { length: 400 },
    (_, i) => new Date(now.getTime() - (i + 1) * 86_400_000),
  );
  assert.equal(resolveCurrentStreak(dates, now), 400);
  assert.equal(resolveCurrentStreak(dates.slice(1), now), 0);
});

test("the leaderboard skips ranks after a tie", () => {
  const standings = rankStandings(
    [10, 10, 20].map((penalty, i) => ({
      userId: String(i),
      score: 5,
      penalty,
      user: { username: String(i) },
    })),
    "1",
  );
  assert.deepEqual(
    standings.map((row) => row.rank),
    [1, 1, 3],
  );
  assert.deepEqual(
    standings.map((row) => row.isYou),
    [false, true, false],
  );
});
