import Link from "next/link";
import prisma from "@/lib/db";
import { requireExamOwner } from "@/lib/guru";
import { whereBerjalan, whereSelesai } from "@/lib/attempt";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import KoreksiButtons from "./KoreksiButtons";
import { tandaiKosongSalah } from "./actions";

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** Mail-style marking: essay questions on the left with how many answers still need a mark, answers on the right. */
export default async function KoreksiPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ soal?: string }> }) {
  const { id } = await params;
  const { exam } = await requireExamOwner(id);
  const esai = await prisma.question.findMany({ where: { examId: id, jenis: "ESAI" }, orderBy: { urutan: "asc" } });
  const allQ = await prisma.question.findMany({ where: { examId: id }, orderBy: { urutan: "asc" }, select: { id: true } });
  const nomor = new Map(allQ.map((q, i) => [q.id, i + 1]));
  const soalId = (await searchParams).soal ?? esai[0]?.id;
  const soal = esai.find((q) => q.id === soalId);

  // only final answers: students still working (incl. the 2-minute grace) can still change theirs
  const now = new Date();
  const final = whereSelesai(now);
  const [answers, belumPer, masihMengerjakan] = await Promise.all([
    soal
      ? prisma.answer.findMany({
          where: { questionId: soal.id, attempt: final },
          include: { attempt: { include: { user: { select: { nama: true, kelas: true } } } } },
          orderBy: { attempt: { user: { nama: "asc" } } },
        })
      : [],
    prisma.answer.groupBy({
      by: ["questionId"],
      where: { questionId: { in: esai.map((q) => q.id) }, koreksi: null, attempt: final },
      _count: true,
    }),
    prisma.attempt.count({ where: { examId: id, ...whereBerjalan(now) } }),
  ]);
  const belumOf = new Map(belumPer.map((b) => [b.questionId, b._count]));
  const belum = belumPer.reduce((s, b) => s + b._count, 0);
  const isi = answers.filter((a) => (a.teks ?? "").trim());

  return (
    <>
      <PageHead eyebrow={`Koreksi esai · ${exam.mapel} ${exam.jenis}`} title={exam.judul} sub="Tandai setiap jawaban Benar atau Salah. Tersimpan otomatis."
        right={<div className="row"><span className={`pill ${belum ? "p-amber" : "p-green"}`}>{belum ? `${belum} belum dikoreksi` : "Semua sudah dikoreksi"}</span><Link className="btn light sm" href="/guru/hasil"><Icon name="left" size="sm" /> Hasil</Link></div>} />
      {masihMengerjakan > 0 && esai.length > 0 && (
        <div className="note info" style={{ marginBottom: 16 }}><Icon name="clock" /><div><b>{masihMengerjakan} siswa masih mengerjakan.</b> Jawaban mereka muncul di sini setelah dikumpulkan atau waktunya habis.</div></div>
      )}
      {esai.length === 0 ? (
        <div className="panel"><div className="empty"><div className="tile"><Icon name="check" /></div>Ujian ini tidak punya soal esai.</div></div>
      ) : (
        <div className="split lead">
          <aside className="side-col">
            <nav className="panel qnav" aria-label="Pilih soal esai">
              {esai.map((q) => {
                const n = belumOf.get(q.id) ?? 0;
                return (
                  <Link key={q.id} href={`?soal=${q.id}`} className={q.id === soal?.id ? "on" : ""} aria-current={q.id === soal?.id ? "page" : undefined}>
                    Soal {nomor.get(q.id)}<span className={`pill plain ${n ? "p-amber" : "p-green"}`}>{n ? `${n} belum` : "Selesai"}</span>
                  </Link>
                );
              })}
            </nav>
            <form action={tandaiKosongSalah.bind(null, id)}>
              <button className="btn light sm block"><Icon name="x" size="sm" /> Tandai jawaban kosong salah</button>
            </form>
          </aside>
          <div>
            {soal && (
              <div className="card q">
                <div className="q-head"><span className="q-num">{nomor.get(soal.id)}</span><span className="pill plain p-orange">Esai</span></div>
                <div className="soal" dangerouslySetInnerHTML={{ __html: soal.html }} />
              </div>
            )}
            {isi.length === 0 && <div className="panel"><div className="empty"><div className="tile"><Icon name="file" /></div>Belum ada jawaban untuk soal ini.</div></div>}
            {isi.map((a) => (
              <div key={a.id} className="card">
                <div className="person"><span className="avatar">{initials(a.attempt.user.nama)}</span><div><b>{a.attempt.user.nama}</b><span>{a.attempt.user.kelas}</span></div></div>
                <p className="answer">{a.teks}</p>
                <KoreksiButtons answerId={a.id} awal={a.koreksi} />
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
