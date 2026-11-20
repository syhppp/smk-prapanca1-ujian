import Nav from "@/components/Nav";
import { requireRole } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("ADMIN");
  return (
    <>
      <Nav title="Admin" nama={user.nama} links={[{ href: "/admin/pengguna", label: "Pengguna" }, { href: "/admin/ujian", label: "Ujian" }]} />
      <main className="mx-auto max-w-5xl p-4">{children}</main>
    </>
  );
}
