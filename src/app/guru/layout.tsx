import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { menuFor } from "@/lib/menu";

// Admins also reach /guru/* (koreksi, soal, export) and keep their own menu there.
export default async function GuruLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("GURU", "ADMIN");
  return <AppShell nama={user.nama} role={user.role === "ADMIN" ? "ADMIN" : "GURU"} menu={await menuFor(user)}>{children}</AppShell>;
}
