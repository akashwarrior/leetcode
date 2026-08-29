"use client";

import { useDeferredValue, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRightIcon,
  CheckIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  ShuffleIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { usePaginated } from "@/hooks/use-paginated";
import { apiFetch, type PaginatedResponse } from "@/lib/api";
import { acceptanceRate } from "@/lib/format";
import type { ProblemListItem } from "@/lib/problems/queries";
import { cn } from "cn";
import { DifficultyBadge } from "@/components/shared/difficulty-badge";
import { PageTitle } from "@/components/shared/page-heading";
import { ProblemStatusIcon } from "@/components/shared/problem-status-icon";
import { topics } from "@/components/shared/topics";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TopicPoster, type TopicPosterTone } from "./topic-poster";

type DifficultyOption = "ALL" | "EASY" | "MEDIUM" | "HARD";

type ProblemFilters = {
  difficulty?: string;
  tags?: string[];
  search?: string;
};

const DIFFICULTY_OPTIONS: DifficultyOption[] = [
  "ALL",
  "EASY",
  "MEDIUM",
  "HARD",
];

const TOPIC_CARD_VARIANTS: {
  tone: TopicPosterTone;
  card: string;
  badge: string;
}[] = [
  {
    tone: "primary",
    card: "bg-primary text-primary-foreground",
    badge:
      "[&>svg]:group-hover:text-primary [&>svg]:group-aria-pressed:text-primary",
  },
  {
    tone: "ink",
    card: "bg-foreground text-background dark:bg-card dark:text-foreground",
    badge:
      "[&>svg]:group-hover:text-foreground dark:[&>svg]:group-hover:text-card [&>svg]:group-aria-pressed:text-foreground dark:[&>svg]:group-aria-pressed:text-card",
  },
  {
    tone: "muted",
    card: "bg-muted text-foreground",
    badge:
      "[&>svg]:group-hover:text-muted [&>svg]:group-aria-pressed:text-muted",
  },
];

function areFiltersDefault(
  difficulty: DifficultyOption,
  tags: string[],
  search: string,
  initial: ProblemFilters,
) {
  const initialDiff = (initial.difficulty ?? "ALL") as DifficultyOption;
  const initialTags = initial.tags ?? [];
  const initialSearch = initial.search ?? "";
  return (
    difficulty === initialDiff &&
    search === initialSearch &&
    tags.length === initialTags.length &&
    tags.every((t, i) => t === initialTags[i])
  );
}

export function ProblemList({
  initialPage,
  userId,
  allTags,
  initialFilters = {},
}: {
  allTags: { name: string; count: number }[];
  initialPage: PaginatedResponse<ProblemListItem>;
  userId?: string;
  initialFilters?: ProblemFilters;
}) {
  const router = useRouter();
  const [picking, setPicking] = useState(false);

  const [difficulty, setDifficulty] = useState<DifficultyOption>(
    (initialFilters.difficulty as DifficultyOption) || "ALL",
  );
  const [tags, setTags] = useState<string[]>(initialFilters.tags ?? []);
  const [search, setSearch] = useState(initialFilters.search ?? "");
  const deferredSearch = useDeferredValue(search.trim());

  const filterParams = new URLSearchParams();
  if (difficulty !== "ALL") filterParams.set("difficulty", difficulty);
  if (tags.length > 0) filterParams.set("tags", tags.join(","));
  if (deferredSearch) filterParams.set("q", deferredSearch);
  const filterQuery = filterParams.toString();

  const matchesInitial = areFiltersDefault(
    difficulty,
    tags,
    deferredSearch,
    initialFilters,
  );

  const {
    items: problems,
    total,
    hasMore,
    error,
    mutate,
    loadMore,
    isLoading,
    isLoadingMore,
  } = usePaginated<ProblemListItem>(`/api/problems?${filterQuery}`, 30, {
    initialPage: matchesInitial ? initialPage : undefined,
    scope: userId,
  });

  // SWR already updates the results. Keep the shareable URL in sync locally.
  useEffect(() => {
    const url = `${window.location.pathname}${filterQuery ? `?${filterQuery}` : ""}`;
    if (url !== window.location.pathname + window.location.search)
      window.history.replaceState(null, "", url);
  }, [filterQuery]);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef(loadMore);
  useEffect(() => {
    loadMoreRef.current = loadMore;
  }, [loadMore]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) {
        void loadMoreRef.current();
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, problems.length]);

  function toggleTag(name: string) {
    setTags((current) =>
      current.includes(name)
        ? current.filter((t) => t !== name)
        : [...current, name],
    );
  }
  function clear() {
    setTags([]);
    setSearch("");
    setDifficulty("ALL");
  }
  async function surprise() {
    setPicking(true);
    try {
      const index = Math.floor(Math.random() * total);
      const params = new URLSearchParams(filterQuery);
      params.set("limit", "1");
      params.set("offset", String(index));
      const item =
        problems[index] ??
        (
          await apiFetch<PaginatedResponse<ProblemListItem>>(
            `/api/problems?${params}`,
          )
        ).items[0];
      if (!item) throw new Error();
      router.push(`/problems/${item.slug}`);
    } catch {
      toast.error("Couldn’t open a random problem. Please try again.");
    } finally {
      setPicking(false);
    }
  }
  const filtered = tags.length > 0 || !!search || difficulty !== "ALL";
  const featured = topics.flatMap(({ tag, name }) => {
    const entry = allTags.find((t) => t.name === tag);
    return entry ? [{ tag, name, count: entry.count }] : [];
  });

  return (
    <section className="pb-18">
      <PageTitle>Problems</PageTitle>
      {featured.length > 0 && (
        <Carousel opts={{ align: "start" }} className="mt-6">
          {featured.length > 1 && (
            <div className="absolute -top-14 right-0 flex gap-2 [&>button]:static [&>button]:translate-y-0">
              <CarouselPrevious />
              <CarouselNext />
            </div>
          )}
          <CarouselContent aria-label="Practice by topic">
            {featured.map(({ tag, name, count }, index) => {
              const selected = tags.includes(tag);
              const variant = TOPIC_CARD_VARIANTS[index % 3];
              return (
                <CarouselItem
                  key={tag}
                  className="basis-[calc(100%-26px)] sm:basis-1/2 lg:basis-1/3"
                >
                  <button
                    type="button"
                    onClick={() => toggleTag(tag)}
                    aria-label={name}
                    aria-pressed={selected}
                    className={cn(
                      "group relative isolate flex h-full min-h-36 w-full flex-col items-start overflow-hidden rounded-xl p-5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:ring-3 aria-pressed:ring-current aria-pressed:ring-inset lg:min-h-42 lg:p-6",
                      variant.card,
                    )}
                  >
                    <strong className="text-2xl font-[570] tracking-[-0.056em] lg:text-[28px]">
                      {name}
                    </strong>
                    <span className="mt-1 mb-3.5 text-sm opacity-80">
                      {count} {count === 1 ? "problem" : "problems"}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-auto grid size-7 place-items-center rounded-full border border-current/40 transition-colors group-hover:border-current group-hover:bg-current group-aria-pressed:bg-current",
                        variant.badge,
                      )}
                    >
                      {selected ? (
                        <CheckIcon weight="bold" />
                      ) : (
                        <PlusIcon weight="bold" />
                      )}
                    </span>
                    <TopicPoster
                      tag={tag}
                      tone={variant.tone}
                      className="absolute top-1/2 right-[4%] -z-10 max-h-[88%] w-[45%] -translate-y-1/2 transition-transform duration-250 group-hover:scale-105"
                    />
                  </button>
                </CarouselItem>
              );
            })}
          </CarouselContent>
        </Carousel>
      )}
      <div className="mt-6 mb-4.5 grid grid-cols-[1fr_auto] items-center gap-3 md:mt-8 md:flex">
        <div className="col-span-full flex min-w-0 flex-1 gap-2.5">
          <InputGroup className="h-10 max-w-96 min-w-0 flex-1">
            <InputGroupAddon>
              <MagnifyingGlassIcon />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label="Search problems"
              placeholder="Search problems"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </InputGroup>
          <Popover>
            <PopoverTrigger
              render={<Button variant="outline" size="lg" className="h-10" />}
            >
              <SlidersHorizontalIcon />
              Topics{tags.length > 0 && ` (${tags.length})`}
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="max-h-80 max-w-[90vw] overflow-auto"
            >
              <PopoverHeader>
                <PopoverTitle>Filter by topic</PopoverTitle>
              </PopoverHeader>
              <div className="flex flex-wrap gap-1.5">
                {allTags.map(({ name }) => (
                  <Toggle
                    key={name}
                    size="sm"
                    variant="outline"
                    pressed={tags.includes(name)}
                    onPressedChange={() => toggleTag(name)}
                  >
                    {name}
                  </Toggle>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>
        <ToggleGroup
          aria-label="Difficulty"
          value={[difficulty]}
          onValueChange={([value]) => {
            if (value) setDifficulty(value as DifficultyOption);
          }}
          variant="outline"
          className="max-sm:w-full"
        >
          {DIFFICULTY_OPTIONS.map((option) => (
            <ToggleGroupItem
              key={option}
              value={option}
              className="max-sm:flex-1"
            >
              {option[0] + option.slice(1).toLowerCase()}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Button
          size="lg"
          className="h-10"
          disabled={!total || picking}
          onClick={surprise}
        >
          {picking ? <Spinner /> : <ShuffleIcon />}
          <span className="max-sm:sr-only">Pick for me</span>
        </Button>
      </div>
      {filtered && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span aria-live="polite" className="text-muted-foreground">
            {total} {total === 1 ? "problem" : "problems"}
          </span>
          {tags.map((tag) => (
            <Badge
              key={tag}
              variant="secondary"
              render={
                <button
                  type="button"
                  onClick={() => toggleTag(tag)}
                  aria-label={`Remove ${tag}`}
                />
              }
            >
              {tag}
              <XIcon data-icon="inline-end" />
            </Badge>
          ))}
          <Button variant="link" size="sm" onClick={clear}>
            Clear filters
          </Button>
        </div>
      )}
      {error ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Could not load problems</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => void mutate()}>
              Retry
            </Button>
          </EmptyContent>
        </Empty>
      ) : !problems.length && !isLoading ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No problems match your filters</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <Table className="table-fixed">
            <TableHeader className="max-md:hidden">
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-10">
                  <span className="sr-only">Status</span>
                </TableHead>
                <TableHead>Problem ({total})</TableHead>
                <TableHead className="w-28">Difficulty</TableHead>
                <TableHead className="w-[30%]">Topics</TableHead>
                <TableHead className="w-24 text-right lg:w-40">
                  Acceptance
                </TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {problems.map((problem, index) => {
                const rate = acceptanceRate(
                  problem.totalAccepted,
                  problem.totalSubmissions,
                );
                return (
                  <TableRow
                    key={problem.id}
                    className="group relative max-md:grid max-md:grid-cols-[28px_minmax(0,1fr)_auto] max-md:items-center max-md:gap-x-2.5 max-md:gap-y-1.5 max-md:py-3 md:h-17 [&>td]:max-md:p-0"
                  >
                    <TableCell className="font-mono text-[13px] text-muted-foreground">
                      {problem.status ? (
                        <span
                          role="img"
                          aria-label={
                            problem.status === "SOLVED" ? "Solved" : "Attempted"
                          }
                        >
                          <ProblemStatusIcon
                            status={problem.status}
                            size={18}
                          />
                        </span>
                      ) : (
                        String(index + 1).padStart(2, "0")
                      )}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <Link
                        href={`/problems/${problem.slug}`}
                        prefetch={false}
                        className="text-[15px] font-[540] tracking-[-0.028em] wrap-anywhere after:absolute after:inset-0 md:text-[17px]"
                      >
                        {problem.title}
                      </Link>
                    </TableCell>
                    <TableCell className="max-md:justify-self-end">
                      <DifficultyBadge difficulty={problem.difficulty} />
                    </TableCell>
                    <TableCell className="whitespace-normal max-md:col-start-2">
                      <div className="relative flex flex-wrap gap-x-1 text-xs text-muted-foreground md:text-[13px]">
                        {problem.tags.map((tag, i) => (
                          <span key={tag.id} className="flex">
                            {i > 0 && (
                              <span aria-hidden="true" className="px-1">
                                ·
                              </span>
                            )}
                            <button
                              type="button"
                              aria-pressed={tags.includes(tag.name)}
                              onClick={() => toggleTag(tag.name)}
                              className="wrap-anywhere decoration-primary underline-offset-3 hover:text-foreground hover:underline aria-pressed:text-foreground aria-pressed:underline"
                            >
                              {tag.name}
                            </button>
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="max-md:justify-self-end">
                      <span
                        className="flex items-center justify-end gap-2.5 font-mono text-xs text-muted-foreground md:text-[13px]"
                        title="Acceptance rate"
                      >
                        <Progress
                          value={rate}
                          aria-label="Acceptance rate"
                          className="w-16 max-lg:hidden"
                        />
                        {rate.toFixed(1)}%
                      </span>
                    </TableCell>
                    <TableCell className="text-right max-md:hidden">
                      <ArrowUpRightIcon
                        aria-hidden="true"
                        size={18}
                        className="ml-auto text-muted-foreground group-hover:text-primary"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {hasMore && <div ref={sentinelRef} className="h-px" />}
          {isLoadingMore &&
            (!problems.length || hasMore) &&
            Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="mx-5 my-6 h-6" />
            ))}
        </>
      )}
    </section>
  );
}
