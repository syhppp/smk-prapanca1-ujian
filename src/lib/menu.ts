import type { User } from "@prisma/client";
import prisma from "@/lib/db";
import type { MenuItem } from "@/components/AppShell";

/** Sidebar items for the signed-in admin or guru. Pantau shows a red badge for locked students, else the live count. */
export async function menuFor(user: User): Promise<MenuItem[]> {
  if (user.role === "GURU")
    return [
      { href: "/guru", label: "Ujian saya", icon: "clip" },
      { href: "/guru/ujian/baru", label: "Buat ujian", icon: "plus" },
      { href: "/guru/hasil", label: "Hasil & koreksi", icon: "file" },
    ];
  const [aktif, terkunci] = await Promise.all([
    prisma.attempt.count({ where: { status: "BERJALAN", batasWaktu: { gt: new Date() } } }),
    prisma.attempt.count({ where: { status: "BERJALAN", terkunci: true, batasWaktu: { gt: new Date() } } }),
  ]);
  return [
    { href: "/admin", label: "Ringkasan", icon: "home" },
    { href: "/admin/ujian", label: "Daftar ujian", icon: "clip" },
    { href: "/admin/pantau", label: "Pantau ujian", icon: "radio", badge: terkunci || aktif, badgeLive: !terkunci },
    { href: "/admin/hasil", label: "Hasil & penilaian", icon: "file" },
    { href: "/admin/pengguna", label: "Pengguna", icon: "users" },
  ];
}
