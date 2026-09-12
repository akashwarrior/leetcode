"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { JUDGE_TYPES, type JudgeType } from "@/lib/problems/schema";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormActions, FormSection } from "./form-section";

type Parameter = { name: string; type: JudgeType };

type TestCaseDraft = {
  inputText: string;
  expectedText: string;
  hidden: boolean;
};

export type ProblemFormInitial = {
  slug: string;
  title: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  isHidden: boolean;
  timeLimitMs: number;
  memoryLimitKb: number;
  markdown: string;
  hints: string[];
  tags: string[];
  signature: {
    entrypoint: string;
    returnType: JudgeType;
    judgeMode: "exact" | "unordered";
    parameters: Parameter[];
  };
  testCases: {
    input: Record<string, unknown>;
    expected: unknown;
    hidden: boolean;
  }[];
  starterCodes: { languageId: string; code: string }[];
};

const DIFFICULTY_ITEMS = [
  { value: "EASY", label: "Easy" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HARD", label: "Hard" },
];
const JUDGE_MODE_ITEMS = [
  { value: "exact", label: "Exact order" },
  { value: "unordered", label: "Any order" },
];

function parseJsonField(text: string, label: string) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${label} must be valid JSON.`);
  }
}

export function ProblemForm({
  mode,
  problemId,
  languages,
  tagSuggestions,
  initial,
}: {
  mode: "create" | "edit";
  problemId?: string;
  languages: { id: string; name: string }[];
  tagSuggestions: string[];
  initial?: ProblemFormInitial;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  const [difficulty, setDifficulty] = useState<"EASY" | "MEDIUM" | "HARD">(
    initial?.difficulty ?? "EASY",
  );
  const [isHidden, setIsHidden] = useState(initial?.isHidden ?? true);
  const [returnType, setReturnType] = useState<JudgeType>(
    initial?.signature.returnType ?? "int_array",
  );
  const [judgeMode, setJudgeMode] = useState<"exact" | "unordered">(
    initial?.signature.judgeMode ?? "exact",
  );
  const [parameters, setParameters] = useState<Parameter[]>(
    initial?.signature.parameters ?? [{ name: "nums", type: "int_array" }],
  );

  const [testCases, setTestCases] = useState<TestCaseDraft[]>(
    initial?.testCases.map((testCase) => ({
      inputText: JSON.stringify(testCase.input, null, 2),
      expectedText: JSON.stringify(testCase.expected, null, 2),
      hidden: testCase.hidden,
    })) ?? [
      {
        inputText: JSON.stringify({ nums: [2, 7, 11, 15] }, null, 2),
        expectedText: JSON.stringify([0, 1], null, 2),
        hidden: false,
      },
    ],
  );

  const initialStarterByLang = new Map(
    (initial?.starterCodes ?? []).map((entry) => [
      entry.languageId,
      entry.code,
    ]),
  );

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSaving(true);

    try {
      if (parameters.length === 0) {
        throw new Error("Add at least one parameter.");
      }
      if (parameters.some((parameter) => !parameter.name.trim())) {
        throw new Error("Every parameter needs a name.");
      }
      if (testCases.length === 0) {
        throw new Error("Add at least one test case.");
      }

      const payload = {
        slug: String(formData.get("slug") ?? "").trim(),
        title: String(formData.get("title") ?? "").trim(),
        difficulty,
        isHidden,
        timeLimitMs: Number(formData.get("timeLimitMs")),
        memoryLimitKb: Number(formData.get("memoryLimitKb")),
        markdown: String(formData.get("markdown") ?? ""),
        hints: String(formData.get("hints") ?? "")
          .split("\n")
          .map((hint) => hint.trim())
          .filter(Boolean),
        tags: String(formData.get("tags") ?? "")
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        signature: {
          entrypoint: String(formData.get("entrypoint") ?? "").trim(),
          returnType,
          judgeMode,
          parameters: parameters.map((parameter) => ({
            name: parameter.name.trim(),
            type: parameter.type,
          })),
        },
        testCases: testCases.map((testCase, index) => {
          const input = parseJsonField(
            testCase.inputText,
            `Case ${index + 1} input`,
          );
          if (
            typeof input !== "object" ||
            input === null ||
            Array.isArray(input)
          ) {
            throw new Error(
              `Case ${index + 1} input must be a JSON object keyed by parameter names.`,
            );
          }
          return {
            input,
            expected: parseJsonField(
              testCase.expectedText,
              `Case ${index + 1} expected output`,
            ),
            hidden: testCase.hidden,
          };
        }),
        starterCodes: languages
          .map((language) => ({
            languageId: language.id,
            code: String(formData.get(`starter-${language.id}`) ?? ""),
          }))
          .filter((starter) => starter.code.trim().length > 0),
      };

      if (payload.starterCodes.length === 0) {
        throw new Error("Provide starter code for at least one language.");
      }
      if (
        !Number.isFinite(payload.timeLimitMs) ||
        !Number.isFinite(payload.memoryLimitKb)
      ) {
        throw new Error("Time and memory limits must be numbers.");
      }

      await apiFetch(
        mode === "create"
          ? "/api/admin/problems"
          : `/api/admin/problems/${problemId}`,
        {
          method: mode === "create" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      toast.success(mode === "create" ? "Problem created" : "Problem updated");
      router.push("/admin/problems");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save problem",
      );
    } finally {
      setSaving(false);
    }
  }

  const updateParameter = (index: number, patch: Partial<Parameter>) =>
    setParameters((current) =>
      current.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)),
    );
  const updateTestCase = (index: number, patch: Partial<TestCaseDraft>) =>
    setTestCases((current) =>
      current.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)),
    );

  return (
    <form onSubmit={handleSubmit}>
      <FieldGroup className="gap-0">
        <FormSection index={1} title="Basics">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="problem-title">Title</FieldLabel>
              <Input
                id="problem-title"
                name="title"
                defaultValue={initial?.title ?? ""}
                placeholder="Two Sum"
                required
                disabled={saving}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="problem-slug">Slug</FieldLabel>
              <Input
                id="problem-slug"
                name="slug"
                defaultValue={initial?.slug ?? ""}
                placeholder="two-sum"
                required
                disabled={saving}
                className="font-mono"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="problem-difficulty">Difficulty</FieldLabel>
              <Select
                items={DIFFICULTY_ITEMS}
                value={difficulty}
                onValueChange={(value) =>
                  setDifficulty(value as "EASY" | "MEDIUM" | "HARD")
                }
              >
                <SelectTrigger id="problem-difficulty" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DIFFICULTY_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="problem-time">Time limit (ms)</FieldLabel>
                <Input
                  id="problem-time"
                  name="timeLimitMs"
                  defaultValue={initial?.timeLimitMs ?? 2000}
                  type="number"
                  min={100}
                  max={10000}
                  required
                  disabled={saving}
                  className="font-mono"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="problem-memory">Memory (KB)</FieldLabel>
                <Input
                  id="problem-memory"
                  name="memoryLimitKb"
                  defaultValue={initial?.memoryLimitKb ?? 262144}
                  type="number"
                  min={16384}
                  max={1048576}
                  required
                  disabled={saving}
                  className="font-mono"
                />
              </Field>
            </div>
            <Field orientation="horizontal" className="sm:col-span-2">
              <Checkbox
                id="problem-hidden"
                checked={isHidden}
                onCheckedChange={(checked) => setIsHidden(Boolean(checked))}
                disabled={saving}
              />
              <FieldLabel htmlFor="problem-hidden" className="font-normal">
                Hidden from the public problem list
              </FieldLabel>
            </Field>
          </div>
        </FormSection>

        <FormSection index={2} title="Statement">
          <Field>
            <FieldLabel htmlFor="problem-markdown">Markdown</FieldLabel>
            <Textarea
              id="problem-markdown"
              name="markdown"
              defaultValue={initial?.markdown ?? ""}
              placeholder={"# Two Sum\n\nGiven an array of integers..."}
              rows={10}
              required
              disabled={saving}
              className="font-mono text-xs"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="problem-hints">Hints</FieldLabel>
            <Textarea
              id="problem-hints"
              name="hints"
              defaultValue={(initial?.hints ?? []).join("\n")}
              rows={3}
              disabled={saving}
            />
            <FieldDescription>One hint per line.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="problem-tags">Tags</FieldLabel>
            <Input
              id="problem-tags"
              name="tags"
              defaultValue={(initial?.tags ?? []).join(", ")}
              placeholder="Array, Hash Table"
              list="problem-tag-suggestions"
              disabled={saving}
            />
            <datalist id="problem-tag-suggestions">
              {tagSuggestions.map((tag) => (
                <option key={tag} value={tag} />
              ))}
            </datalist>
            <FieldDescription>
              Comma separated. New tags are created automatically.
            </FieldDescription>
          </Field>
        </FormSection>

        <FormSection index={3} title="Signature">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field>
              <FieldLabel htmlFor="problem-entrypoint">Entrypoint</FieldLabel>
              <Input
                id="problem-entrypoint"
                name="entrypoint"
                defaultValue={initial?.signature.entrypoint ?? ""}
                placeholder="twoSum"
                required
                disabled={saving}
                className="font-mono"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="problem-return">Return type</FieldLabel>
              <Select
                value={returnType}
                onValueChange={(value) => setReturnType(value as JudgeType)}
              >
                <SelectTrigger id="problem-return" className="w-full font-mono">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {JUDGE_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="problem-comparison">Comparison</FieldLabel>
              <Select
                items={JUDGE_MODE_ITEMS}
                value={judgeMode}
                onValueChange={(value) =>
                  setJudgeMode(value as "exact" | "unordered")
                }
              >
                <SelectTrigger id="problem-comparison" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {JUDGE_MODE_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <FieldSet className="gap-2">
            <FieldLegend variant="label">Parameters</FieldLegend>
            {parameters.map((parameter, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  aria-label={`Parameter ${index + 1} name`}
                  value={parameter.name}
                  onChange={(event) =>
                    updateParameter(index, { name: event.target.value })
                  }
                  placeholder="nums"
                  disabled={saving}
                  className="font-mono"
                />
                <Select
                  value={parameter.type}
                  onValueChange={(value) =>
                    updateParameter(index, { type: value as JudgeType })
                  }
                >
                  <SelectTrigger
                    aria-label={`Parameter ${index + 1} type`}
                    className="w-26 shrink-0 font-mono sm:w-44"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {JUDGE_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Remove parameter"
                  disabled={saving || parameters.length <= 1}
                  onClick={() =>
                    setParameters((current) =>
                      current.filter((_, i) => i !== index),
                    )
                  }
                >
                  <TrashIcon />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              disabled={saving || parameters.length >= 8}
              onClick={() =>
                setParameters((current) => [
                  ...current,
                  { name: "", type: "int" },
                ])
              }
              className="w-fit"
            >
              <PlusIcon data-icon="inline-start" /> Add parameter
            </Button>
          </FieldSet>
        </FormSection>

        <FormSection index={4} title="Test cases">
          {testCases.map((testCase, index) => (
            <FieldSet key={index} className="gap-3 rounded-lg border p-3.5">
              <div className="flex items-center justify-between gap-3">
                <FieldLegend variant="label" className="mb-0">
                  Case {index + 1}
                </FieldLegend>
                <div className="flex items-center gap-3">
                  <Field orientation="horizontal">
                    <Checkbox
                      id={`case-${index}-hidden`}
                      checked={testCase.hidden}
                      onCheckedChange={(checked) =>
                        updateTestCase(index, { hidden: Boolean(checked) })
                      }
                      disabled={saving}
                    />
                    <FieldLabel
                      htmlFor={`case-${index}-hidden`}
                      className="font-normal"
                    >
                      Hidden
                    </FieldLabel>
                  </Field>
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon-sm"
                    aria-label={`Remove case ${index + 1}`}
                    disabled={saving || testCases.length <= 1}
                    onClick={() =>
                      setTestCases((current) =>
                        current.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <TrashIcon />
                  </Button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor={`case-${index}-input`}>
                    Input (JSON object)
                  </FieldLabel>
                  <Textarea
                    id={`case-${index}-input`}
                    value={testCase.inputText}
                    onChange={(event) =>
                      updateTestCase(index, { inputText: event.target.value })
                    }
                    rows={5}
                    disabled={saving}
                    className="font-mono text-xs"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`case-${index}-expected`}>
                    Expected (JSON)
                  </FieldLabel>
                  <Textarea
                    id={`case-${index}-expected`}
                    value={testCase.expectedText}
                    onChange={(event) =>
                      updateTestCase(index, {
                        expectedText: event.target.value,
                      })
                    }
                    rows={5}
                    disabled={saving}
                    className="font-mono text-xs"
                  />
                </Field>
              </div>
            </FieldSet>
          ))}
          <Button
            type="button"
            variant="outline"
            disabled={saving || testCases.length >= 100}
            onClick={() =>
              setTestCases((current) => [
                ...current,
                { inputText: "{\n  \n}", expectedText: "null", hidden: true },
              ])
            }
            className="w-fit"
          >
            <PlusIcon data-icon="inline-start" /> Add test case
          </Button>
        </FormSection>

        <FormSection
          index={5}
          title="Starter code"
          description="Leave a language empty to disable it."
        >
          {languages.map((language) => (
            <Field key={language.id}>
              <FieldLabel htmlFor={`starter-${language.id}`}>
                {language.name}
              </FieldLabel>
              <Textarea
                id={`starter-${language.id}`}
                name={`starter-${language.id}`}
                defaultValue={initialStarterByLang.get(language.id) ?? ""}
                rows={6}
                disabled={saving}
                className="font-mono text-xs"
              />
            </Field>
          ))}
        </FormSection>
      </FieldGroup>

      <FormActions>
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={saving}
          onClick={() => router.push("/admin/problems")}
        >
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={saving}>
          {saving && <Spinner />}
          {mode === "create" ? "Create problem" : "Save changes"}
        </Button>
      </FormActions>
    </form>
  );
}
