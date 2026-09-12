import { AdminNav } from "@/components/admin/admin-nav";
import { requireAdminPage } from "@/lib/auth/guards";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAdminPage();
  return (
    <div className="pb-12">
      <AdminNav />
      {children}
    </div>
  );
}
