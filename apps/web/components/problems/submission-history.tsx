"use client";

import { useEffect } from "react";
import { useSetAtom } from "jotai";
import { CodeIcon, SwapIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { usePaginated } from "@/hooks/use-paginated";
import {
  isTerminalStatus,
  SUBMISSION_STATUS_LABELS,
  type SubmissionSummary,
} from "@/lib/executions/types";
import { formatMemory, timeAgo } from "@/lib/format";
import { mobileTabAtom } from "@/lib/stores/workspace";
import { cn } from "cn";
import { CopyButton } from "@/components/shared/copy-button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useExecution } from "./execution-context";
import { SUBMISSION_STATUS_CONFIG } from "./submission-status";

export function SubmissionHistory({ problemId }: { problemId: string }) {
  const { apiBase, draftScope, result, languages, setLanguageId, saveCode } =
    useExecution();
  const {
    items: submissions,
    error,
    isLoading,
    isLoadingMore,
    hasMore,
    loadMore,
    mutate,
  } = usePaginated<SubmissionSummary>(
    `${apiBase}/submissions?${new URLSearchParams({ problemId })}`,
    10,
    { scope: draftScope },
  );

  const verdict =
    result?.type === "SUBMIT" && isTerminalStatus(result.status)
      ? result.id
      : null;
  useEffect(() => {
    if (verdict) void mutate();
  }, [verdict, mutate]);

  const setMobileTab = useSetAtom(mobileTabAtom);

  function loadInEditor({ sourceCode, languageId }: SubmissionSummary) {
    if (!languages.some((language) => language.id === languageId)) {
      toast.error("This language is no longer available.");
      return;
    }
    saveCode(sourceCode, languageId);
    setLanguageId(languageId);
    setMobileTab("editor");
    toast.success("Code loaded into editor");
  }

  if (isLoading) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Spinner />
          </EmptyMedia>
          <EmptyDescription>Loading submissions…</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (error && submissions.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyDescription>Unable to load submissions.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onClick={() => void mutate()}>
            Retry
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  if (submissions.length === 0) {
    return (
      <Empty className="h-full">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CodeIcon />
          </EmptyMedia>
          <EmptyTitle>No submissions yet</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <Accordion className="rounded-none border-0">
      {submissions.map((sub) => {
        const config = SUBMISSION_STATUS_CONFIG[sub.status];
        const StatusIcon = config.icon;
        const spinning = sub.status === "RUNNING" || sub.status === "QUEUED";

        return (
          <AccordionItem key={sub.id} value={sub.id}>
            <AccordionTrigger className="items-center gap-4 px-4 hover:no-underline">
              <div className={cn("flex items-center gap-2", config.color)}>
                <StatusIcon
                  size={14}
                  weight="bold"
                  className={spinning ? "animate-spin" : ""}
                />
                <span className="line-clamp-1 text-xs font-medium">
                  {SUBMISSION_STATUS_LABELS[sub.status]}
                </span>
              </div>

              <Separator orientation="vertical" />

              <span className="text-xs text-muted-foreground">
                {sub.language.name}
              </span>

              <div className="ml-auto line-clamp-1 flex items-center gap-3 text-xs text-muted-foreground">
                {sub.timeInMs !== null && (
                  <span className="truncate tabular-nums">
                    {sub.timeInMs}ms
                  </span>
                )}
                {sub.memoryInKb !== null && (
                  <span className="truncate tabular-nums">
                    {formatMemory(sub.memoryInKb)}
                  </span>
                )}
              </div>

              <span className="line-clamp-1 text-[11px] tabular-nums text-muted-foreground">
                {timeAgo(sub.createdAt)}
              </span>
            </AccordionTrigger>

            <AccordionContent className="border-t px-4 pt-3">
              <div className="flex items-center gap-2">
                <p className="text-[13px] font-medium text-muted-foreground">
                  Code
                </p>
                <CopyButton
                  variant="outline"
                  value={sub.sourceCode}
                  className="ml-auto"
                  onClick={(e) => e.stopPropagation()}
                />
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        size="icon-sm"
                        variant="outline"
                        aria-label="Load in Editor"
                        onClick={(e) => {
                          e.stopPropagation();
                          loadInEditor(sub);
                        }}
                      />
                    }
                  >
                    <SwapIcon />
                  </TooltipTrigger>
                  <TooltipContent>Load in Editor</TooltipContent>
                </Tooltip>
              </div>

              <pre className="mt-2 max-h-80 overflow-auto font-mono text-xs leading-snug break-words whitespace-pre-wrap">
                {sub.sourceCode}
              </pre>

              {sub.errorMessage && (
                <Alert variant="destructive" className="mt-3">
                  <AlertTitle>Error output</AlertTitle>
                  <AlertDescription>
                    <pre className="w-full overflow-auto font-mono text-xs whitespace-pre-wrap">
                      {sub.errorMessage}
                    </pre>
                  </AlertDescription>
                </Alert>
              )}
            </AccordionContent>
          </AccordionItem>
        );
      })}

      {hasMore && (
        <div className="flex items-center justify-center py-4">
          <Button
            variant="outline"
            onClick={() => void loadMore()}
            disabled={isLoadingMore}
          >
            {isLoadingMore && <Spinner />}
            {isLoadingMore ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-center gap-2 py-4">
          <p className="text-xs text-muted-foreground">
            Could not load more submissions.
          </p>
          <Button variant="link" size="sm" onClick={() => void mutate()}>
            Retry
          </Button>
        </div>
      )}
    </Accordion>
  );
}
