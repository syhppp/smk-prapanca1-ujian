import Link from "next/link";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { statusEfektif, terindikasi } from "@/lib/attempt";
import { activityFeed, examStatus } from "@/lib/pantau";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import AutoRefresh from "@/components/AutoRefresh";
import { Feed } from "@/components/PantauClient";

export const dynamic = "force-dynamic";

export default async function Ringkasan() {
  await requireRole("ADMIN");
  const now = new Date();
  const [exams, guru, siswa, feed, flags] = await Promise.all([
    prisma.exam.findMany({ orderBy: { mulai: "desc" }, include: { _count: { select: { questions: true } }, attempts: true } }),
    prisma.user.count({ where: { role: "GURU" } }),
    prisma.user.count({ where: { role: "SISWA" } }),
    activityFeed(null, 6),
    prisma.violation.groupBy({ by: ["attemptId"], where: { mengunci: true }, _count: true }),
  ]);
  const flagOf = new Map(flags.map((f) => [f.attemptId, f._count]));
  const attempts = exams.flatMap((e) => e.attempts.map((a) => ({ a, e, st: statusEfektif(a, now) })));
  const aktif = attempts.filter((x) => x.st === "BERJALAN");
  const selesai = attempts.filter((x) => x.st === "SELESAI").length;
  const perhatian = aktif.filter((x) => x.a.terkunci || terindikasi(flagOf.get(x.a.id) ?? 0, x.e.ambangPelanggaran)).length;
  const dibuka = exams.filter((e) => examStatus(e, now).k === "buka").length;
  const berisi = exams.filter((e) => e._count.questions > 0).length;
  const tanpaPw = exams.filter((e) => !e.passwordMasuk || !e.passwordKeluar).length;

  const steps: [boolean, string, string, string, string][] = [
    [guru > 0 && siswa > 0, "Tambahkan guru & siswa", `${guru} guru · ${siswa} siswa terdaftar`, "/admin/pengguna", "Kelola pengguna"],
    [berisi > 0, "Guru menyiapkan soal", berisi ? `${berisi} ujian sudah berisi soal` : "Guru membuat ujian dan mengimpor soal dari Word", "/admin/ujian", "Lihat ujian"],
    [exams.length > 0 && tanpaPw === 0, "Atur Password Masuk & Keluar", tanpaPw ? `${tanpaPw} ujian belum punya password` : exams.length ? "Semua ujian sudah punya password" : "Belum ada ujian", "/admin/ujian", "Atur password"],
    [selesai > 0, "Pantau saat ujian berlangsung", selesai ? `${selesai} jawaban sudah dikumpulkan` : "Buka Pantau ujian saat siswa mulai mengerjakan", "/admin/pantau", "Buka pantau"],
  ];
  const nowIdx = steps.findIndex((s) => !s[0]);

  return (
    <>
      <AutoRefresh />
      <PageHead eyebrow="Pusat asesmen" title="Semua ujian, satu ruang." sub="Persiapkan, laksanakan, dan pantau ujian sekolah dengan lebih teratur."
        right={<Link className="btn" href="/admin/pantau"><Icon name="radio" size="sm" /> Pantau ujian</Link>} />

      <div className="kpis">
        <Link href="/admin/ujian" className="kpi click"><span className="t">Total ujian</span><span className="k"><Icon name="clip" /></span><span className="n">{exams.length}</span><span className="d">{dibuka} sedang dibuka</span></Link>
        <Link href="/admin/pantau" className="kpi click"><span className="t">Peserta aktif</span><span className="k"><Icon name="users" /></span><span className="n">{aktif.length}</span><span className="d">Sedang dalam sesi ujian</span></Link>
        <Link href="/admin/hasil" className="kpi click"><span className="t">Ujian selesai</span><span className="k"><Icon name="check" /></span><span className="n">{selesai}</span><span className="d">Jawaban telah dikumpulkan</span></Link>
        <Link href="/admin/pantau" className={`kpi click ${perhatian ? "danger" : ""}`}><span className="t">Perlu perhatian</span><span className="k"><Icon name="shield" /></span><span className="n">{perhatian}</span><span className="d">Terkunci atau terindikasi melanggar</span></Link>
      </div>

      <section className="hero">
        <div style={{ position: "relative", zIndex: 1 }}>
          <span className="tag">Siap untuk asesmen yang lebih baik</span>
          <h2>Ujian tertata.<br />Siswa tetap fokus.</h2>
          <p>Dari menyiapkan soal hingga memantau peserta — semua dalam satu ruang kerja.</p>
          <div className="row">
            <Link className="btn white" href="/admin/pantau"><Icon name="radio" size="sm" /> Mulai memantau</Link>
            <Link className="btn glass" href="/admin/hasil"><Icon name="file" size="sm" /> Lihat hasil</Link>
          </div>
        </div>
        <div className="sheet-art" aria-hidden="true">
          <div className="paper"><div className="ln s" /><div className="ln" /><div className="op"><i /><div className="ln" /></div><div className="op on"><i /><div className="ln" /></div><div className="op"><i /><div className="ln" /></div></div>
          <div className="badge"><Icon name="shield" size="sm" /> Akses terkendali</div>
          <div className="ok"><Icon name="check" size="lg" /></div>
        </div>
      </section>

      <div className="cols">
        <div>
          <section className="panel">
            <div className="panel-h"><div><h2>Ujian terbaru</h2><p>Status mengikuti jadwal ujian.</p></div><Link className="btn ghost sm" href="/admin/ujian">Lihat semua <Icon name="right" size="sm" /></Link></div>
            {exams.slice(0, 5).map((e) => {
              const s = examStatus(e, now);
              const done = e.attempts.filter((a) => statusEfektif(a, now) === "SELESAI").length;
              return (
                <Link key={e.id} href={`/admin/ujian/${e.id}`} className="list-row">
                  <span className={`tile ${e.jenis === "SAS" ? "orange" : ""}`}><Icon name="book" /></span>
                  <div className="grow"><b>{e.mapel} · {e.judul}</b><small>{e.jenis} · {e.kelas.join(", ")} · {e._count.questions} soal · {done} mengumpulkan</small></div>
                  <span className={`pill ${s.c}`}>{s.l}</span>
                </Link>
              );
            })}
            {!exams.length && <div className="empty"><div className="tile"><Icon name="clip" /></div>Belum ada ujian.</div>}
          </section>
          <section className="panel">
            <div className="panel-h"><div><h2>Aktivitas terbaru</h2><p>Catatan pengawasan dari semua ujian.</p></div><Link className="btn ghost sm" href="/admin/pantau">Pantau <Icon name="right" size="sm" /></Link></div>
            <Feed items={feed} />
          </section>
        </div>
        <section className="panel">
          <div className="panel-h"><div><h2>Alur persiapan</h2><p>{steps.filter((s) => s[0]).length} dari {steps.length} langkah selesai.</p></div></div>
          <ol className="steps">
            {steps.map(([ok, t, d, href, l], i) => (
              <li key={t} className={ok ? "done" : i === nowIdx ? "now" : ""}>
                <span className="dot">{ok ? <Icon name="check" size="sm" /> : i + 1}</span>
                <b>{t}</b>
                <p>{d}</p>
                {!ok && i === nowIdx && <Link className="btn sm" href={href}>{l} <Icon name="arrow" size="sm" /></Link>}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
