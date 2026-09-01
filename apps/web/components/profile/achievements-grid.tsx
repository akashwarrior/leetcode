import {
  ChartBarIcon,
  CheckCircleIcon,
  CodeIcon,
  FireIcon,
  LightningIcon,
  MedalIcon,
  TrendUpIcon,
  TrophyIcon,
} from "@phosphor-icons/react/ssr";
import type { Achievement } from "@/lib/users/achievements";
import { cn } from "cn";

const ACHIEVEMENT_ICONS: Record<string, typeof TrophyIcon> = {
  "first-solve": CheckCircleIcon,
  "ten-solves": LightningIcon,
  "fifty-solves": ChartBarIcon,
  "hard-hitter": MedalIcon,
  "streak-7": FireIcon,
  "streak-30": FireIcon,
  "first-contest": TrophyIcon,
  "expert-tier": TrendUpIcon,
  polyglot: CodeIcon,
};

export function AchievementsGrid({
  achievements,
  className,
}: {
  achievements: Achievement[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-5 xl:grid-cols-9",
        className,
      )}
    >
      {achievements.map((achievement) => {
        const Icon = ACHIEVEMENT_ICONS[achievement.id] ?? TrophyIcon;
        return (
          <div
            key={achievement.id}
            className="flex flex-col items-center gap-1.5 text-center"
            title={`${achievement.description}${
              achievement.unlocked
                ? " — unlocked"
                : ` (${achievement.progress}/${achievement.target})`
            }`}
          >
            <span
              className={cn(
                "relative grid w-[min(52px,100%)] place-items-center",
                achievement.unlocked
                  ? "text-primary-foreground"
                  : "text-border [&>svg:last-child]:text-muted-foreground",
              )}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 58 62"
                fill="none"
                stroke="currentColor"
                className="w-full"
                strokeWidth="1.8"
                strokeLinejoin="miter"
              >
                <path
                  d="M5 8H53V40H47V46H41V52H34V58H24V52H17V46H11V40H5Z"
                  fill="currentColor"
                />
                <path
                  d="M5 4H53V36H47V42H41V48H34V54H24V48H17V42H11V36H5Z"
                  className={
                    achievement.unlocked ? "fill-primary" : "fill-muted"
                  }
                />
                <path
                  d="M11 10H47V30H41V36H35V42H23V36H17V30H11Z"
                  className={
                    achievement.unlocked ? "fill-background/25" : "fill-card"
                  }
                  stroke="none"
                />
              </svg>
              <Icon
                className="absolute -translate-y-1"
                size={22}
                weight={achievement.unlocked ? "fill" : "regular"}
              />
            </span>
            <span
              className={cn(
                "text-xs leading-tight font-medium",
                achievement.unlocked
                  ? "text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {achievement.name}
            </span>
            {!achievement.unlocked && (
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                {achievement.progress}/{achievement.target}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
