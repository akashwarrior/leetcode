"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { useAtom, useSetAtom } from "jotai";
import useSWR from "swr";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { isTerminalStatus, type ExecutionResult } from "@/lib/executions/types";
import { openResultTabAtom } from "@/lib/stores/workspace";
import { codeDraftKey, codeDraftsAtom } from "@/lib/stores/editor-preferences";
import type { CodeEditorLanguage } from "./code-editor";
const POLL_INTERVAL_MS = 1000;
const MAX_POLL_DURATION_MS = 10 * 60_000;
const MAX_POLL_ERRORS = 4;

type Pending = "run" | "submit" | null;

type Execution = {
  result: ExecutionResult | null;
  error: string | null;
  pending: Pending;
  run: (customInput?: Record<string, unknown>) => void;
  submit: () => void;
  apiBase: string;
  draftScope: string;
  languages: CodeEditorLanguage[];
  language: CodeEditorLanguage | undefined;
  setLanguageId: (id: string) => void;
  sourceCode: string;
  saveCode: (value: string, languageId?: string) => void;
};

const ExecutionContext = createContext<Execution | null>(null);

/**
 * Owns the single execution polling loop for a problem workspace so the header
 * Run/Submit actions, testcase editor, and result panel stay synchronized.
 */
export function ExecutionProvider({
  problemId,
  draftScope,
  languages,
  contest,
  children,
}: {
  problemId: string;
  draftScope: string;
  languages: CodeEditorLanguage[];
  contest?: { slug: string; endTime: string };
  children: ReactNode;
}) {
  const router = useRouter();
  const [selectedId, setLanguageId] = useState(languages[0]?.id);
  const language =
    languages.find((item) => item.id === selectedId) ?? languages[0];
  const languageId = language?.id ?? "";
  const [drafts, setDrafts] = useAtom(codeDraftsAtom);
  const sourceCode =
    drafts[codeDraftKey(draftScope, languageId)] ?? language?.starterCode ?? "";

  function saveCode(value: string, id = languageId) {
    const key = codeDraftKey(draftScope, id);
    setDrafts((current) => ({ ...current, [key]: value }));
  }

  const openResultTab = useSetAtom(openResultTabAtom);

  const [executionId, setExecutionId] = useState<string | null>(null);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);

  const apiBase = contest
    ? `/api/contests/${encodeURIComponent(contest.slug)}`
    : "/api";
  function stop(message?: string) {
    if (message) setError(message);
    setPending(null);
    setExecutionId(null);
  }

  useSWR<ExecutionResult>(
    executionId ? `/api/executions/${executionId}` : null,
    apiFetch,
    {
      refreshInterval: (latest) =>
        latest && isTerminalStatus(latest.status) ? 0 : POLL_INTERVAL_MS,
      revalidateOnFocus: false,
      onSuccess: (data) => {
        setResult(data);
        if (!isTerminalStatus(data.status)) return;
        stop();
        if (data.type === "SUBMIT" && contest) router.refresh();
      },
      onErrorRetry: (_error, _key, _config, revalidate, { retryCount }) => {
        if (retryCount >= MAX_POLL_ERRORS) {
          stop("Failed to fetch execution result.");
          return;
        }
        setTimeout(() => revalidate({ retryCount }), POLL_INTERVAL_MS);
      },
    },
  );

  useEffect(() => {
    if (!executionId) return;
    const timer = setTimeout(() => {
      setError("Execution timed out while waiting for the judge.");
      setPending(null);
      setExecutionId(null);
    }, MAX_POLL_DURATION_MS);
    return () => clearTimeout(timer);
  }, [executionId]);

  async function execute(
    kind: "run" | "submit",
    customInput?: Record<string, unknown>,
  ) {
    if (pending) return;
    if (contest && Date.now() >= new Date(contest.endTime).getTime()) {
      toast.error("This round has ended.");
      return;
    }
    if (!sourceCode.trim()) {
      toast.error("Please write some code first.");
      return;
    }

    openResultTab();
    setPending(kind);
    setError(null);
    setResult(null);

    try {
      const execution = await apiFetch<ExecutionResult>(
        `${apiBase}/${kind === "run" ? "executions" : "submissions"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            problemId,
            languageId,
            sourceCode,
            ...(customInput && { customInput }),
          }),
        },
      );
      setResult(execution);
      setExecutionId(execution.id);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : kind === "run"
            ? "Failed to run code."
            : "Failed to submit code.";
      toast.error(message);
      stop(message);
    }
  }

  return (
    <ExecutionContext.Provider
      value={{
        result,
        error,
        pending,
        run: (customInput) => void execute("run", customInput),
        submit: () => void execute("submit"),
        apiBase,
        draftScope,
        languages,
        language,
        setLanguageId,
        sourceCode,
        saveCode,
      }}
    >
      {children}
    </ExecutionContext.Provider>
  );
}

export function useExecution() {
  const context = useContext(ExecutionContext);
  if (!context) {
    throw new Error("useExecution must be used within an ExecutionProvider");
  }
  return context;
}
