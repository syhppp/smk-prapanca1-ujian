import Link from "next/link";
import prisma from "@/lib/db";
import { examLocked, requireExamOwner } from "@/lib/guru";
import ConfirmButton from "@/components/ConfirmButton";
import ImportClient from "./ImportClient";
import { hapusSoal, ubahKunci } from "./actions";

type Opt = { huruf: string; html: string };

export default async function SoalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { exam } = await requireExamOwner(id);
  const [questions, locked] = await Promise.all([
    prisma.question.findMany({ where: { examId: id }, orderBy: { urutan: "asc" } }),
    examLocked(id),
  ]);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Soal: {exam.judul}</h1>
        <Link href={`/guru/ujian/${id}`} className="text-sm text-blue-700 hover:underline">← Pengaturan ujian</Link>
      </div>
      <ImportClient examId={id} locked={locked} />
      <h2 className="font-semibold">
        {questions.length} soal ({questions.filter((q) => q.jenis === "PG").length} PG, {questions.filter((q) => q.jenis === "ESAI").length} esai)
      </h2>
      <div className="space-y-3">
        {questions.map((q, i) => {
          const opts = (q.options ?? []) as Opt[];
          return (
            <div key={q.id} className="card text-sm">
              <div className="mb-1 font-semibold">{i + 1}. {q.jenis === "PG" ? "Pilihan ganda" : "Esai"}</div>
              <div className="soal" dangerouslySetInnerHTML={{ __html: q.html }} />
              {opts.map((o) => (
                <div key={o.huruf} className={`soal flex gap-1 ${o.huruf === q.kunci ? "font-semibold text-green-700" : ""}`}>
                  <span>{o.huruf}.</span><div dangerouslySetInnerHTML={{ __html: o.html }} />
                </div>
              ))}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {q.jenis === "PG" && (
                  <form action={ubahKunci} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={q.id} />
                    <label>Kunci</label>
                    <select key={q.kunci} name="kunci" defaultValue={q.kunci ?? ""} className="input w-auto py-1">
                      {opts.map((o) => <option key={o.huruf}>{o.huruf}</option>)}
                    </select>
                    <button className="btn-light py-1">Simpan kunci</button>
                  </form>
                )}
                {!locked && (
                  <form action={hapusSoal}>
                    <input type="hidden" name="id" value={q.id} />
                    <ConfirmButton className="btn-light py-1 text-red-600" message="Hapus soal ini?">Hapus</ConfirmButton>
                  </form>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
