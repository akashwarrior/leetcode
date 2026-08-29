import { getServerSession } from "@/lib/auth/guards";
import { SiteHeader } from "@/components/layout/header";

// Everything behind the site header depends on the session, so render per request.
export const dynamic = "force-dynamic";

export default async function HeaderLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession();

  return (
    <>
      <SiteHeader initialUser={session?.user ?? null} />
      <main className="app-width pt-8 pb-11 sm:pt-[clamp(36px,4vw,64px)]">
        {children}
      </main>
    </>
  );
}
