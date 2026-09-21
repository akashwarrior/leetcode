"use client";

import { useState } from "react";
import { useAtom } from "jotai";
import {
  ArrowCounterClockwiseIcon,
  TerminalWindowIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import type { PublicTestCase } from "@/lib/problems/queries";
import { testcaseDraftsAtom } from "@/lib/stores/editor-preferences";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useExecution } from "./execution-context";

const cell =
  "grid h-9 min-w-9 place-items-center rounded-sm border bg-card px-1.75 font-[550]";

const preBlock =
  "min-h-9 w-full max-w-full overflow-x-auto rounded-md border bg-muted/30 px-3 py-2 font-mono text-[13px] leading-relaxed break-all whitespace-pre-wrap";

function stringifyInput(input: Record<string, unknown>) {
  return (
    "{\n" +
    Object.entries(input)
      .map(
        ([name, value]) =>
          `  ${JSON.stringify(name)}: ${JSON.stringify(value)}`,
      )
      .join(",\n") +
    "\n}"
  );
}

// Use a diagram only when it can show every parameter without truncation.
function caseValues(text: string): Record<string, number | number[]> | null {
  if (text.length > 600) return null;
  try {
    const input = JSON.parse(text);
    if (!input || typeof input !== "object" || Array.isArray(input))
      return null;
    const values = Object.values(input);
    const small = (n: unknown) =>
      typeof n === "number" && Number.isFinite(n) && String(n).length <= 6;
    const fits =
      values.length <= 4 &&
      values.some(Array.isArray) &&
      values.every((value) =>
        Array.isArray(value)
          ? value.length > 0 && value.length <= 12 && value.every(small)
          : small(value),
      );
    return fits ? input : null;
  } catch {
    return null;
  }
}

function CaseValues({ input }: { input: Record<string, number | number[]> }) {
  return (
    <dl className="flex flex-wrap items-start gap-x-8 gap-y-4 py-1.5 font-mono text-[13px]">
      {Object.entries(input).map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="mb-2 wrap-anywhere">{label}</dt>
          <dd className="flex flex-wrap gap-1.5">
            {Array.isArray(value) ? (
              value.map((n, i) => (
                <span key={i} className="group">
                  <b
                    className={cn(
                      cell,
                      "group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground",
                    )}
                  >
                    {n}
                  </b>
                  <small className="mt-1.5 block text-center text-muted-foreground">
                    <span className="sr-only">Index </span>
                    {i}
                  </small>
                </span>
              ))
            ) : (
              <b
                className={cn(
                  cell,
                  "border-primary bg-primary text-primary-foreground",
                )}
              >
                {value}
              </b>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Editable view of public test cases backed by Jotai's persisted testcase
 * drafts atom. Running a case sends its JSON input as a one-off custom run.
 */
export function TestcaseEditor({ testCases }: { testCases: PublicTestCase[] }) {
  const [allDrafts, setAllDrafts] = useAtom(testcaseDraftsAtom);
  const { draftScope, run, pending } = useExecution();

  const [showJson, setShowJson] = useState(false);
  const edits = allDrafts[draftScope] ?? {};

  function updateProblemEdits(
    updater: (current: Record<string, string>) => Record<string, string>,
  ) {
    setAllDrafts((current) => {
      const nextForProblem = updater(current[draftScope] ?? {});
      const next = { ...current };
      if (Object.keys(nextForProblem).length === 0) {
        delete next[draftScope];
      } else {
        next[draftScope] = nextForProblem;
      }
      return next;
    });
  }

  if (testCases.length === 0) {
    return (
      <Empty className="h-full">
        <EmptyHeader>
          <EmptyDescription>
            No public test cases are available.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const hasEdits = Object.keys(edits).length > 0;

  function handleRun(index: number) {
    const key = String(index);
    const text = edits[key] ?? stringifyInput(testCases[index]!.input);
    let parsed: unknown;

    try {
      parsed = JSON.parse(text);
    } catch {
      toast.error("Case input must be valid JSON.");
      return;
    }

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      toast.error("Case input must be a JSON object of parameter names.");
      return;
    }

    run(parsed as Record<string, unknown>);
  }

  function resetCase(index: number) {
    const key = String(index);
    updateProblemEdits((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  return (
    <Tabs
      defaultValue="0"
      className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pt-3 pb-6"
    >
      <div className="flex items-center justify-between gap-2">
        <TabsList className={cn(testCases.length === 1 && "hidden")}>
          {testCases.map((_, index) => (
            <TabsTrigger
              key={`editor-trigger-${index}`}
              value={String(index)}
              className="px-3 data-active:bg-foreground data-active:text-background dark:data-active:bg-foreground dark:data-active:text-background"
            >
              Case {index + 1}
            </TabsTrigger>
          ))}
        </TabsList>

        {hasEdits && (
          <Button
            size="xs"
            variant="ghost"
            onClick={() => updateProblemEdits(() => ({}))}
          >
            <ArrowCounterClockwiseIcon />
            Reset all
          </Button>
        )}
      </div>

      {testCases.map((testCase, index) => {
        const key = String(index);
        const value = edits[key] ?? stringifyInput(testCase.input);
        const edited = edits[key] !== undefined;
        const input = caseValues(value);
        const visual = input && !showJson;

        return (
          <TabsContent
            value={key}
            key={`editor-case-${index}`}
            className="flex flex-col gap-3"
          >
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-y-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {visual ? "Input" : "Input (JSON)"}
                </span>
                <div className="flex items-center gap-1">
                  {input && (
                    <Button
                      size="xs"
                      variant="link"
                      onClick={() => setShowJson(!showJson)}
                    >
                      {showJson ? "View values" : "Edit JSON"}
                    </Button>
                  )}
                  {edited && (
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => resetCase(index)}
                    >
                      <ArrowCounterClockwiseIcon />
                      Reset
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={Boolean(pending)}
                    onClick={() => handleRun(index)}
                  >
                    {pending === "run" ? (
                      <Spinner />
                    ) : (
                      <TerminalWindowIcon weight="bold" />
                    )}
                    Run case
                  </Button>
                </div>
              </div>
              {visual ? (
                <CaseValues input={input} />
              ) : (
                <Textarea
                  aria-label={`Case ${index + 1} input`}
                  value={value}
                  onChange={(event) =>
                    updateProblemEdits((current) => ({
                      ...current,
                      [key]: event.target.value,
                    }))
                  }
                  spellCheck={false}
                  rows={Math.min(10, Math.max(3, value.split("\n").length))}
                  className="font-mono text-[13px] leading-relaxed"
                />
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                {edited
                  ? "Expected output for original input"
                  : "Expected output"}
              </span>
              <pre className={preBlock}>
                {JSON.stringify(testCase.expectedAnswer, null, 0)}
              </pre>
            </div>
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
