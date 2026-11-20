import Link from "next/link";
import prisma from "@/lib/db";
import { statusEfektif } from "@/lib/attempt";
import { hitungNilai } from "@/lib/score";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import HasilFilter from "@/components/HasilFilter";

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** Results table for admin (all exams) or a guru (own exams), filtered by ?ujian= and ?q=. Scores use the current key. */
export default async function HasilView({ guruId, ujian, q, title }: { guruId?: string; ujian?: string; q?: string; title: string }) {
  const now = new Date();
  const exams = await prisma.exam.findMany({ where: guruId ? { guruId } : {}, orderBy: { mulai: "desc" }, include: { questions: { select: { id: true, jenis: true, kunci: true } } } });
  const chosen = exams.filter((e) => !ujian || e.id === ujian);
  const attempts = await prisma.attempt.findMany({
    where: { examId: { in: chosen.map((e) => e.id) }, ...(q ? { user: { nama: { contains: q, mode: "insensitive" } } } : {}) },
    include: { answers: true, user: true },
  });
  const rows = attempts
    .map((a) => {
      const e = chosen.find((x) => x.id === a.examId)!;
      const st = statusEfektif(a, now);
      const n = hitungNilai({ bobotPG: e.bobotPG, bobotEsai: e.bobotEsai, questions: e.questions, answers: a.answers, diputus: st === "DIPUTUS" });
      const belum = st === "SELESAI" ? n.jumlahEsai - a.answers.filter((x) => x.koreksi !== null && e.questions.some((qq) => qq.id === x.questionId && qq.jenis === "ESAI")).length : 0;
      return { a, e, st, n, belum };
    })
    .sort((x, y) => x.e.mapel.localeCompare(y.e.mapel) || x.a.user.nama.localeCompare(y.a.user.nama));
  const fin = rows.filter((r) => r.st === "SELESAI");
  const avg = fin.length ? Math.round((fin.reduce((s, r) => s + r.n.nilaiAkhir, 0) / fin.length) * 10) / 10 : null;
  const max = fin.length ? Math.max(...fin.map((r) => r.n.nilaiAkhir)) : null;
  const totBelum = rows.reduce((s, r) => s + r.belum, 0);

  return (
    <>
      <PageHead eyebrow="Pusat asesmen" title={title} sub="Tinjau nilai pilihan ganda, koreksi esai, lalu unduh rekap ke Excel." />
      <div className="kpis">
        <div className="kpi"><span className="t">Jawaban dikumpulkan</span><span className="k"><Icon name="check" /></span><span className="n">{fin.length}</span><span className="d">dari {rows.length} peserta yang mulai</span></div>
        <div className="kpi"><span className="t">Rata-rata nilai</span><span className="k"><Icon name="pulse" /></span><span className="n">{avg ?? "–"}</span><span className="d">Skala 0–100</span></div>
        <div className="kpi"><span className="t">Nilai tertinggi</span><span className="k"><Icon name="award" /></span><span className="n">{max ?? "–"}</span><span className="d">Dari jawaban yang dikumpulkan</span></div>
        <div className={`kpi ${totBelum ? "warn" : ""}`}><span className="t">Esai belum dikoreksi</span><span className="k"><Icon name="edit" /></span><span className="n">{totBelum}</span><span className="d">Nilai akhir menunggu koreksi</span></div>
      </div>
      <section className="panel">
        <div className="panel-h">
          <HasilFilter exams={exams.map((e) => ({ id: e.id, label: `${e.mapel} · ${e.judul}` }))} ujian={ujian ?? ""} q={q ?? ""} />
          {ujian ? (
            <a className="btn light" href={`/guru/ujian/${ujian}/export`}><Icon name="download" size="sm" /> Ekspor Excel</a>
          ) : (
            <span className="mut">Pilih satu ujian untuk ekspor Excel</span>
          )}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Peserta</th><th>Ujian</th><th>Status</th><th>Nilai / 100</th><th>Esai</th><th /></tr></thead>
            <tbody>
              {rows.map(({ a, e, st, n, belum }) => {
                const [stl, stc] = st === "SELESAI" ? ["Selesai", "p-green"] : st === "DIPUTUS" ? ["Diputus", "p-red"] : ["Mengerjakan", "p-blue"];
                return (
                  <tr key={a.id}>
                    <td><div className="person"><span className="avatar">{initials(a.user.nama)}</span><div><b>{a.user.nama}</b><span>{a.user.kelas}</span></div></div></td>
                    <td><b style={{ fontSize: 14 }}>{e.mapel}</b><br /><span className="mut" style={{ fontSize: 13 }}>{e.jenis} · {e.judul}</span></td>
                    <td><span className={`pill ${stc}`}>{stl}</span></td>
                    <td>{st === "BERJALAN" ? <span className="mut">–</span> : <><b style={{ fontSize: 18 }}>{n.nilaiAkhir}</b><br /><span className="mut" style={{ fontSize: 12 }}>PG {n.nilaiPG} · Esai {n.nilaiEsai}</span></>}</td>
                    <td>{!n.jumlahEsai ? <span className="mut">Tanpa esai</span> : st !== "SELESAI" ? <span className="mut">–</span> : belum ? <span className="pill p-amber">{belum} belum</span> : <span className="pill p-green">Lengkap</span>}</td>
                    <td style={{ textAlign: "right" }}>
                      {n.jumlahEsai > 0 && st === "SELESAI" && (
                        <Link className={`btn sm ${belum ? "" : "light"}`} href={`/guru/ujian/${e.id}/koreksi`}><Icon name="edit" size="sm" /> {belum ? "Koreksi" : "Periksa"}</Link>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!rows.length && <tr><td colSpan={6}><div className="empty"><div className="tile"><Icon name="file" /></div>Belum ada hasil. Hasil muncul setelah siswa mulai mengerjakan.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
