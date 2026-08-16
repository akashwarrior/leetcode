"use client";

import useSWRInfinite from "swr/infinite";
import { apiFetch, type PaginatedResponse } from "@/lib/api";

/** Infinite list over an offset-paginated API endpoint. Pass `null` to pause. */
export function usePaginated<T>(
  url: string | null,
  pageSize: number,
  {
    initialPage,
    scope,
  }: { initialPage?: PaginatedResponse<T>; scope?: string } = {},
) {
  const { data, error, size, setSize, isLoading, mutate } = useSWRInfinite<
    PaginatedResponse<T>
  >(
    (pageIndex, previous) => {
      if (!url || (previous && !previous.hasMore)) return null;
      const [path, query] = url.split("?");
      const params = new URLSearchParams(query);
      params.set("offset", String(pageIndex * pageSize));
      params.set("limit", String(pageSize));
      return [`${path}?${params}`, scope] as const;
    },
    ([pageUrl]) => apiFetch<PaginatedResponse<T>>(pageUrl),
    {
      fallbackData: initialPage && [initialPage],
      revalidateFirstPage: !initialPage,
      revalidateOnFocus: false,
    },
  );

  return {
    items: data?.flatMap((page) => page.items) ?? [],
    total: data?.[0]?.total ?? 0,
    hasMore: Boolean(data?.at(-1)?.hasMore),
    isLoading,
    isLoadingMore:
      isLoading || (size > 0 && !!data && data[size - 1] === undefined),
    error,
    loadMore: () => setSize((current) => current + 1),
    mutate,
  };
}
