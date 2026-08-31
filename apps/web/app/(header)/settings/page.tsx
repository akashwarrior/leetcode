import Link from "next/link";
import { redirect } from "next/navigation";
import type { Icon } from "@phosphor-icons/react";
import {
  ArrowUpRightIcon,
  PaintBrushIcon,
  ShieldIcon,
  UserIcon,
} from "@phosphor-icons/react/ssr";
import { getServerSession } from "@/lib/auth/guards";
import { AppearanceSettingsTab } from "@/components/settings/appearance-settings-tab";
import { ProfileSettingsTab } from "@/components/settings/profile-settings-tab";
import { SecuritySettingsTab } from "@/components/settings/security-settings-tab";
import { PageTitle } from "@/components/shared/page-heading";
import { PixelPrint } from "@/components/shared/pixel-print";
import { SectionTitle } from "@/components/shared/section-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Tab = "profile" | "security" | "appearance";

const TABS: { id: Tab; label: string; icon: Icon }[] = [
  { id: "profile", label: "Profile", icon: UserIcon },
  { id: "security", label: "Security", icon: ShieldIcon },
  { id: "appearance", label: "Appearance", icon: PaintBrushIcon },
];

export default async function SettingsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string | string[] }>;
}) {
  const session = await getServerSession();

  if (!session) {
    redirect("/sign-in");
  }

  const rawTab = (await searchParams)?.tab;
  const tabParam = Array.isArray(rawTab) ? rawTab[0] : rawTab;
  const defaultTab: Tab =
    tabParam === "security" || tabParam === "appearance" ? tabParam : "profile";

  return (
    <div className="mx-auto max-w-250 pb-9">
      <header className="mb-6.5 flex flex-wrap items-center justify-between gap-4 md:mb-9.5">
        <PageTitle>Settings</PageTitle>
        <Button
          variant="link"
          nativeButton={false}
          render={<Link href={`/u/${session.user.username}`} />}
        >
          View profile
          <ArrowUpRightIcon data-icon="inline-end" />
        </Button>
      </header>
      <Tabs
        defaultValue={defaultTab}
        orientation="vertical"
        className="flex-col gap-7.5 md:grid md:grid-cols-[24%_1fr] md:gap-[8%]"
      >
        <aside>
          <div className="mb-4 grid aspect-[1.7] place-items-center rounded-xl bg-primary text-primary-foreground max-md:hidden [&_svg]:w-[62%]">
            <PixelPrint motif="gear" />
          </div>
          <TabsList className="w-full max-md:flex-row md:bg-transparent md:p-0">
            {TABS.map((t) => (
              <TabsTrigger
                value={t.id}
                key={t.id}
                className="md:h-11 md:flex-none md:px-3.5 md:text-[15px] md:data-active:bg-foreground md:data-active:text-background md:data-active:shadow-none max-sm:[&_svg]:hidden max-md:justify-center"
              >
                <t.icon />
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </aside>

        <div className="min-w-0">
          {TABS.map(({ id, label }) => (
            <TabsContent key={id} value={id}>
              <SectionTitle className="mb-6 text-[25px] md:text-[29px]">
                {label}
              </SectionTitle>
              {id === "profile" ? (
                <ProfileSettingsTab user={session.user} />
              ) : id === "security" ? (
                <SecuritySettingsTab user={session.user} />
              ) : (
                <AppearanceSettingsTab />
              )}
            </TabsContent>
          ))}
        </div>
      </Tabs>
    </div>
  );
}
