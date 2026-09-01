import { notFound } from "next/navigation";
import { getUserPublicProfile } from "@/lib/users/queries";
import { ProfileOverview } from "@/components/profile/profile-overview";

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const profile = await getUserPublicProfile(username);

  if (!profile) {
    notFound();
  }

  return <ProfileOverview profile={profile} />;
}
