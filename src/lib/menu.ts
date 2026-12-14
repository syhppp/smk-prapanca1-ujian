import type { User } from "@prisma/client";
import prisma from "@/lib/db";
import { whereBerjalan } from "@/lib/attempt";
import type { MenuItem } from "@/components/AppShell";

/** Sidebar items for the signed-in admin or guru. Pantau shows a red badge for locked students, else the live count. */
export async function menuFor(user: User): Promise<MenuItem[]> {
  if (user.role === "GURU")
    return [
      { href: "/guru", label: "Ujian saya", short: "Ujian", icon: "clip" },
      { href: "/guru/ujian/baru", label: "Buat ujian", short: "Buat", icon: "plus" },
      { href: "/guru/hasil", label: "Hasil & koreksi", short: "Hasil", icon: "file" },
      { href: "/guru/materi", label: "Materi", short: "Materi", icon: "book" },
    ];
  const berjalan = whereBerjalan(new Date());
  const [aktif, terkunci] = await Promise.all([
    prisma.attempt.count({ where: berjalan }),
    prisma.attempt.count({ where: { ...berjalan, terkunci: true } }),
  ]);
  return [
    { href: "/admin", label: "Ringkasan", short: "Ringkasan", icon: "home" },
    { href: "/admin/ujian", label: "Daftar ujian", short: "Ujian", icon: "clip" },
    { href: "/admin/pantau", label: "Pantau ujian", short: "Pantau", icon: "radio", badge: terkunci || aktif, badgeLive: !terkunci },
    { href: "/admin/hasil", label: "Hasil & penilaian", short: "Hasil", icon: "file" },
    { href: "/guru/materi", label: "Materi", short: "Materi", icon: "book" },
    { href: "/admin/pengguna", label: "Pengguna", short: "Pengguna", icon: "users" },
  ];
}
