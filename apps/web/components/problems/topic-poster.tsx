import type { ReactNode } from "react";
import type { topics } from "@/components/shared/topics";
import { cn } from "cn";

type Topic = (typeof topics)[number]["tag"];

export type TopicPosterTone = "primary" | "ink" | "muted";

const TONE_STYLES: Record<TopicPosterTone, { shape: string; edge: string }> = {
  primary: {
    shape: "fill-foreground stroke-primary",
    edge: "stroke-foreground",
  },
  ink: {
    shape: "fill-primary stroke-foreground dark:stroke-card",
    edge: "stroke-primary",
  },
  muted: {
    shape: "fill-foreground stroke-muted",
    edge: "stroke-foreground",
  },
};

// Repeat the silhouette diagonally to give the print a striped edge.
function Stack({
  children,
  className,
  depth = 6,
}: {
  children: ReactNode;
  className: string;
  depth?: number;
}) {
  return (
    <g className={className} strokeWidth="1.3">
      {Array.from({ length: depth + 1 }, (_, i) => (
        <g
          key={i}
          transform={`translate(${(depth - i) * 3} ${(i - depth) * 3.5})`}
        >
          {children}
        </g>
      ))}
    </g>
  );
}

function Network({
  tree,
  shapeClassName,
  edgeClassName,
}: {
  tree: boolean;
  shapeClassName: string;
  edgeClassName: string;
}) {
  const nodes = tree
    ? [
        [81, 29],
        [41, 82],
        [121, 82],
        [17, 139],
        [62, 139],
        [100, 139],
        [145, 139],
      ]
    : [
        [22, 78],
        [77, 35],
        [139, 63],
        [102, 132],
        [34, 142],
      ];
  const edges = tree
    ? [
        [0, 1],
        [0, 2],
        [1, 3],
        [1, 4],
        [2, 5],
        [2, 6],
      ]
    : [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 0],
        [0, 3],
        [1, 3],
      ];
  return (
    <>
      <g className={edgeClassName} strokeWidth="3.4">
        {edges.map(([from, to]) => (
          <line
            key={from + "-" + to}
            x1={nodes[from][0]}
            y1={nodes[from][1]}
            x2={nodes[to][0]}
            y2={nodes[to][1]}
          />
        ))}
      </g>
      {nodes.map(([x, y]) => (
        <Stack key={x} depth={3} className={shapeClassName}>
          <circle cx={x} cy={y} r={tree ? 13 : 16} />
        </Stack>
      ))}
    </>
  );
}

function Artwork({ tag, tone }: { tag: Topic; tone: TopicPosterTone }) {
  const { shape, edge } = TONE_STYLES[tone];

  switch (tag) {
    case "Array":
      return (
        <g transform="translate(9 14) skewY(13)">
          {[55, 90, 67, 104].map((height, i) => (
            <Stack key={i} className={shape}>
              <rect x={i * 34} y={112 - height} width="29" height={height} />
            </Stack>
          ))}
        </g>
      );
    case "Graph":
    case "Tree":
      return (
        <Network
          tree={tag === "Tree"}
          shapeClassName={shape}
          edgeClassName={edge}
        />
      );
    case "Binary Search":
      return (
        <>
          <Stack className={shape}>
            <path
              fillRule="evenodd"
              d="M63 31a51 51 0 1 0 27 94l37 32 17-20-37-31a51 51 0 0 0-44-75Zm0 23a28 28 0 1 1 0 56 28 28 0 1 1 0-56Z"
            />
          </Stack>
          <rect x="64" y="64" width="15" height="15" className="fill-primary" />
        </>
      );
    case "Hash Table":
      return (
        <Stack className={shape}>
          <path
            transform="translate(37 29) skewX(-12)"
            fillRule="evenodd"
            d="M19 0h24v24h26V0h24v24h20v23H93v24h20v23H93v24H69V94H43v24H19V94H0V71h19V47H0V24h19Zm24 47v24h26V47Z"
          />
        </Stack>
      );
    case "Two Pointers":
      return (
        <g transform="translate(5 30) skewY(12)">
          <Stack className={shape}>
            <path d="M0 26h31V5l38 39-38 39V62H0Z" />
          </Stack>
          <Stack className={shape}>
            <path
              transform="translate(150 12) scale(-1 1)"
              d="M0 26h31V5l38 39-38 39V62H0Z"
            />
          </Stack>
        </g>
      );
  }
}

export function TopicPoster({
  tag,
  tone,
  className,
}: {
  tag: Topic;
  tone: TopicPosterTone;
  className?: string;
}) {
  return (
    <svg aria-hidden="true" className={cn(className)} viewBox="0 0 174 164">
      <Artwork tag={tag} tone={tone} />
    </svg>
  );
}
