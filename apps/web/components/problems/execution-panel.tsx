"use client";

import { WarningIcon } from "@phosphor-icons/react";
import { SUBMISSION_STATUS_LABELS } from "@/lib/executions/types";
import { formatMemory } from "@/lib/format";
import { cn } from "cn";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { useExecution } from "./execution-context";
import { SUBMISSION_STATUS_CONFIG } from "./submission-status";
import { TestcaseResults } from "./testcase-results";

export function ExecutionPanel() {
  const { result: execution, error: executionError } = useExecution();
  const status = execution?.status;

  if (!status || status === "QUEUED" || status === "RUNNING") {
    if (executionError) {
      return (
        <div className="p-4">
          <Alert variant="destructive">
            <WarningIcon />
            <AlertDescription>{executionError}</AlertDescription>
          </Alert>
        </div>
      );
    }

    return (
      <Empty className="h-full">
        <EmptyHeader>
          {status && (
            <EmptyMedia>
              <Spinner className="size-6" />
            </EmptyMedia>
          )}
          <EmptyDescription>
            {status
              ? `${SUBMISSION_STATUS_LABELS[status]}…`
              : "Run or submit to see results."}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const config = SUBMISSION_STATUS_CONFIG[status];
  const VerdictIcon = config.icon;
  const isAccepted = status === "ACCEPTED";

  return (
    <div className="flex flex-col gap-3 overflow-y-auto p-4 pb-6">
      <div
        className={cn(
          "flex items-center gap-3 rounded-lg border p-4",
          config.border,
          config.bg,
        )}
      >
        <VerdictIcon
          size={20}
          weight="fill"
          className={cn(config.color, "shrink-0")}
        />
        <div className="min-w-0 flex-1">
          <p
            className={cn("text-sm font-semibold tracking-tight", config.color)}
          >
            {SUBMISSION_STATUS_LABELS[status]}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isAccepted
              ? "All test cases passed."
              : execution.testCases.length > 0
                ? "Review the failed cases below."
                : "Execution did not complete successfully."}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border bg-border">
        {[
          {
            label: "Passed",
            value: `${execution.passedTestCases}/${execution.totalTestCases}`,
          },
          {
            label: "Runtime",
            value: execution.timeInMs != null ? `${execution.timeInMs}ms` : "—",
          },
          {
            label: "Memory",
            value:
              execution.memoryInKb != null
                ? formatMemory(execution.memoryInKb)
                : "—",
          },
        ].map((item) => (
          <div
            key={item.label}
            className="flex flex-col gap-1 bg-card px-3 py-2.5"
          >
            <span className="text-xs text-muted-foreground">{item.label}</span>
            <span className="font-mono text-sm tabular-nums">{item.value}</span>
          </div>
        ))}
      </div>

      {execution.errorMessage && (
        <Alert variant="destructive">
          <WarningIcon />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            <pre className="max-h-64 w-full overflow-y-auto font-mono text-xs leading-relaxed whitespace-pre-wrap">
              {execution.errorMessage}
            </pre>
          </AlertDescription>
        </Alert>
      )}

      {execution.testCases.length > 0 && (
        <TestcaseResults testCases={execution.testCases} />
      )}
    </div>
  );
}
