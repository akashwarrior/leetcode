import { z } from "zod";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const contestProblemSchema = z.object({
  problemId: z.string().trim().min(1),
  order: z.number().int().min(1).max(20),
  points: z.number().int().min(0).max(10_000),
});

export const adminContestSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(SLUG_REGEX, "Slug must be lowercase kebab-case"),
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().max(4000).nullable().optional(),
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
    isHidden: z.boolean().default(true),
    problems: z.array(contestProblemSchema).max(20).default([]),
  })
  .superRefine((contest, ctx) => {
    if (new Date(contest.endTime) <= new Date(contest.startTime)) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time must be after start time",
      });
    }

    const problemIds = new Set<string>();
    const orders = new Set<number>();

    for (const [index, entry] of contest.problems.entries()) {
      if (problemIds.has(entry.problemId)) {
        ctx.addIssue({
          code: "custom",
          path: ["problems", index, "problemId"],
          message: "Duplicate problem in contest",
        });
      }
      problemIds.add(entry.problemId);

      if (orders.has(entry.order)) {
        ctx.addIssue({
          code: "custom",
          path: ["problems", index, "order"],
          message: `Duplicate problem order ${entry.order}`,
        });
      }
      orders.add(entry.order);
    }
  });

export type AdminContestInput = z.infer<typeof adminContestSchema>;
