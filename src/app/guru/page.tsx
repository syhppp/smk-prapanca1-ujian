import Link from "next/link";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import LocalTime from "@/components/LocalTime";

export default async function GuruHome() {
  const user = await requireRole("GURU", "ADMIN");
  const exams = await prisma.exam.findMany({
    where: user.role === "GURU" ? { guruId: user.id } : {},
    orderBy: { mulai: "desc" },
    include: { _count: { select: { questions: true, attempts: true } } },
  });
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Ujian saya</h1>
        <Link href="/guru/ujian/baru" className="btn">+ Buat ujian</Link>
      </div>
      {exams.length === 0 && <p className="text-slate-600">Belum ada ujian.</p>}
      <div className="grid gap-3">
        {exams.map((e) => (
          <div key={e.id} className="card">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-800">{e.jenis}</span>
              <span className="font-semibold">{e.judul}</span>
              <span className="text-slate-600">· {e.mapel}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Kelas {e.kelas.join(", ")} · {e.durasiMenit} menit · <LocalTime iso={e.mulai.toISOString()} /> – <LocalTime iso={e.selesai.toISOString()} />
            </p>
            <p className="text-sm text-slate-600">{e._count.questions} soal · {e._count.attempts} siswa sudah mulai</p>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <Link className="btn-light" href={`/guru/ujian/${e.id}`}>Pengaturan</Link>
              <Link className="btn-light" href={`/guru/ujian/${e.id}/soal`}>Soal</Link>
              <Link className="btn-light" href={`/guru/ujian/${e.id}/koreksi`}>Koreksi esai</Link>
              <a className="btn-light" href={`/guru/ujian/${e.id}/export`}>Unduh nilai (Excel)</a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
