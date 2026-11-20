import Link from "next/link";
import prisma from "@/lib/db";
import { requireExamOwner } from "@/lib/guru";
import KoreksiButtons from "./KoreksiButtons";
import { tandaiKosongSalah } from "./actions";

export default async function KoreksiPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ soal?: string }> }) {
  const { id } = await params;
  const { exam } = await requireExamOwner(id);
  const esai = await prisma.question.findMany({ where: { examId: id, jenis: "ESAI" }, orderBy: { urutan: "asc" } });
  const allQ = await prisma.question.findMany({ where: { examId: id }, orderBy: { urutan: "asc" }, select: { id: true } });
  const nomor = new Map(allQ.map((q, i) => [q.id, i + 1]));
  const soalId = (await searchParams).soal ?? esai[0]?.id;
  const soal = esai.find((q) => q.id === soalId);

  const answers = soal
    ? await prisma.answer.findMany({
        where: { questionId: soal.id, attempt: { status: { not: "DIPUTUS" } } },
        include: { attempt: { include: { user: { select: { nama: true, kelas: true } } } } },
        orderBy: { attempt: { user: { nama: "asc" } } },
      })
    : [];
  const belum = await prisma.answer.count({
    where: { questionId: { in: esai.map((q) => q.id) }, koreksi: null, attempt: { status: { not: "DIPUTUS" } } },
  });
  const isi = answers.filter((a) => (a.teks ?? "").trim());

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Koreksi esai: {exam.judul}</h1>
        <Link href="/guru" className="text-sm text-blue-700 hover:underline">← Ujian saya</Link>
      </div>
      {esai.length === 0 ? (
        <p className="text-slate-600">Ujian ini tidak punya soal esai.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {esai.map((q) => (
              <Link key={q.id} href={`?soal=${q.id}`} className={q.id === soal?.id ? "btn py-1.5" : "btn-light py-1.5"}>Soal {nomor.get(q.id)}</Link>
            ))}
            <span className={`ml-auto text-sm font-medium ${belum ? "text-amber-700" : "text-green-700"}`}>{belum} jawaban belum dikoreksi</span>
          </div>
          <form action={tandaiKosongSalah.bind(null, id)}>
            <button className="btn-light text-sm">Tandai semua jawaban kosong sebagai salah</button>
          </form>
          {soal && (
            <div className="card soal text-sm">
              <p className="mb-1 font-semibold">Soal {nomor.get(soal.id)}</p>
              <div dangerouslySetInnerHTML={{ __html: soal.html }} />
            </div>
          )}
          {isi.length === 0 && <p className="text-slate-600">Belum ada jawaban untuk soal ini.</p>}
          <div className="space-y-3">
            {isi.map((a) => (
              <div key={a.id} className="card space-y-2">
                <p className="text-sm font-semibold">{a.attempt.user.nama} <span className="font-normal text-slate-500">· {a.attempt.user.kelas}</span></p>
                <p className="whitespace-pre-wrap rounded bg-slate-50 p-2">{a.teks}</p>
                <KoreksiButtons answerId={a.id} awal={a.koreksi} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
