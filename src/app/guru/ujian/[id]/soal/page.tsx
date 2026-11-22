import Link from "next/link";
import prisma from "@/lib/db";
import { examLocked, requireExamOwner } from "@/lib/guru";
import ConfirmButton from "@/components/ConfirmButton";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import ImportClient from "./ImportClient";
import { hapusSoal, ubahKunci } from "./actions";

type Opt = { huruf: string; html: string };

const FORMAT = `1. Ibu kota Indonesia adalah ...
A. Bandung
B. Jakarta
C. Surabaya
D. Medan
E. Makassar
Jawaban : B

2. Jelaskan proses fotosintesis!`;

export default async function SoalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { exam } = await requireExamOwner(id);
  const [questions, locked] = await Promise.all([
    prisma.question.findMany({ where: { examId: id }, orderBy: { urutan: "asc" } }),
    examLocked(id),
  ]);
  const pg = questions.filter((q) => q.jenis === "PG").length;
  return (
    <>
      <PageHead eyebrow={`${exam.mapel} · ${exam.jenis} · Kelas ${exam.kelas.join(", ")}`} title={exam.judul}
        right={<div className="row"><Link className="btn light sm" href={`/guru/ujian/${id}`}><Icon name="edit" size="sm" /> Pengaturan</Link><Link className="btn light sm" href="/guru"><Icon name="left" size="sm" /> Ujian saya</Link></div>} />
      <div className="split">
        <div>
          <ImportClient examId={id} locked={locked} />
          {!questions.length && <div className="panel"><div className="empty"><div className="tile"><Icon name="file" /></div>Belum ada soal. Impor dari file Word atau .txt.</div></div>}
          {questions.map((q, i) => {
            const opts = (q.options ?? []) as Opt[];
            return (
              <div key={q.id} className="card q">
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
                        <ConfirmButton className="btn ghost sm danger" title="Hapus soal ini?" message="Soal akan dihapus dari ujian." okLabel="Hapus"><Icon name="trash" size="sm" /> Hapus</ConfirmButton>
                      </form>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <aside className="side-col">
          <section className="panel qcount" aria-label="Jumlah soal">
            <div><b>{questions.length}</b><span>Soal</span></div>
            <div><b>{pg}</b><span>Pilihan ganda</span></div>
            <div><b>{questions.length - pg}</b><span>Esai</span></div>
          </section>
          {!locked && (
            <section className="panel">
              <div className="panel-h"><div><h2>Format soal</h2><p>Tulis seperti ini di Word atau Notepad.</p></div></div>
              <div className="panel-b">
                <pre>{FORMAT}</pre>
                <ul className="rules">
                  <li><Icon name="check" size="sm" />Soal diawali nomor (<code>1.</code> atau <code>1)</code>), pilihan diawali huruf A–E, lalu baris <code>Jawaban : B</code>.</li>
                  <li><Icon name="check" size="sm" />Soal tanpa pilihan dan tanpa baris Jawaban dianggap <b>esai</b>.</li>
                  <li><Icon name="check" size="sm" />Gambar dan tabel di Word ikut terbawa. Rumus Equation Word tidak didukung.</li>
                  <li><Icon name="info" size="sm" />Jika memakai penomoran otomatis Word dan pratinjau terlihat salah, ketik nomor dan huruf secara manual.</li>
                </ul>
                <div className="row">
                  <a className="btn light sm" href="/template-soal.docx" download><Icon name="download" size="sm" /> Template .docx</a>
                  <a className="btn light sm" href="/template-soal.txt" download><Icon name="download" size="sm" /> Template .txt</a>
                </div>
              </div>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
