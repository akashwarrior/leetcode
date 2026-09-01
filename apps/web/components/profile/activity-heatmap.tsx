"use client";

import { useMemo, useState } from "react";
import type { Activity } from "@/lib/db";
import { cn } from "cn";

const DAYS_IN_HEATMAP = 364;

const DAYS = ["", "Mon", "", "Wed", "", "Fri", ""] as const;
const LEVELS = [
  { min: 0, max: 0, bg: "bg-muted", label: "No activity" },
  { min: 1, max: 1, bg: "bg-primary/25", label: "1 submission" },
  { min: 2, max: 2, bg: "bg-primary/40", label: "2 submissions" },
  { min: 3, max: 3, bg: "bg-primary/60", label: "3 submissions" },
  { min: 4, max: Infinity, bg: "bg-primary", label: "4+ submissions" },
] as const;

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const CELL_SIZE = 11;
const GAP = 2;
const DAY_LABEL_WIDTH = 28;
const WEEK_WIDTH = CELL_SIZE + GAP;

type ActivityEntry = Pick<Activity, "date" | "submissionCount">;

function getLevel(count: number) {
  return LEVELS.find((l) => count >= l.min && count <= l.max) ?? LEVELS[0];
}

function getWeeks(data: ActivityEntry[]) {
  const countByDate = new Map(
    data.map((d) => [
      new Date(d.date).toISOString().split("T")[0],
      d.submissionCount,
    ]),
  );

  // Align buckets to UTC midnight to match Activity.date storage in Postgres.
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const cursor = new Date(today);
  cursor.setUTCDate(cursor.getUTCDate() - DAYS_IN_HEATMAP);
  const firstDay = cursor.getUTCDay();

  const weeks: ActivityEntry[][] = [];
  let week: ActivityEntry[] = [];

  while (cursor <= today) {
    const key = cursor.toISOString().split("T")[0];
    week.push({
      date: new Date(cursor),
      submissionCount: countByDate.get(key) ?? 0,
    });
    if (cursor.getUTCDay() === 6) {
      weeks.push(week);
      week = [];
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  if (week.length) weeks.push(week);
  return { weeks, firstDay };
}

export function ActivityHeatmap({ data }: { data: ActivityEntry[] }) {
  const { weeks, firstDay } = useMemo(() => getWeeks(data), [data]);
  const [tooltip, setTooltip] = useState<{
    date: string;
    count: number;
    x: number;
    y: number;
  } | null>(null);

  const totalSubmissions = useMemo(
    () => data.reduce((sum, day) => sum + day.submissionCount, 0),
    [data],
  );

  const maxStreak = useMemo(() => {
    let max = 0;
    let current = 0;
    for (const week of weeks) {
      for (const day of week) {
        current = day.submissionCount > 0 ? current + 1 : 0;
        max = Math.max(max, current);
      }
    }
    return max;
  }, [weeks]);

  const monthLabels = useMemo(() => {
    const labels: { label: string; weekIndex: number }[] = [];
    let lastMonth = -1;
    weeks.forEach((week, weekIndex) => {
      const firstDay = week[0];
      if (firstDay && firstDay.date.getUTCMonth() !== lastMonth) {
        lastMonth = firstDay.date.getUTCMonth();
        labels.push({ label: MONTHS_SHORT[lastMonth]!, weekIndex });
      }
    });
    return labels;
  }, [weeks]);

  return (
    <div className="flex flex-col gap-3 overflow-hidden">
      <div className="flex gap-5 text-xs text-muted-foreground">
        <span>
          <span className="font-semibold text-foreground">
            {totalSubmissions}
          </span>{" "}
          submissions
        </span>
        <span>
          Longest streak{" "}
          <span className="font-semibold text-foreground">{maxStreak}</span>{" "}
          days
        </span>
      </div>

      <div className="overflow-x-auto pb-1" dir="rtl">
        <div className="relative w-max" dir="ltr">
          <div
            className="mb-1.5 flex h-3"
            style={{
              width: `${DAY_LABEL_WIDTH + weeks.length * WEEK_WIDTH}px`,
            }}
          >
            <span
              aria-hidden="true"
              className="sticky left-0 z-10 h-4 bg-background"
              style={{ width: DAY_LABEL_WIDTH }}
            />
            {monthLabels.map(({ label, weekIndex }, index) => (
              <span
                key={index}
                className="absolute text-[11px] font-medium text-muted-foreground"
                style={{
                  left: `${DAY_LABEL_WIDTH + weekIndex * WEEK_WIDTH}px`,
                }}
              >
                {label}
              </span>
            ))}
          </div>

          <div className="flex">
            <div
              className="sticky left-0 z-10 flex flex-col justify-around bg-background text-[10px] leading-none font-medium text-muted-foreground"
              style={{
                width: `${DAY_LABEL_WIDTH}px`,
                height: `${7 * CELL_SIZE + 6 * GAP}px`,
              }}
            >
              {DAYS.map((day, index) => (
                <div key={index} className="pr-1.5 text-right">
                  {day}
                </div>
              ))}
            </div>

            <div className="flex gap-0.5">
              {weeks.map((week, wi) => (
                <div
                  key={wi}
                  className="flex flex-col gap-0.5"
                  style={{ paddingTop: wi === 0 ? firstDay * WEEK_WIDTH : 0 }}
                >
                  {week.map(({ date, submissionCount }, idx) => {
                    const level = getLevel(submissionCount);
                    return (
                      <div
                        key={idx}
                        className={cn(
                          "size-[11px] cursor-pointer rounded-[2px] transition-transform duration-150 hover:scale-110",
                          level.bg,
                        )}
                        onMouseEnter={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setTooltip({
                            date: date.toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                              timeZone: "UTC",
                            }),
                            count: submissionCount,
                            x: Math.min(
                              innerWidth - 84,
                              Math.max(84, rect.left + rect.width / 2),
                            ),
                            y: rect.top - 8,
                          });
                        }}
                        onMouseLeave={() => setTooltip(null)}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
        <span className="mr-0.5 font-medium">Less</span>
        {LEVELS.map((level, index) => (
          <div
            key={index}
            className={cn("size-2.5 rounded-sm", level.bg)}
            title={level.label}
          />
        ))}
        <span className="ml-0.5 font-medium">More</span>
      </div>

      {tooltip !== null && (
        <div
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <div className="flex items-center gap-2">
            <span className="font-semibold tabular-nums text-foreground">
              {tooltip.count}
            </span>
            <span className="text-muted-foreground">
              submission{tooltip.count !== 1 ? "s" : ""}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {tooltip.date}
          </div>
        </div>
      )}
    </div>
  );
}
