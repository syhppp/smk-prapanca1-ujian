import Link from "next/link";
import prisma from "@/lib/db";
import { requireExamOwner } from "@/lib/guru";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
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
    <div style={{ maxWidth: 900 }}>
      <PageHead eyebrow="Koreksi esai" title={exam.judul} sub={`${exam.mapel} · ${exam.jenis} · tandai setiap jawaban Benar atau Salah.`}
        right={<div className="row"><span className={`pill ${belum ? "p-amber" : "p-green"}`}>{belum} belum dikoreksi</span><Link className="btn light sm" href="/guru/hasil"><Icon name="left" size="sm" /> Hasil</Link></div>} />
      {esai.length === 0 ? (
        <div className="panel"><div className="empty"><div className="tile"><Icon name="check" /></div>Ujian ini tidak punya soal esai.</div></div>
      ) : (
        <>
          <div className="row" style={{ marginBottom: 16 }}>
            <nav className="seg" aria-label="Pilih soal esai">
              {esai.map((q) => (
                <Link key={q.id} href={`?soal=${q.id}`} className={q.id === soal?.id ? "on" : ""} aria-current={q.id === soal?.id ? "page" : undefined}>Soal {nomor.get(q.id)}</Link>
              ))}
            </nav>
            <span className="spacer" />
            <form action={tandaiKosongSalah.bind(null, id)}>
              <button className="btn light sm"><Icon name="x" size="sm" /> Tandai jawaban kosong salah</button>
            </form>
          </div>
          {soal && (
            <div className="card flat q">
              <div className="q-head"><span className="q-num">{nomor.get(soal.id)}</span><span className="pill plain p-orange">Esai</span></div>
              <div className="soal" dangerouslySetInnerHTML={{ __html: soal.html }} />
            </div>
          )}
          {isi.length === 0 && <div className="panel"><div className="empty"><div className="tile"><Icon name="file" /></div>Belum ada jawaban untuk soal ini.</div></div>}
          {isi.map((a) => (
            <div key={a.id} className="card">
              <div className="person"><span className="avatar">{a.attempt.user.nama.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span><div><b>{a.attempt.user.nama}</b><span>{a.attempt.user.kelas}</span></div></div>
              <p style={{ whiteSpace: "pre-wrap", background: "var(--bg)", padding: "12px 14px", borderRadius: 12, margin: "12px 0", lineHeight: 1.6 }}>{a.teks}</p>
              <KoreksiButtons answerId={a.id} awal={a.koreksi} />
            </div>
          ))}
        </>
      )}
    </div>
  );
}
