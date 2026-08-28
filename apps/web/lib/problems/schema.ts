import { z } from "zod";

export const JUDGE_TYPES = [
  "int",
  "long",
  "double",
  "boolean",
  "string",
  "int_array",
  "long_array",
  "double_array",
  "boolean_array",
  "string_array",
  "int_matrix",
  "long_matrix",
  "double_matrix",
  "boolean_matrix",
  "string_matrix",
] as const;

export type JudgeType = (typeof JUDGE_TYPES)[number];

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IDENTIFIER_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;
const INT32_MIN = -2_147_483_648;
const INT32_MAX = 2_147_483_647;

function matchesJudgeType(value: unknown, type: JudgeType): boolean {
  if (type.endsWith("_matrix")) {
    const elemType = `${type.slice(0, -"_matrix".length)}_array` as JudgeType;
    return (
      Array.isArray(value) &&
      value.every((row) => matchesJudgeType(row, elemType))
    );
  }
  if (type.endsWith("_array")) {
    const elemType = type.slice(0, -"_array".length) as JudgeType;
    return (
      Array.isArray(value) &&
      value.every((item) => matchesJudgeType(item, elemType))
    );
  }
  switch (type) {
    case "int":
      return (
        typeof value === "number" &&
        Number.isInteger(value) &&
        value >= INT32_MIN &&
        value <= INT32_MAX
      );
    case "long":
      return typeof value === "number" && Number.isSafeInteger(value);
    case "double":
      return typeof value === "number" && Number.isFinite(value);
    case "boolean":
      return typeof value === "boolean";
    case "string":
      return typeof value === "string";
    default:
      return false;
  }
}

const parameterSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(IDENTIFIER_REGEX, "Parameter name must be a valid identifier"),
  type: z.enum(JUDGE_TYPES),
});

export const problemSignatureSchema = z
  .object({
    entrypoint: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(IDENTIFIER_REGEX, "Entrypoint must be a valid identifier"),
    returnType: z.enum(JUDGE_TYPES),
    judgeMode: z.enum(["exact", "unordered"]).default("exact"),
    parameters: z.array(parameterSchema).min(1).max(8),
  })
  .superRefine((sig, ctx) => {
    const names = new Set<string>();
    for (const [index, param] of sig.parameters.entries()) {
      if (names.has(param.name)) {
        ctx.addIssue({
          code: "custom",
          path: ["parameters", index, "name"],
          message: `Duplicate parameter "${param.name}"`,
        });
      }
      names.add(param.name);
    }
  });

const testCaseSchema = z.object({
  input: z.record(z.string(), z.unknown()),
  expected: z.unknown(),
  hidden: z.boolean().default(false),
});

const starterCodeSchema = z.object({
  languageId: z.string().trim().min(1).max(32),
  code: z.string().min(1).max(20_000),
});

export const adminProblemSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .regex(SLUG_REGEX, "Slug must be lowercase kebab-case"),
    title: z.string().trim().min(2).max(160),
    difficulty: z.enum(["EASY", "MEDIUM", "HARD"]),
    isHidden: z.boolean().default(true),
    timeLimitMs: z.number().int().min(100).max(10_000).default(2000),
    memoryLimitKb: z.number().int().min(16_384).max(1_048_576).default(262_144),
    markdown: z.string().trim().min(1).max(100_000),
    hints: z.array(z.string().trim().min(1).max(1000)).max(10).default([]),
    tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
    signature: problemSignatureSchema,
    testCases: z.array(testCaseSchema).min(1).max(100),
    starterCodes: z.array(starterCodeSchema).min(1).max(10),
  })
  .superRefine((problem, ctx) => {
    const paramNames = problem.signature.parameters.map((p) => p.name);

    if (!problem.testCases.some((tc) => !tc.hidden)) {
      ctx.addIssue({
        code: "custom",
        path: ["testCases"],
        message: "At least one test case must be visible (not hidden)",
      });
    }

    for (const [index, tc] of problem.testCases.entries()) {
      for (const param of problem.signature.parameters) {
        if (!(param.name in tc.input)) {
          ctx.addIssue({
            code: "custom",
            path: ["testCases", index, "input"],
            message: `Test case ${index + 1} is missing parameter "${param.name}"`,
          });
        } else if (!matchesJudgeType(tc.input[param.name], param.type)) {
          ctx.addIssue({
            code: "custom",
            path: ["testCases", index, "input", param.name],
            message: `Test case ${index + 1} parameter "${param.name}" must match type ${param.type}`,
          });
        }
      }

      if (!matchesJudgeType(tc.expected, problem.signature.returnType)) {
        ctx.addIssue({
          code: "custom",
          path: ["testCases", index, "expected"],
          message: `Test case ${index + 1} expected output must match return type ${problem.signature.returnType}`,
        });
      }

      for (const key of Object.keys(tc.input)) {
        if (!paramNames.includes(key)) {
          ctx.addIssue({
            code: "custom",
            path: ["testCases", index, "input", key],
            message: `Test case ${index + 1} has unknown parameter "${key}"`,
          });
        }
      }
    }

    const langIds = new Set<string>();
    for (const [index, starter] of problem.starterCodes.entries()) {
      if (langIds.has(starter.languageId)) {
        ctx.addIssue({
          code: "custom",
          path: ["starterCodes", index, "languageId"],
          message: `Duplicate starter code for "${starter.languageId}"`,
        });
      }
      langIds.add(starter.languageId);
    }
  });

export type AdminProblemInput = z.infer<typeof adminProblemSchema>;
