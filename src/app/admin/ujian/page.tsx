import Link from "next/link";
import prisma from "@/lib/db";
import LocalTime from "@/components/LocalTime";

export default async function AdminUjianPage() {
  const exams = await prisma.exam.findMany({
    orderBy: { mulai: "desc" },
    include: { guru: { select: { nama: true } }, _count: { select: { questions: true } } },
  });
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Semua ujian</h1>
      {exams.length === 0 && <p className="text-slate-600">Belum ada ujian. Ujian dibuat oleh guru.</p>}
      <div className="grid gap-3">
        {exams.map((e) => (
          <div key={e.id} className="card">
            <p className="font-semibold">{e.mapel} · {e.jenis} · {e.judul}</p>
            <p className="text-sm text-slate-600">
              {e.guru.nama} · Kelas {e.kelas.join(", ")} · {e._count.questions} soal · <LocalTime iso={e.mulai.toISOString()} /> – <LocalTime iso={e.selesai.toISOString()} />
            </p>
            {(!e.passwordMasuk || !e.passwordKeluar) && <p className="mt-1 text-sm font-medium text-red-600">Password masuk/keluar belum diatur</p>}
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <Link className="btn" href={`/admin/ujian/${e.id}`}>Pantau &amp; password</Link>
              <Link className="btn-light" href={`/guru/ujian/${e.id}/koreksi`}>Koreksi esai</Link>
              <a className="btn-light" href={`/guru/ujian/${e.id}/export`}>Unduh nilai</a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
