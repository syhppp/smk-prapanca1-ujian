import Nav from "@/components/Nav";
import { requireRole } from "@/lib/auth";

export default async function GuruLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("GURU", "ADMIN");
  const links = [{ href: "/guru", label: "Ujian saya" }, { href: "/guru/ujian/baru", label: "Buat ujian" }];
  if (user.role === "ADMIN") links.push({ href: "/admin/ujian", label: "Kembali ke Admin" });
  return (
    <>
      <Nav title="Guru" nama={user.nama} links={links} />
      <main className="mx-auto max-w-5xl p-4">{children}</main>
    </>
  );
}
