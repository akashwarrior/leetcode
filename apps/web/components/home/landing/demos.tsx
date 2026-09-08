"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  ArrowCounterClockwiseIcon,
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  CodeIcon,
  ShuffleIcon,
  SortAscendingIcon,
} from "@phosphor-icons/react";
import { apiFetch, type PaginatedResponse } from "@/lib/api";
import type { ProblemListItem } from "@/lib/problems/queries";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ArrowLink, LandingHeading, LandingText } from "./heading";

const syntax =
  /(\/\/[^\n]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:while|for|if|else|def|int|const|vector|unordered_map|let|var|function|return|new|of|in|true|false|null|undefined|\d+)\b|\b\w+(?=\())/g;
const keywords =
  /^(while|for|if|else|def|int|const|vector|unordered_map|let|var|function|return|new|of|in|true|false|null|undefined)$/;

type TokenClasses = Record<"comment" | "value" | "keyword" | "call", string>;

function highlight(source: string, classes: TokenClasses) {
  return source.split(syntax).map((token, i) => {
    if (i % 2 === 0) return token;
    const kind = token.startsWith("//")
      ? "comment"
      : /^["'0-9]/.test(token)
        ? "value"
        : keywords.test(token)
          ? "keyword"
          : "call";
    return (
      <span className={classes[kind]} key={i}>
        {token}
      </span>
    );
  });
}

const initial = [3, 6, 11, 8, 4, 9, 14, 17, 12, 5, 2, 7, 13, 18, 16, 10, 15, 1];
const algorithms = ["Selection sort", "Bubble sort", "Insertion sort"] as const;
type Method = (typeof algorithms)[number];
const lessons: Record<Method, { description: string; code: string }> = {
  "Insertion sort": {
    description:
      "Move each number left until it fits in the sorted part of the array.",
    code: `function insertionSort(a) {
  for (let i = 1; i < a.length; i++) {
    let j = i;
    while (j > 0 && a[j] < a[j - 1]) {
      [a[j - 1], a[j]] = [a[j], a[j - 1]];
      j--;
    }
  }
  return a;
}`,
  },
  "Selection sort": {
    description:
      "Find the smallest remaining number and swap it into the next open spot.",
    code: `function selectionSort(a) {
  for (let i = 0; i < a.length; i++) {
    let min = i;
    for (let j = i + 1; j < a.length; j++) {
      if (a[j] < a[min]) min = j;
    }
    if (min !== i) [a[i], a[min]] = [a[min], a[i]];
  }
  return a;
}`,
  },
  "Bubble sort": {
    description:
      "Swap neighboring numbers that are out of order. Each pass moves the largest one to the right.",
    code: `function bubbleSort(a) {
  for (let end = a.length - 1; end > 0; end--) {
    for (let j = 0; j < end; j++) {
      if (a[j] > a[j + 1]) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
      }
    }
  }
  return a;
}`,
  },
};

function sortFrames(input: number[], method: Method) {
  const values = [...input];
  const frames: { values: number[]; from: number; to: number }[] = [];
  function swap(from: number, to: number) {
    frames.push({ values: [...values], from, to });
    [values[from], values[to]] = [values[to], values[from]];
  }
  for (let i = 0; i < values.length; i++) {
    if (method === "Selection sort") {
      let min = i;
      for (let k = i + 1; k < values.length; k++)
        if (values[k] < values[min]) min = k;
      if (min !== i) swap(i, min);
    } else if (method === "Bubble sort") {
      for (let k = 0; k < values.length - i - 1; k++)
        if (values[k] > values[k + 1]) swap(k, k + 1);
    } else {
      for (let k = i; k > 0 && values[k] < values[k - 1]; k--) swap(k - 1, k);
    }
  }
  frames.push({ values, from: -1, to: -1 });
  return frames;
}
export function SortDemo() {
  const [method, setMethod] = useState<Method>("Insertion sort");
  const [input, setInput] = useState(initial);
  const [index, setIndex] = useState(0);
  const [showCode, setShowCode] = useState(false);
  const lesson = lessons[method];
  const frames = useMemo(() => sortFrames(input, method), [input, method]);
  const end = frames.length - 1;
  const last = index === end;
  const { values, from, to } = frames[index];
  const highlighted = values.slice(from, to + 1);
  const barHeight = (n: number) => 8 + (n / initial.length) * 91;
  function shuffle() {
    const next = [...input];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    if (next.every((n, i) => n === i + 1)) next.reverse();
    setInput(next);
    setIndex(0);
  }
  return (
    <section
      id="sort"
      aria-label="Sorting visualizer"
      className="pt-12 sm:pt-20 lg:pt-28"
    >
      <div className="mb-11.5 flex flex-col items-start gap-3 md:mb-[clamp(52px,5vw,74px)] md:flex-row md:items-center md:justify-between md:gap-5">
        <LandingHeading>Sorting, step by step</LandingHeading>
        <LandingText className="max-w-[29em] md:max-w-[23em]">
          Choose an algorithm and swap the highlighted numbers to see how it
          works.
        </LandingText>
      </div>
      <div
        className="relative mb-8.5 h-[clamp(166px,31vw,250px)] sm:mb-11 md:h-[clamp(204px,20vw,300px)]"
        aria-label={values.join(", ")}
        role="img"
      >
        {initial.map((n) => {
          const position = values.indexOf(n);
          const lit = position === from || position === to;
          return (
            <div
              key={n}
              aria-hidden="true"
              className={cn(
                "absolute bottom-0 left-0 flex w-[calc(100%/18)] justify-center transition-transform ease-[cubic-bezier(0.45,0,0.24,1)]",
                last ? "duration-500" : "duration-300",
              )}
              style={{
                transform: "translateX(" + position * 100 + "%)",
                height: barHeight(n) + "%",
              }}
            >
              <i
                className={cn(
                  "block h-full w-[83%] rounded-xs bg-foreground transition-colors sm:rounded-[5px]",
                  lit && "bg-primary",
                )}
              />
              <b
                className={cn(
                  "absolute top-[calc(100%+8px)] font-mono text-[10px] font-[450] text-muted-foreground sm:top-[calc(100%+12px)] sm:text-[13px]",
                  lit && "font-bold text-foreground",
                )}
              >
                {n}
              </b>
            </div>
          );
        })}
        {!last && (
          <div
            aria-hidden="true"
            className="absolute mb-1.5 h-[clamp(13px,2vw,30px)] rounded-t-3xl border-[1.5px] border-b-0 text-primary sm:mb-2.5 sm:border-2 sm:border-b-0 [&>span]:absolute [&>span]:bottom-0 [&>span]:size-1.5 [&>span]:rotate-45 [&>span]:border-r-[1.5px] [&>span]:border-b-[1.5px] sm:[&>span]:size-2.25 sm:[&>span]:border-r-2 sm:[&>span]:border-b-2"
            style={{
              left: ((from + 0.5) / values.length) * 100 + "%",
              width: ((to - from) / values.length) * 100 + "%",
              bottom: barHeight(Math.max(...highlighted)) + "%",
            }}
          >
            <span className="-left-[3.75px] sm:-left-[5.5px]" />
            <span className="-right-[3.75px] sm:-right-[5.5px]" />
          </div>
        )}
      </div>
      <div className="grid grid-cols-[1fr_auto] items-center gap-3 border-y py-3 sm:flex sm:gap-6 sm:py-4">
        <NativeSelect
          aria-label="Sorting algorithm"
          value={method}
          onChange={(e) => {
            setMethod(e.target.value as Method);
            setIndex(0);
          }}
        >
          {algorithms.map((m) => (
            <NativeSelectOption key={m}>{m}</NativeSelectOption>
          ))}
        </NativeSelect>
        <span
          role="status"
          className="font-mono text-[11px] text-muted-foreground sm:text-[13px] md:max-lg:hidden"
        >
          {last
            ? "Sorted in " + end + " swaps"
            : index + " of " + end + " swaps"}
        </span>
        <div className="col-span-full flex w-full items-center gap-1 sm:ml-auto sm:w-auto sm:gap-2">
          <Button
            variant="ghost"
            size="icon-lg"
            onClick={shuffle}
            title="Shuffle"
            aria-label="Shuffle"
          >
            <ShuffleIcon weight="bold" />
          </Button>
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label="Undo swap"
            title="Undo swap"
            onClick={() => setIndex(index - 1)}
            disabled={!index}
          >
            <ArrowCounterClockwiseIcon weight="bold" />
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="ml-auto sm:ml-0"
            onClick={() => setIndex(last ? 0 : end)}
          >
            {last ? (
              <ArrowsClockwiseIcon className="max-sm:hidden" />
            ) : (
              <SortAscendingIcon className="max-sm:hidden" />
            )}
            {last ? "Reset" : "Sort all"}
          </Button>
          {!last && (
            <Button
              size="lg"
              className="min-w-30 sm:min-w-37.5"
              onClick={() => setIndex(index + 1)}
            >
              Swap {values[from]} and {values[to]}
            </Button>
          )}
        </div>
      </div>
      <div className="flex flex-col items-start gap-1.5 pt-4.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4.5 sm:pb-4.5">
        <LandingText className="text-sm sm:text-[15px]">
          {lesson.description}
        </LandingText>
        <Button
          variant="ghost"
          aria-expanded={showCode}
          aria-controls="sort-code"
          onClick={() => setShowCode(!showCode)}
          className="max-sm:-ml-2.5"
        >
          <CodeIcon weight="bold" /> {showCode ? "Hide code" : "View code"}
        </Button>
      </div>
      <div id="sort-code" hidden={!showCode} className="rounded-xl bg-muted">
        <div className="flex items-center justify-between gap-4.5 border-b p-3.5 font-mono text-xs sm:px-6 sm:py-3.75 sm:text-[13px]">
          <strong>JavaScript</strong>
          <span className="text-muted-foreground">
            {last
              ? "Array sorted"
              : `Next swap · ${values[from]} ↔ ${values[to]}`}
          </span>
        </div>
        <pre className="overflow-auto p-3.5 font-mono text-xs leading-[1.7] sm:p-6 sm:text-sm">
          <code>
            {highlight(lesson.code, {
              keyword: "font-semibold text-primary",
              call: "",
              value: "",
              comment: "text-muted-foreground",
            })}
          </code>
        </pre>
      </div>
    </section>
  );
}

const puzzles = [
  { values: [2, 7, 4, 8, 6], target: 13 },
  { values: [8, 5, 1, 4, 2], target: 10 },
  { values: [6, 3, 9, 4, 2], target: 8 },
  { values: [5, 9, 4, 7, 1], target: 12 },
];

const solutions = [
  {
    name: "Python",
    code: `def twoSum(nums, target):
    seen = {}

    for i, num in enumerate(nums):
        diff = target - num

        if diff in seen:
            return [seen[diff], i]

        seen[num] = i`,
  },
  {
    name: "JavaScript",
    code: `function twoSum(nums, target) {
  const seen = new Map();

  for (let i = 0; i < nums.length; i++) {
    const diff = target - nums[i];
    if (seen.has(diff)) {
      return [seen.get(diff), i];
    }
    seen.set(nums[i], i);
  }
}`,
  },
  {
    name: "C++",
    code: `vector<int> twoSum(vector<int> nums, int target) {
  unordered_map<int, int> seen;
  for (int i = 0; i < nums.size(); i++) {
      int diff = target - nums[i];
      if (seen.count(diff)) {
          return {seen[diff], i};
      }
      seen[nums[i]] = i;
  }
  return {};
}`,
  },
];

function findPair(values: number[], target: number) {
  const seen = new Map<number, number>();
  for (const [i, n] of values.entries()) {
    const partner = seen.get(target - n);
    if (partner !== undefined) return [partner, i];
    seen.set(n, i);
  }
  return [];
}

function PracticeLink() {
  const { data } = useSWR<PaginatedResponse<ProblemListItem>>(
    "/api/problems?q=Two+Sum&difficulty=EASY&limit=10",
    apiFetch,
    { revalidateOnFocus: false },
  );
  const problem = data?.items.find(({ title }) =>
    /^Two Sum( Variant \d+)?$/i.test(title),
  );
  return (
    <ArrowLink
      href={problem ? "/problems/" + problem.slug : "/problems?q=Two+Sum"}
      className="mt-5.5"
    >
      {problem ? "Solve in editor" : "Find Two Sum"}
    </ArrowLink>
  );
}

export function TwoSumWarmup() {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [language, setLanguage] = useState(0);
  const { values, target } = puzzles[round];
  const { name, code } = solutions[language];
  const input =
    name === "C++"
      ? "{" + values.join(", ") + "}"
      : "[" + values.join(", ") + "]";
  const sum = picked.reduce((total, index) => total + values[index], 0);
  const solved = picked.length === 2 && sum === target;

  function pick(index: number) {
    if (picked.includes(index)) setPicked(picked.filter((i) => i !== index));
    else
      setPicked(
        picked.length === 2
          ? [index]
          : [...picked, index].sort((a, b) => a - b),
      );
  }

  function nextRound() {
    setRound((round + 1) % puzzles.length);
    setPicked([]);
  }

  return (
    <section
      id="warmup"
      aria-labelledby="warmup-name"
      className="mt-[clamp(38px,4.5vw,74px)] grid scroll-mt-6 items-center gap-9 border-t pt-12 sm:pt-20 md:grid-cols-[40%_minmax(0,1fr)] md:gap-[6%] lg:pt-28"
    >
      <div className="md:max-w-99">
        <div className="mb-3.5 flex items-center gap-3.5 font-mono text-[13px]">
          Warm-up{" "}
          <span className="text-muted-foreground">
            0{round + 1} / 0{puzzles.length}
          </span>
          <Button
            variant="secondary"
            size="icon"
            className="rounded-full transition-transform hover:rotate-30"
            title="Next warm-up"
            aria-label="Next warm-up"
            onClick={nextRound}
          >
            <ArrowsClockwiseIcon weight="bold" />
          </Button>
        </div>
        <LandingHeading id="warmup-name">Two Sum</LandingHeading>
        <LandingText className="mt-3.75 max-w-[29em] md:max-w-[22em] md:text-[clamp(16px,1.34vw,18px)] [&_b]:text-foreground">
          Pick two numbers that add up to <b>{target}</b>. The solution should
          return their indices.
        </LandingText>
        <div
          role="group"
          aria-label="Pick two numbers"
          className="mt-6.25 flex max-w-90 gap-2 md:max-w-none"
        >
          {values.map((v, i) => (
            <div key={i} className="flex-1 text-center">
              <Toggle
                variant="outline"
                pressed={picked.includes(i)}
                onPressedChange={() => pick(i)}
                aria-label={`${v} at index ${i}`}
                className="aspect-square h-auto w-full bg-muted font-mono text-[clamp(20px,1.8vw,26px)] font-medium transition-transform hover:-translate-y-0.75 data-pressed:border-primary data-pressed:bg-primary data-pressed:text-primary-foreground"
              >
                {v}
              </Toggle>
              <small className="mt-2.25 block font-mono text-xs text-muted-foreground">
                {i}
              </small>
            </div>
          ))}
        </div>
        <p
          role="status"
          className="mt-3.75 flex min-h-6 items-center gap-1.75 text-sm text-muted-foreground"
        >
          {solved ? (
            <>
              <CheckCircleIcon
                weight="fill"
                className="size-4.5 text-foreground"
              />{" "}
              {picked.map((i) => values[i]).join(" + ")} = {target}. Return [
              {picked.join(", ")}].
            </>
          ) : picked.length === 2 ? (
            <>
              {picked.map((i) => values[i]).join(" + ")} = {sum}. Try another
              pair.
            </>
          ) : picked.length === 1 ? (
            <>
              What can you add to {sum} to get {target}?
            </>
          ) : (
            "Select a number to start."
          )}
        </p>
        <PracticeLink />
      </div>
      <div className="min-w-0 overflow-hidden rounded-xl border bg-foreground text-background sm:rounded-2xl dark:bg-card dark:text-foreground">
        <ToggleGroup
          aria-label="Solution language"
          value={[String(language)]}
          onValueChange={([value]) => value && setLanguage(Number(value))}
          className="w-full gap-4.5 rounded-none border-b border-current/15 px-4.25 sm:gap-6.5 sm:px-7"
        >
          {solutions.map(({ name }, i) => (
            <ToggleGroupItem
              key={name}
              value={String(i)}
              className="h-11.75 rounded-none border-b-2 border-transparent px-0 opacity-70 hover:bg-transparent hover:opacity-100 data-pressed:border-primary data-pressed:bg-transparent data-pressed:opacity-100 sm:h-13.75"
            >
              {name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <pre
          aria-label={name + " example solution"}
          className="min-h-[calc(11lh+36px)] overflow-auto py-4.5 font-mono text-[11px] leading-[1.72] tracking-[-0.02em] sm:min-h-[calc(11lh+48px)] sm:py-6 sm:text-[clamp(12px,1.04vw,14px)] md:max-lg:text-[11px]"
        >
          <code className="block w-max min-w-full">
            {code.split("\n").map((line, i) => (
              <span
                key={i}
                className={cn(
                  "block pr-3.5",
                  solved &&
                    line.includes("return ") &&
                    line.includes("seen") &&
                    "bg-primary/12 shadow-[inset_3px_0_var(--primary)]",
                )}
              >
                <b
                  aria-hidden="true"
                  className="inline-block w-[2.8em] pr-[0.9em] text-right font-normal opacity-50 select-none sm:w-[4.2em] sm:pr-[1.7em]"
                >
                  {i + 1}
                </b>
                {highlight(line, codeTokens)}
                {"\n"}
              </span>
            ))}
          </code>
        </pre>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-current/15 px-4.25 py-3.5 font-mono text-xs opacity-90 sm:px-6.5 sm:py-3.75 sm:text-[13px]">
          <code>
            twoSum({input}, {target})
            {solved && (
              <strong className="whitespace-nowrap text-primary">
                {" "}
                → [{picked.join(", ")}]
              </strong>
            )}
          </code>
          {solved ? (
            <Button variant="secondary" onClick={nextRound}>
              New example <ArrowsClockwiseIcon data-icon="inline-end" />
            </Button>
          ) : (
            <Button
              variant="secondary"
              onClick={() => setPicked(findPair(values, target))}
            >
              Reveal pair
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

const codeTokens: TokenClasses = {
  keyword: "text-primary",
  call: "font-semibold",
  value: "opacity-80",
  comment: "opacity-60",
};
