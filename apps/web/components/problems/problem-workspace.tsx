"use client";

import { useSyncExternalStore } from "react";
import { useAtom } from "jotai";
import {
  BookOpenIcon,
  ClockCounterClockwiseIcon,
  CodeBlockIcon,
  LightbulbIcon,
  ListChecksIcon,
  PulseIcon,
} from "@phosphor-icons/react";
import Markdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import "katex/dist/katex.min.css";
import type { Problem } from "@/lib/db";
import type { PublicTestCase } from "@/lib/problems/queries";
import { acceptanceRate } from "@/lib/format";
import {
  bottomPanelTabAtom,
  mobileTabAtom,
  type BottomPanelTab,
  type MobileTab,
} from "@/lib/stores/workspace";
import { cn } from "cn";
import { DifficultyBadge } from "@/components/shared/difficulty-badge";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CodeEditor } from "./code-editor";
import { ExecutionPanel } from "./execution-panel";
import { SubmissionHistory } from "./submission-history";
import { TestcaseEditor } from "./testcase-editor";

const DESKTOP_QUERY = "(min-width: 768px)";

function subscribeToDesktop(callback: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function getDesktopSnapshot() {
  return window.matchMedia(DESKTOP_QUERY).matches;
}

const DESKTOP_TABS = [
  { id: "description", icon: BookOpenIcon, label: "Description" },
  { id: "submissions", icon: ClockCounterClockwiseIcon, label: "Submissions" },
  { id: "hints", icon: LightbulbIcon, label: "Hints" },
] as const;

const MOBILE_TABS = [
  { id: "description", icon: BookOpenIcon, label: "Description" },
  { id: "editor", icon: CodeBlockIcon, label: "Code" },
  { id: "cases", icon: ListChecksIcon, label: "Cases" },
  { id: "result", icon: PulseIcon, label: "Result" },
  { id: "submissions", icon: ClockCounterClockwiseIcon, label: "Submissions" },
  { id: "hints", icon: LightbulbIcon, label: "Hints" },
] as const;

const BOTTOM_PANEL_TABS = [
  { id: "testcase", label: "Test cases" },
  { id: "result", label: "Result" },
] as const;

type WorkspaceProblem = Pick<
  Problem,
  | "id"
  | "title"
  | "difficulty"
  | "timeLimitMs"
  | "memoryLimitKb"
  | "totalSubmissions"
  | "totalAccepted"
  | "markdown"
  | "hints"
> & {
  tags: Array<{ id: string; name: string }>;
};

export function ProblemDescription({ problem }: { problem: WorkspaceProblem }) {
  const acceptance = acceptanceRate(
    problem.totalAccepted,
    problem.totalSubmissions,
  );

  const heading = problem.markdown.match(/^\s*#\s+([^\n]+)\n/);
  const statement =
    heading?.[1].trim() === problem.title.trim()
      ? problem.markdown.slice(heading[0].length)
      : problem.markdown;
  return (
    <article className="max-w-210 p-[clamp(20px,2vw,32px)] text-[15px] leading-[1.65] wrap-anywhere">
      <h1 className="text-[clamp(28px,2.6vw,40px)] leading-[1.14] font-[575] tracking-[-0.063em]">
        {problem.title}
        <span aria-hidden="true" className="text-primary">
          .
        </span>
      </h1>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <DifficultyBadge difficulty={problem.difficulty} />
        {problem.tags.map((tag) => (
          <Badge key={tag.id} variant="outline">
            {tag.name}
          </Badge>
        ))}
      </div>
      <div className="my-6.5 space-y-3.75 [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-[0.32em] [&_:not(pre)>code]:py-[0.13em] [&_a]:text-primary [&_a]:underline [&_code]:font-mono [&_code]:text-[0.9em] [&_li+li]:mt-1.25 [&_ol]:list-decimal [&_ol]:pl-5.5 [&_pre]:overflow-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:px-4.5 [&_pre]:py-4 [&_pre]:leading-[1.85] [&_table]:block [&_table]:overflow-auto [&_td]:border [&_td]:p-1.5 [&_th]:border [&_th]:p-1.5 [&_ul]:list-disc [&_ul]:pl-5.5 [&>:is(h1,h2,h3,h4)]:mt-7 [&>:is(h1,h2,h3,h4)]:text-lg [&>:is(h1,h2,h3,h4)]:font-[575] [&>:is(h1,h2,h3,h4)]:tracking-[-0.03em]">
        <Markdown
          remarkPlugins={[remarkMath, remarkGfm]}
          rehypePlugins={[rehypeKatex]}
        >
          {statement}
        </Markdown>
      </div>
      <dl className="flex flex-wrap gap-x-7 gap-y-4 border-t pt-5 text-[13px] [&_dd]:font-[525] [&_dt]:text-muted-foreground">
        <div>
          <dt>Acceptance</dt>
          <dd>{acceptance.toFixed(1)}%</dd>
        </div>
        <div>
          <dt>Submissions</dt>
          <dd>{problem.totalSubmissions.toLocaleString()}</dd>
        </div>
        <div>
          <dt>Time limit</dt>
          <dd>{problem.timeLimitMs} ms</dd>
        </div>
        <div>
          <dt>Memory limit</dt>
          <dd>{(problem.memoryLimitKb / 1024).toFixed(0)} MB</dd>
        </div>
      </dl>
    </article>
  );
}

function ProblemHints({ hints }: { hints: string[] }) {
  return (
    <div className="flex flex-col gap-3 overflow-y-auto p-5">
      <p className="text-[13px] font-medium text-muted-foreground">
        Open one hint at a time.
      </p>
      {hints.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <LightbulbIcon />
            </EmptyMedia>
            <EmptyTitle>No hints available</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <Accordion multiple className="gap-2 border-none">
          {hints.map((hint, index) => (
            <AccordionItem
              key={`hint-${index}`}
              value={`hint-${index}`}
              className="rounded-lg border not-last:border-b"
            >
              <AccordionTrigger>
                <p className="flex items-center gap-2.5">
                  <span className="flex size-5 items-center justify-center rounded-full bg-muted font-mono text-[10px] font-medium tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                  <LightbulbIcon size={13} className="text-warning" />
                  <span className="text-sm font-medium text-foreground">
                    Hint {index + 1}
                  </span>
                </p>
              </AccordionTrigger>
              <AccordionContent className="border-t border-t-border px-2 py-3 text-sm leading-relaxed text-muted-foreground">
                {hint}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </div>
  );
}

export function ProblemWorkspace({
  problem,
  initialTestCases,
  contest = false,
}: {
  problem: WorkspaceProblem;
  initialTestCases: PublicTestCase[];
  contest?: boolean;
}) {
  const [bottomTab, setBottomTab] = useAtom(bottomPanelTabAtom);
  const [mobileTab, setMobileTab] = useAtom(mobileTabAtom);
  const isDesktop = useSyncExternalStore(
    subscribeToDesktop,
    getDesktopSnapshot,
    () => false,
  );

  function handleMobileChange(value: string) {
    setMobileTab(value as MobileTab);
    if (value === "result") setBottomTab("result");
  }

  const panel = cn(
    "flex h-full flex-col gap-0 overflow-hidden bg-card",
    contest && "rounded-xl border shadow-xs",
  );
  const handle = cn(
    contest
      ? "bg-transparent aria-[orientation=horizontal]:h-2.5 aria-[orientation=vertical]:w-2.5"
      : "bg-border aria-[orientation=horizontal]:h-1.25 aria-[orientation=vertical]:w-1.25",
    "[&>div]:bg-border hover:[&>div]:bg-primary",
  );
  const tabBar = cn("shrink-0 border-b", contest && "bg-muted/50");

  const panels = isDesktop ? (
    <ResizablePanelGroup orientation="horizontal" className="flex-1">
      <ResizablePanel defaultSize="43%" minSize="300px">
        <Tabs defaultValue="description" className={panel}>
          <div className={tabBar}>
            <TabsList variant="line" className="h-12 gap-1 px-4">
              {DESKTOP_TABS.map(({ id, icon: Icon, label }) => (
                <PanelTab key={id} value={id}>
                  <Icon className="max-xl:hidden" />
                  {label}
                </PanelTab>
              ))}
            </TabsList>
          </div>
          <TabsContent value="description" className="min-h-0 overflow-y-auto">
            <ProblemDescription problem={problem} />
          </TabsContent>
          <TabsContent value="submissions" className="min-h-0 overflow-y-auto">
            <SubmissionHistory problemId={problem.id} />
          </TabsContent>
          <TabsContent value="hints" className="min-h-0 overflow-y-auto">
            <ProblemHints hints={problem.hints} />
          </TabsContent>
        </Tabs>
      </ResizablePanel>

      <ResizableHandle withHandle className={handle} />

      <ResizablePanel minSize="340px">
        <ResizablePanelGroup orientation="vertical">
          <ResizablePanel defaultSize="61%" minSize="120px">
            <CodeEditor
              className={cn(contest && "rounded-xl border shadow-xs")}
              headerClassName={cn(
                contest && "bg-muted/50 font-mono text-[13px]",
              )}
            />
          </ResizablePanel>

          <ResizableHandle withHandle className={handle} />

          <ResizablePanel minSize="120px">
            <Tabs
              value={bottomTab}
              onValueChange={(value) => setBottomTab(value as BottomPanelTab)}
              className={panel}
            >
              <div className={tabBar}>
                <TabsList variant="line" className="h-12 gap-1 px-3">
                  {BOTTOM_PANEL_TABS.map(({ id, label }) => (
                    <PanelTab key={id} value={id}>
                      {id === "testcase" ? <ListChecksIcon /> : <PulseIcon />}
                      {label}
                    </PanelTab>
                  ))}
                </TabsList>
              </div>
              <TabsContent value="testcase" className="min-h-0 overflow-y-auto">
                <TestcaseEditor testCases={initialTestCases} />
              </TabsContent>
              <TabsContent value="result" className="min-h-0 overflow-y-auto">
                <ExecutionPanel />
              </TabsContent>
            </Tabs>
          </ResizablePanel>
        </ResizablePanelGroup>
      </ResizablePanel>
    </ResizablePanelGroup>
  ) : (
    <Tabs
      value={mobileTab}
      onValueChange={handleMobileChange}
      className={cn(panel, "min-w-full flex-1")}
    >
      <div className={tabBar}>
        <TabsList
          variant="line"
          className="grid h-14 w-full grid-cols-6 gap-0 px-[1%]"
        >
          {MOBILE_TABS.map(({ id, icon: Icon, label }) => (
            <PanelTab
              key={id}
              value={id}
              className="flex-col gap-0.5 px-px text-[clamp(10px,2.9vw,13px)] [&_svg]:size-4"
            >
              <Icon />
              {label}
            </PanelTab>
          ))}
        </TabsList>
      </div>
      <TabsContent value="description" className="min-h-0 overflow-y-auto">
        <ProblemDescription problem={problem} />
      </TabsContent>
      <TabsContent value="editor" className="min-h-0 overflow-hidden">
        <CodeEditor />
      </TabsContent>
      <TabsContent value="cases" className="min-h-0 overflow-y-auto">
        <TestcaseEditor testCases={initialTestCases} />
      </TabsContent>
      <TabsContent value="result" className="min-h-0 overflow-y-auto">
        <ExecutionPanel />
      </TabsContent>
      <TabsContent value="submissions" className="min-h-0 overflow-y-auto">
        <SubmissionHistory problemId={problem.id} />
      </TabsContent>
      <TabsContent value="hints" className="min-h-0 overflow-y-auto">
        <ProblemHints hints={problem.hints} />
      </TabsContent>
    </Tabs>
  );
  return contest ? (
    <div className="flex min-h-0 min-w-0 overflow-hidden px-1.5 pb-1.5 md:px-3 md:pb-3">
      {panels}
    </div>
  ) : (
    panels
  );
}

function PanelTab({
  className,
  ...props
}: React.ComponentProps<typeof TabsTrigger>) {
  return (
    <TabsTrigger
      className={cn(
        "flex-none px-2.5 text-[13px] group-data-horizontal/tabs:after:bottom-0 after:bg-primary data-active:text-foreground data-active:[&_svg]:text-primary",
        className,
      )}
      {...props}
    />
  );
}
