export type Achievement = {
  id: string;
  name: string;
  description: string;
  target: number;
  progress: number;
  unlocked: boolean;
};

type AchievementMetrics = {
  totalSolved: number;
  hardSolved: number;
  streak: number;
  contestsJoined: number;
  rating: number;
  languagesUsed: number;
};

type AchievementDefinition = {
  id: string;
  name: string;
  description: string;
  target: number;
  measure: (metrics: AchievementMetrics) => number;
};

const ACHIEVEMENT_DEFINITIONS: readonly AchievementDefinition[] = [
  {
    id: "first-solve",
    name: "First Blood",
    description: "Solve your first problem.",
    target: 1,
    measure: (m) => m.totalSolved,
  },
  {
    id: "ten-solves",
    name: "Getting Warmed Up",
    description: "Solve 10 distinct problems.",
    target: 10,
    measure: (m) => m.totalSolved,
  },
  {
    id: "fifty-solves",
    name: "Problem Grinder",
    description: "Solve 50 distinct problems.",
    target: 50,
    measure: (m) => m.totalSolved,
  },
  {
    id: "hard-hitter",
    name: "Hard Hitter",
    description: "Solve a Hard problem.",
    target: 1,
    measure: (m) => m.hardSolved,
  },
  {
    id: "streak-7",
    name: "Consistent",
    description: "Maintain a 7-day solving streak.",
    target: 7,
    measure: (m) => m.streak,
  },
  {
    id: "streak-30",
    name: "Unstoppable",
    description: "Maintain a 30-day solving streak.",
    target: 30,
    measure: (m) => m.streak,
  },
  {
    id: "first-contest",
    name: "First Contest",
    description: "Compete in a rated contest.",
    target: 1,
    measure: (m) => m.contestsJoined,
  },
  {
    id: "expert-tier",
    name: "Expert Tier",
    description: "Reach a contest rating of 1600.",
    target: 1600,
    measure: (m) => m.rating,
  },
  {
    id: "polyglot",
    name: "Polyglot",
    description: "Submit accepted code in 3 languages.",
    target: 3,
    measure: (m) => m.languagesUsed,
  },
];

export function buildAchievements(metrics: AchievementMetrics): Achievement[] {
  return ACHIEVEMENT_DEFINITIONS.map((def) => {
    const raw = def.measure(metrics);
    const progress = Math.min(raw, def.target);
    return {
      id: def.id,
      name: def.name,
      description: def.description,
      target: def.target,
      progress,
      unlocked: raw >= def.target,
    };
  });
}
