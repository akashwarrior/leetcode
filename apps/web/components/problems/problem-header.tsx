"use client";

import { RoundBar, type RoundInfo } from "@/components/contests/round-bar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import Link from "next/link";
import {
  ArrowUpRightIcon,
  ListBulletsIcon,
  TerminalWindowIcon,
} from "@phosphor-icons/react";
import { brandName } from "@/lib/brand";
import { Brand } from "@/components/shared/brand";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useExecution } from "./execution-context";

export function ProblemHeader({
  title,
  round,
}: {
  title: string;
  round?: RoundInfo;
}) {
  const { pending, run, submit, languages, language, setLanguageId } =
    useExecution();

  const actions = (
    <div className="flex min-w-0 items-center gap-1.5 md:gap-2.5">
      <Select
        items={languages.map(({ id, name }) => ({ value: id, label: name }))}
        value={language?.id ?? ""}
        onValueChange={(value) => {
          if (value) setLanguageId(value);
        }}
      >
        <SelectTrigger
          aria-label="Language"
          className="min-w-0 max-md:flex-1 md:w-32"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {languages.map((item) => (
            <SelectItem key={item.id} value={item.id}>
              {item.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant="outline"
        disabled={!language || Boolean(pending)}
        onClick={() => run()}
      >
        {pending === "run" ? <Spinner /> : <TerminalWindowIcon weight="bold" />}
        Run
      </Button>
      <Button disabled={!language || Boolean(pending)} onClick={submit}>
        Submit
        {pending === "submit" ? (
          <Spinner data-icon="inline-end" />
        ) : (
          <ArrowUpRightIcon data-icon="inline-end" />
        )}
      </Button>
    </div>
  );
  if (round) return <RoundBar round={round}>{actions}</RoundBar>;

  return (
    <header className="flex shrink-0 flex-col items-stretch gap-2.5 border-b bg-card px-[5%] py-3 md:flex-row md:items-center md:justify-between md:gap-4 md:px-6 md:py-3.5">
      <div className="flex min-w-0 items-center gap-2.5 text-sm font-medium">
        <Link
          href="/"
          prefetch={false}
          aria-label={`${brandName} home`}
          className="shrink-0"
        >
          <Brand />
        </Link>
        <Separator orientation="vertical" className="mx-1 h-5 self-center" />
        <Breadcrumb className="min-w-0">
          <BreadcrumbList className="flex-nowrap">
            <BreadcrumbItem>
              <BreadcrumbLink
                render={<Link href="/problems" prefetch={false} />}
                className="flex items-center gap-1.5"
              >
                <ListBulletsIcon />
                Problems
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="max-lg:hidden" />
            <BreadcrumbItem className="min-w-0 max-lg:hidden">
              <BreadcrumbPage className="truncate">{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="ml-auto md:ml-1">
          <ThemeToggle />
        </div>
      </div>
      {actions}
    </header>
  );
}
