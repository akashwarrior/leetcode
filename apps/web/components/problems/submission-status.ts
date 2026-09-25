import {
  CheckCircleIcon,
  ClockIcon,
  CpuIcon,
  SpinnerIcon,
  WarningIcon,
  XCircleIcon,
  type Icon,
} from "@phosphor-icons/react";
import type { SubmissionStatus } from "@/lib/db";

type StatusDisplayConfig = {
  color: string;
  bg: string;
  border: string;
  icon: Icon;
};

const errorStatus = {
  color: "text-destructive",
  bg: "bg-destructive/10",
  border: "border-destructive/20",
  icon: WarningIcon,
};

export const SUBMISSION_STATUS_CONFIG: Record<
  SubmissionStatus,
  StatusDisplayConfig
> = {
  QUEUED: {
    color: "text-muted-foreground",
    bg: "bg-muted/40",
    border: "border-border",
    icon: SpinnerIcon,
  },
  RUNNING: {
    color: "text-muted-foreground",
    bg: "bg-muted/40",
    border: "border-border",
    icon: SpinnerIcon,
  },
  ACCEPTED: {
    color: "text-success",
    bg: "bg-success/10",
    border: "border-success/20",
    icon: CheckCircleIcon,
  },
  WRONG_ANSWER: {
    color: "text-destructive",
    bg: "bg-destructive/10",
    border: "border-destructive/20",
    icon: XCircleIcon,
  },
  TIME_LIMIT_EXCEEDED: {
    color: "text-warning",
    bg: "bg-warning/10",
    border: "border-warning/20",
    icon: ClockIcon,
  },
  MEMORY_LIMIT_EXCEEDED: {
    color: "text-warning",
    bg: "bg-warning/10",
    border: "border-warning/20",
    icon: CpuIcon,
  },
  RUNTIME_ERROR: errorStatus,
  COMPILATION_ERROR: errorStatus,
  JUDGE_ERROR: errorStatus,
};
