import { CheckCircleIcon, XCircleIcon } from "@phosphor-icons/react/ssr";
import type { ExecutionTestCase } from "@/lib/executions/types";
import { cn } from "cn";
import { CopyButton } from "@/components/shared/copy-button";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function stringifyValue(value: unknown) {
  if (typeof value === "object") return JSON.stringify(value, null, 0);
  return String(value);
}

function ValueBlock({ label, value }: { label: string; value: unknown }) {
  if (value === undefined) return null;

  const fields =
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? Object.entries(value)
      : null;

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <pre
        className={cn(
          "group relative min-h-9 w-full max-w-full overflow-x-auto rounded-md border bg-muted/30 px-3 py-2 pr-10 font-mono text-xs leading-relaxed",
          fields
            ? "flex flex-col gap-1"
            : "flex items-center text-sm break-all whitespace-pre-wrap",
        )}
      >
        {fields
          ? fields.map(([key, val]) => (
              <div key={key} className="flex flex-col gap-0.5">
                <span className="text-[11px] text-muted-foreground">{key}</span>
                <span className="text-sm break-all text-foreground">
                  {stringifyValue(val)}
                </span>
              </div>
            ))
          : stringifyValue(value)}
        <CopyButton
          variant="ghost"
          value={stringifyValue(value)}
          className="absolute top-1/2 right-1.5 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
        />
      </pre>
    </div>
  );
}

export function TestcaseResults({
  testCases,
}: {
  testCases: ExecutionTestCase[];
}) {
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

  return (
    <Tabs
      defaultValue="0"
      className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pt-3 pb-6"
    >
      <TabsList
        className={cn("h-auto flex-wrap", testCases.length === 1 && "hidden")}
      >
        {testCases.map((tc, index) => (
          <TabsTrigger
            key={`tc-trigger-${index}`}
            value={String(index)}
            className="px-3 data-active:bg-foreground data-active:text-background dark:data-active:bg-foreground dark:data-active:text-background"
          >
            {tc.status === "PASSED" && (
              <CheckCircleIcon
                size={13}
                weight="fill"
                className="text-success"
              />
            )}
            {tc.status === "FAILED" && (
              <XCircleIcon
                size={13}
                weight="fill"
                className="text-destructive"
              />
            )}
            Case {index + 1}
          </TabsTrigger>
        ))}
      </TabsList>

      {testCases.map((tc, index) => (
        <TabsContent
          value={String(index)}
          key={`tc-data-${index}`}
          className="flex flex-col gap-3"
        >
          <ValueBlock label="INPUT" value={tc.input} />
          <ValueBlock label="OUTPUT" value={tc.output} />
          <ValueBlock label="EXPECTED OUTPUT" value={tc.expectedAnswer} />
          <ValueBlock label="ACTUAL OUTPUT" value={tc.actualAnswer} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
