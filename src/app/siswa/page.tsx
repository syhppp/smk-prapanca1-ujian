import Link from "next/link";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import Nav from "@/components/Nav";
import { statusEfektif } from "@/lib/attempt";

const BADGE = {
  BERJALAN: ["Sedang dikerjakan", "bg-amber-100 text-amber-800"],
  SELESAI: ["Selesai", "bg-green-100 text-green-800"],
  DIPUTUS: ["Diputus", "bg-red-100 text-red-800"],
} as const;

export default async function SiswaHome() {
  const user = await requireRole("SISWA");
  const now = new Date();
  const exams = await prisma.exam.findMany({
    where: { kelas: { has: user.kelas ?? "" }, mulai: { lte: now }, selesai: { gte: now } },
    orderBy: { mulai: "asc" },
    include: { attempts: { where: { userId: user.id } } },
  });
  return (
    <>
      <Nav title="Ujian" nama={`${user.nama} · ${user.kelas ?? ""}`} links={[]} />
      <main className="mx-auto max-w-xl space-y-3 p-4">
        <h1 className="text-xl font-bold">Ujian hari ini</h1>
        {exams.length === 0 && <p className="text-slate-600">Belum ada ujian yang dibuka untuk kelas Anda.</p>}
        {exams.map((e) => {
          const a = e.attempts[0];
          const st = a ? statusEfektif(a, now) : null;
          const badge = st ? BADGE[st] : null;
          const bisa = !st || st === "BERJALAN";
          return (
            <div key={e.id} className="card">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{e.mapel}</p>
                  <p className="text-sm text-slate-600">{e.jenis} · {e.judul} · {e.durasiMenit} menit</p>
                </div>
                {badge && <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-semibold ${badge[1]}`}>{badge[0]}</span>}
              </div>
              {bisa && (
                <Link href={`/siswa/ujian/${e.id}`} className="btn mt-3 w-full">
                  {st === "BERJALAN" ? "Lanjutkan" : "Mulai ujian"}
                </Link>
              )}
            </div>
          );
        })}
      </main>
    </>
  );
}
