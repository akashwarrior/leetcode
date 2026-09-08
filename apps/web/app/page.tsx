import { getServerSession } from "@/lib/auth/guards";
import { Dashboard } from "@/components/home/dashboard";
import { Landing } from "@/components/home/landing";
import HeaderLayout from "./(header)/layout";

export default async function HomePage() {
  const session = await getServerSession();

  if (!session) return <Landing />;

  return (
    <HeaderLayout>
      <Dashboard user={session.user} />
    </HeaderLayout>
  );
}
