"use client";

import { brandName } from "@/lib/brand";
import { useDeferredValue, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import {
  CodeIcon,
  GearIcon,
  HouseIcon,
  MagnifyingGlassIcon,
  SpinnerIcon,
  TrophyIcon,
} from "@phosphor-icons/react";
import { apiFetch, type PaginatedResponse } from "@/lib/api";
import type { ProblemListItem } from "@/lib/problems/queries";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

import { DifficultyBadge } from "@/components/shared/difficulty-badge";
import { Button } from "@/components/ui/button";

export function CommandSearch({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim());

  const { data, isLoading } = useSWR<PaginatedResponse<ProblemListItem>>(
    open
      ? `/api/problems?${new URLSearchParams({
          limit: "8",
          ...(deferredQuery ? { q: deferredQuery } : {}),
        }).toString()}`
      : null,
    apiFetch,
    {
      keepPreviousData: true,
      revalidateOnFocus: false,
    },
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const navigate = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  const results = data?.items ?? [];

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label="Search problems and pages"
      >
        <MagnifyingGlassIcon className="size-4.5" />
      </Button>

      <CommandDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
        title={`Search ${brandName}`}
        description="Search problems or jump to a page"
      >
        <Command shouldFilter={false}>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search problems by title, slug, or tag..."
          />
          <CommandList>
            <CommandGroup heading="Problems">
              {isLoading && results.length === 0 && (
                <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
                  <SpinnerIcon size={13} className="animate-spin" />
                  Searching...
                </div>
              )}
              {results.map((problem) => (
                <CommandItem
                  key={problem.id}
                  value={problem.slug}
                  onSelect={() => navigate(`/problems/${problem.slug}`)}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <CodeIcon
                      size={14}
                      className="shrink-0 text-muted-foreground"
                    />
                    <span className="truncate">{problem.title}</span>
                  </span>
                  <DifficultyBadge difficulty={problem.difficulty} />
                </CommandItem>
              ))}
              {!isLoading && results.length === 0 && (
                <CommandEmpty>No matching problems found.</CommandEmpty>
              )}
            </CommandGroup>

            <CommandGroup heading="Pages">
              <CommandItem value="home" onSelect={() => navigate("/")}>
                <HouseIcon size={14} className="text-muted-foreground" />
                <span>Home</span>
              </CommandItem>
              <CommandItem
                value="problems"
                onSelect={() => navigate("/problems")}
              >
                <CodeIcon size={14} className="text-muted-foreground" />
                <span>Problems</span>
              </CommandItem>
              <CommandItem
                value="contests"
                onSelect={() => navigate("/contests")}
              >
                <TrophyIcon size={14} className="text-muted-foreground" />
                <span>Contests</span>
              </CommandItem>
              {isAuthenticated && (
                <CommandItem
                  value="settings"
                  onSelect={() => navigate("/settings")}
                >
                  <GearIcon size={14} className="text-muted-foreground" />
                  <span>Settings</span>
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
