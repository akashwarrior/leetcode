"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TrashIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormActions, FormSection } from "./form-section";

type ContestProblemDraft = {
  problemId: string;
  order: number;
  points: number;
};

export type ContestFormInitial = {
  slug: string;
  title: string;
  description: string | null;
  startTime: string;
  endTime: string;
  isHidden: boolean;
  problems: ContestProblemDraft[];
};

function parseUtcInput(value: string, label: string): string {
  const normalized = value.length === 16 ? `${value}:00Z` : `${value}Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`${label} must be a valid UTC date and time.`);
  }
  return parsed.toISOString();
}

function toUtcInput(value: string) {
  return new Date(value).toISOString().slice(0, 16);
}

function defaultUtcRange() {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + 1);
  start.setUTCHours(15, 0, 0, 0);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  return {
    start: toUtcInput(start.toISOString()),
    end: toUtcInput(end.toISOString()),
  };
}

export function ContestForm({
  mode,
  contestId,
  problems,
  initial,
}: {
  mode: "create" | "edit";
  contestId?: string;
  problems: { id: string; title: string; slug: string }[];
  initial?: ContestFormInitial;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [defaultRange] = useState(() =>
    initial
      ? {
          start: toUtcInput(initial.startTime),
          end: toUtcInput(initial.endTime),
        }
      : defaultUtcRange(),
  );
  const [isHidden, setIsHidden] = useState(initial?.isHidden ?? true);
  const [rows, setRows] = useState<ContestProblemDraft[]>(
    initial?.problems ?? [],
  );

  const problemById = new Map(problems.map((problem) => [problem.id, problem]));
  const available = problems.filter(
    (problem) => !rows.some((row) => row.problemId === problem.id),
  );

  function addProblem(problemId: string | null) {
    if (!problemId) return;
    setRows((current) => {
      const nextOrder =
        current.reduce((max, row) => Math.max(max, row.order), 0) + 1;
      return [
        ...current,
        {
          problemId,
          order: nextOrder,
          points: nextOrder * 3,
        },
      ];
    });
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const slug = String(formData.get("slug") ?? "").trim();
    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const startTime = String(formData.get("startTime") ?? "");
    const endTime = String(formData.get("endTime") ?? "");

    setSaving(true);
    try {
      const startIso = parseUtcInput(startTime, "Start time");
      const endIso = parseUtcInput(endTime, "End time");
      if (new Date(endIso) <= new Date(startIso)) {
        throw new Error("End time must be after start time.");
      }

      const payload = {
        slug,
        title,
        description: description || null,
        startTime: startIso,
        endTime: endIso,
        isHidden,
        problems: rows.map((row) => ({
          problemId: row.problemId,
          order: Number(row.order),
          points: Number(row.points),
        })),
      };

      await apiFetch(
        mode === "create"
          ? "/api/admin/contests"
          : `/api/admin/contests/${contestId}`,
        {
          method: mode === "create" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      toast.success(mode === "create" ? "Contest created" : "Contest updated");
      router.push("/admin/contests");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save contest",
      );
    } finally {
      setSaving(false);
    }
  }

  const updateRow = (index: number, patch: Partial<ContestProblemDraft>) =>
    setRows((current) =>
      current.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)),
    );

  return (
    <form onSubmit={handleSubmit}>
      <FieldGroup className="gap-0">
        <FormSection index={1} title="Details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="contest-title">Title</FieldLabel>
              <Input
                id="contest-title"
                name="title"
                defaultValue={initial?.title ?? ""}
                placeholder="Weekly Contest 42"
                required
                disabled={saving}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="contest-slug">Slug</FieldLabel>
              <Input
                id="contest-slug"
                name="slug"
                defaultValue={initial?.slug ?? ""}
                placeholder="weekly-contest-42"
                required
                disabled={saving}
                className="font-mono"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="contest-start">Starts (UTC)</FieldLabel>
              <Input
                id="contest-start"
                name="startTime"
                type="datetime-local"
                defaultValue={defaultRange.start}
                required
                disabled={saving}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="contest-end">Ends (UTC)</FieldLabel>
              <Input
                id="contest-end"
                name="endTime"
                type="datetime-local"
                defaultValue={defaultRange.end}
                required
                disabled={saving}
              />
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="contest-description">Description</FieldLabel>
              <Textarea
                id="contest-description"
                name="description"
                defaultValue={initial?.description ?? ""}
                rows={3}
                disabled={saving}
              />
            </Field>
            <Field orientation="horizontal" className="sm:col-span-2">
              <Checkbox
                id="contest-hidden"
                checked={isHidden}
                onCheckedChange={(checked) => setIsHidden(Boolean(checked))}
                disabled={saving}
              />
              <FieldLabel htmlFor="contest-hidden" className="font-normal">
                Hidden until you publish it
              </FieldLabel>
            </Field>
          </div>
        </FormSection>

        <FormSection index={2} title="Problems">
          <Select value={null} onValueChange={addProblem}>
            <SelectTrigger aria-label="Add a problem" className="w-full">
              <SelectValue placeholder="Add a problem to the contest" />
            </SelectTrigger>
            <SelectContent>
              {available.length === 0 ? (
                <SelectItem value="none" disabled>
                  No more problems available
                </SelectItem>
              ) : (
                available.map((problem) => (
                  <SelectItem key={problem.id} value={problem.id}>
                    {problem.title}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>

          {rows.length === 0 ? (
            <FieldDescription>
              No problems yet — contests without problems can be saved and
              filled in later.
            </FieldDescription>
          ) : (
            <ItemGroup>
              {rows.map((row, index) => {
                const problem = problemById.get(row.problemId);
                return (
                  <Item
                    key={row.problemId}
                    variant="outline"
                    className="flex-wrap"
                  >
                    <ItemContent className="min-w-0">
                      <ItemTitle className="truncate">
                        {problem?.title ?? "Unknown problem"}
                      </ItemTitle>
                      <ItemDescription className="font-mono text-xs">
                        {problem?.slug}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Field
                        orientation="horizontal"
                        className="w-auto gap-1.5"
                      >
                        <FieldLabel htmlFor={`row-${index}-order`}>
                          #
                        </FieldLabel>
                        <Input
                          id={`row-${index}-order`}
                          type="number"
                          min={1}
                          max={20}
                          value={row.order}
                          onChange={(event) =>
                            updateRow(index, {
                              order: Number(event.target.value),
                            })
                          }
                          disabled={saving}
                          className="w-16 text-center font-mono"
                        />
                      </Field>
                      <Field
                        orientation="horizontal"
                        className="w-auto gap-1.5"
                      >
                        <FieldLabel htmlFor={`row-${index}-points`}>
                          Pts
                        </FieldLabel>
                        <Input
                          id={`row-${index}-points`}
                          type="number"
                          min={0}
                          max={10000}
                          value={row.points}
                          onChange={(event) =>
                            updateRow(index, {
                              points: Number(event.target.value),
                            })
                          }
                          disabled={saving}
                          className="w-20 text-center font-mono"
                        />
                      </Field>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        disabled={saving}
                        aria-label={`Remove ${problem?.title ?? "problem"}`}
                        onClick={() =>
                          setRows((current) =>
                            current.filter((_, i) => i !== index),
                          )
                        }
                      >
                        <TrashIcon />
                      </Button>
                    </ItemActions>
                  </Item>
                );
              })}
            </ItemGroup>
          )}
        </FormSection>
      </FieldGroup>

      <FormActions>
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={saving}
          onClick={() => router.push("/admin/contests")}
        >
          Cancel
        </Button>
        <Button type="submit" size="lg" disabled={saving}>
          {saving && <Spinner />}
          {mode === "create" ? "Create contest" : "Save changes"}
        </Button>
      </FormActions>
    </form>
  );
}
