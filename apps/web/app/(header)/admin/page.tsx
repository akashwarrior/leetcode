import Link from "next/link";
import {
  ArrowRightIcon,
  ListChecksIcon,
  TrophyIcon,
} from "@phosphor-icons/react/ssr";
import { requireAdminPage } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { PageTitle } from "@/components/shared/page-heading";
import { PixelPrint } from "@/components/shared/pixel-print";
import { SectionTitle } from "@/components/shared/section-header";
import { Button } from "@/components/ui/button";

export default async function AdminDashboardPage() {
  await requireAdminPage();
  const [problemCount, hiddenProblemCount, contestCount, submissionCount] =
    await Promise.all([
      prisma.problem.count(),
      prisma.problem.count({ where: { isHidden: true } }),
      prisma.contest.count(),
      prisma.submission.count(),
    ]);

  const stats = [
    {
      label: "Problems",
      value: problemCount,
      detail: `${hiddenProblemCount} hidden`,
    },
    { label: "Contests", value: contestCount, detail: "all rounds" },
    { label: "Submissions", value: submissionCount, detail: "all time" },
  ];

  return (
    <div>
      <header className="flex items-center justify-between gap-4 rounded-2xl bg-primary p-6 text-primary-foreground sm:py-6 sm:pr-[6%] sm:pl-[4%] [&>svg]:w-[27%] [&>svg]:max-w-55 [&>svg]:shrink-0 sm:[&>svg]:w-[21%]">
        <div>
          <PageTitle className="after:text-current">Admin</PageTitle>
          <p className="mt-2.5 text-sm text-pretty sm:text-base">
            Manage the problem library and contest schedule.
          </p>
        </div>
        <PixelPrint motif="terminal" />
      </header>
      <dl className="grid grid-cols-3 border-b py-5.5 sm:py-9">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="not-first:border-l not-first:pl-[8%] sm:not-first:pl-[12%]"
          >
            <dt className="text-xs font-medium sm:text-[15px]">{stat.label}</dt>
            <dd className="text-[clamp(28px,3.6vw,46px)] leading-[1.35] font-[560] tracking-[-0.065em]">
              {stat.value.toLocaleString()}
            </dd>
            <dd className="text-xs text-muted-foreground sm:text-[13px]">
              {stat.detail}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-10 grid gap-7.5 sm:grid-cols-2 sm:gap-10.5">
        {[
          {
            path: "problems",
            title: "Problems",
            create: "New problem",
            description: "Edit statements, test cases, and starter code.",
            Icon: ListChecksIcon,
          },
          {
            path: "contests",
            title: "Contests",
            create: "New contest",
            description: "Schedule rounds, select problems, and set scores.",
            Icon: TrophyIcon,
          },
        ].map(({ path, title, create, description, Icon }) => (
          <section key={path}>
            <SectionTitle className="flex items-center gap-3">
              <Icon className="text-primary" />
              {title}
            </SectionTitle>
            <p className="mt-2.5 text-[15px] text-muted-foreground">
              {description}
            </p>
            <div className="mt-5 flex items-center gap-2">
              <Button
                size="lg"
                nativeButton={false}
                render={<Link href={`/admin/${path}/new`} />}
              >
                {create}
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
              <Button
                size="lg"
                variant="ghost"
                nativeButton={false}
                render={<Link href={`/admin/${path}`} />}
              >
                Manage
              </Button>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
