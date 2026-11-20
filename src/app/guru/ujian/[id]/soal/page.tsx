import Link from "next/link";
import prisma from "@/lib/db";
import { examLocked, requireExamOwner } from "@/lib/guru";
import ConfirmButton from "@/components/ConfirmButton";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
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
    <div style={{ maxWidth: 900 }}>
      <PageHead eyebrow="Soal ujian" title={exam.judul} sub={`${exam.mapel} · ${exam.jenis} · ${exam.kelas.join(", ")}`}
        right={<div className="row"><Link className="btn light sm" href={`/guru/ujian/${id}`}><Icon name="edit" size="sm" /> Pengaturan</Link><Link className="btn light sm" href="/guru"><Icon name="left" size="sm" /> Ujian saya</Link></div>} />
      <ImportClient examId={id} locked={locked} />
      <div className="section-title">
        <Icon name="file" /> Soal tersimpan <span className="pill p-blue plain">{questions.length}</span>
        <span className="mut" style={{ fontWeight: 500 }}>{questions.filter((q) => q.jenis === "PG").length} PG · {questions.filter((q) => q.jenis === "ESAI").length} esai</span>
      </div>
      {!questions.length && <div className="panel"><div className="empty"><div className="tile"><Icon name="file" /></div>Belum ada soal. Impor dari file Word atau .txt.</div></div>}
      {questions.map((q, i) => {
        const opts = (q.options ?? []) as Opt[];
        return (
          <div key={q.id} className="card flat q">
            <div className="q-head">
              <span className="q-num">{i + 1}</span>
              <span className={`pill plain ${q.jenis === "PG" ? "p-blue" : "p-orange"}`}>{q.jenis === "PG" ? "Pilihan ganda" : "Esai"}</span>
              {q.kunci && <span className="pill p-green plain">Kunci {q.kunci}</span>}
            </div>
            <div className="soal" dangerouslySetInnerHTML={{ __html: q.html }} />
            {opts.map((o) => (
              <div key={o.huruf} className={`q-opt ${o.huruf === q.kunci ? "key" : ""}`}>
                <span className="h">{o.huruf}.</span><div className="soal" dangerouslySetInnerHTML={{ __html: o.html }} />{o.huruf === q.kunci && <Icon name="check" size="sm" />}
              </div>
            ))}
            {(q.jenis === "PG" || !locked) && (
              <div className="q-tools">
                {q.jenis === "PG" && (
                  <form action={ubahKunci} className="row">
                    <input type="hidden" name="id" value={q.id} />
                    <label className="l" style={{ margin: 0 }} htmlFor={`k-${q.id}`}>Kunci</label>
                    <select key={q.kunci} id={`k-${q.id}`} name="kunci" defaultValue={q.kunci ?? ""} className="i">
                      {opts.map((o) => <option key={o.huruf}>{o.huruf}</option>)}
                    </select>
                    <button className="btn light sm">Simpan kunci</button>
                  </form>
                )}
                <span className="spacer" />
                {!locked && (
                  <form action={hapusSoal}>
                    <input type="hidden" name="id" value={q.id} />
                    <ConfirmButton className="btn ghost sm" title="Hapus soal ini?" message="Soal akan dihapus dari ujian." okLabel="Hapus"><Icon name="trash" size="sm" /> Hapus</ConfirmButton>
                  </form>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
