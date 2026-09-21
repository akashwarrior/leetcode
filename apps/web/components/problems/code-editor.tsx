"use client";

import { CodeIcon, CheckIcon } from "@phosphor-icons/react";
import { useAtomValue } from "jotai";
import { useTheme } from "next-themes";
import MonacoEditor from "@monaco-editor/react";
import {
  editorFontSizeAtom,
  editorThemeAtom,
} from "@/lib/stores/editor-preferences";
import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";
import { useExecution } from "./execution-context";

function CodeEditorSkeleton() {
  return (
    <div className="flex h-full w-full flex-col gap-2 p-4" aria-hidden="true">
      {Array.from({ length: 12 }).map((_, index) => (
        <Skeleton
          key={index}
          className="h-3"
          style={{
            width: `${[90, 70, 80, 55, 75, 60, 85, 40, 70, 65, 50, 30][index]}%`,
          }}
        />
      ))}
    </div>
  );
}

export type CodeEditorLanguage = {
  id: string;
  name: string;
  extension: string;
  starterCode: string;
};

export function CodeEditor({
  className,
  headerClassName,
}: {
  className?: string;
  headerClassName?: string;
}) {
  const { language, sourceCode, saveCode } = useExecution();
  const fontSize = useAtomValue(editorFontSizeAtom);
  const editorTheme = useAtomValue(editorThemeAtom);
  const { resolvedTheme } = useTheme();

  const theme = editorTheme === "system" ? resolvedTheme : editorTheme;
  const edited = language && sourceCode !== language.starterCode;
  return (
    <div
      className={cn("flex h-full flex-col overflow-hidden bg-card", className)}
    >
      <div
        className={cn(
          "flex h-12 shrink-0 items-center gap-2 border-b px-6 text-sm font-medium",
          headerClassName,
        )}
      >
        <CodeIcon size={18} weight="bold" className="text-primary" />
        solution.
        {language?.extension ?? "txt"}
        {edited && (
          <span className="ml-auto flex items-center gap-1 font-sans text-xs font-normal text-muted-foreground">
            <CheckIcon size={14} /> Local draft
          </span>
        )}
      </div>
      <div className="min-h-0 flex-1 [&_.monaco-editor]:tracking-normal">
        <MonacoEditor
          key={language?.id}
          value={sourceCode}
          loading={<CodeEditorSkeleton />}
          onChange={(value) => saveCode(value ?? "")}
          language={language?.id}
          theme={theme === "dark" ? "vs-dark" : "vs"}
          options={{
            automaticLayout: true,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            cursorSmoothCaretAnimation: "off",
            fontSize,
            fontFamily: "var(--font-mono), monospace",
            lineHeight: Math.round(fontSize * 1.75),
            lineNumbersMinChars: 3,
            padding: { top: 18, bottom: 12 },
            wordBasedSuggestions: "off",
            renderLineHighlight: "line",
            folding: false,
            lineNumbers: "on",
            lineDecorationsWidth: 20,
          }}
        />
      </div>
    </div>
  );
}
