import { CheckCircleIcon, CircleIcon } from "@phosphor-icons/react/ssr";
import { cn } from "cn";

type ProblemStatusIconProps = {
  status?: string;
  size?: number;
  className?: string;
};

export function ProblemStatusIcon({
  status,
  size = 14,
  className,
}: ProblemStatusIconProps) {
  if (status === "SOLVED") {
    return (
      <CheckCircleIcon
        size={size}
        className={cn("shrink-0 text-success", className)}
      />
    );
  }
  if (status === "ATTEMPTED") {
    return (
      <CircleIcon
        size={size}
        className={cn("shrink-0 text-warning", className)}
      />
    );
  }
  return (
    <CircleIcon
      size={size}
      className={cn("shrink-0 text-muted-foreground", className)}
    />
  );
}
