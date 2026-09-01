import { progressPercent } from "@/lib/format";
import { DifficultyBadge } from "@/components/shared/difficulty-badge";
import { Progress } from "@/components/ui/progress";

type Counts = { easy: number; medium: number; hard: number };

export function SolveProgress({
  solved,
  totals,
}: {
  solved: Counts;
  totals: Counts;
}) {
  return (
    <div className="grid gap-4">
      {(["easy", "medium", "hard"] as const).map((key) => (
        <div key={key}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <DifficultyBadge difficulty={key.toUpperCase()} />
            <span className="text-sm tabular-nums text-muted-foreground">
              <strong className="font-medium text-foreground">
                {solved[key]}
              </strong>{" "}
              / {totals[key]}
            </span>
          </div>
          <Progress
            aria-label={`${key} problems solved`}
            value={progressPercent(solved[key], totals[key])}
          />
        </div>
      ))}
    </div>
  );
}
