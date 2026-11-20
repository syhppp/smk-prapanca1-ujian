import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { menuFor } from "@/lib/menu";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("ADMIN");
  return <AppShell nama={user.nama} role="ADMIN" menu={await menuFor(user)}>{children}</AppShell>;
}
