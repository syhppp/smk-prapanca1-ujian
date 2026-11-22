import Link from "next/link";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { statusEfektif, terindikasi } from "@/lib/attempt";
import { activityFeed, examStatus } from "@/lib/pantau";
import Icon from "@/components/Icon";
import AutoRefresh from "@/components/AutoRefresh";
import Tilt from "@/components/Tilt";
import { Feed } from "@/components/PantauClient";

export const dynamic = "force-dynamic";

export default async function Ringkasan() {
  const user = await requireRole("ADMIN");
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
  // servers run in UTC; the school is in Surabaya (WIB)
  const tanggal = now.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

  const steps: [boolean, string, string, string, string][] = [
    [guru > 0 && siswa > 0, "Tambahkan guru & siswa", `${guru} guru dan ${siswa} siswa terdaftar`, "/admin/pengguna", "Kelola pengguna"],
    [berisi > 0, "Guru menyiapkan soal", berisi ? `${berisi} ujian sudah berisi soal` : "Guru membuat ujian dan mengimpor soal dari Word", "/admin/ujian", "Lihat ujian"],
    [exams.length > 0 && tanpaPw === 0, "Atur Password Masuk & Keluar", tanpaPw ? `${tanpaPw} ujian belum punya password` : exams.length ? "Semua ujian sudah punya password" : "Belum ada ujian", "/admin/ujian", "Atur password"],
    [selesai > 0, "Pantau saat ujian berlangsung", selesai ? `${selesai} jawaban sudah dikumpulkan` : "Buka Pantau ujian saat siswa mulai mengerjakan", "/admin/pantau", "Buka pantau"],
  ];
  const stats: [number, string, string, string, string, boolean][] = [
    [dibuka, "Ujian dibuka", `dari ${exams.length} ujian terjadwal`, "/admin/ujian", "#64d2ff", false],
    [aktif.length, "Sedang mengerjakan", "siswa di dalam ujian", "/admin/pantau", "#409cff", false],
    [selesai, "Sudah mengumpulkan", "jawaban masuk", "/admin/hasil", "#30d158", false],
    [perhatian, "Perlu perhatian", perhatian ? "terkunci atau melanggar, cek Pantau" : "tidak ada masalah", "/admin/pantau", "#ffd60a", perhatian > 0],
  ];
  const tinggi = Math.max(1, ...stats.map((s) => s[0]));
  const nowIdx = steps.findIndex((s) => !s[0]);
  const siap = steps.filter((s) => s[0]).length;

  return (
    <>
      <AutoRefresh />
      <div className="page-head dash-head">
        <div>
          <h1>Halo, {user.nama.split(" ")[0]}</h1>
          <p className="sub">{tanggal}</p>
        </div>
        <Link className="btn" href="/admin/pantau"><Icon name="radio" size="sm" /> Pantau ujian</Link>
      </div>

      <Tilt className="board board3d" aria-labelledby="board-h">
        <div>
          <p className="board-h" id="board-h"><span className="pulse" aria-hidden="true" /> Keadaan sekarang <span>diperbarui otomatis</span></p>
          <div className="board-grid">
            {stats.map(([n, label, note, href, c, alert]) => (
              <Link key={label} className={`tally ${alert ? "alert" : ""}`} href={href} style={{ ["--c" as string]: c }}>
                <b>{n}</b><span><i className="key" aria-hidden="true" />{label}</span><small>{note}</small>
              </Link>
            ))}
          </div>
        </div>
        {/* the same four numbers as isometric towers; height is relative to the largest */}
        <div className="iso-scene" aria-hidden="true">
          <div className="iso">
            {stats.map(([n, label, , , c], i) => (
              <div key={label} className="tower" style={{ ["--c" as string]: c, ["--h" as string]: `${12 + Math.round((110 * n) / tinggi)}px`, ["--x" as string]: i % 2, ["--y" as string]: Math.floor(i / 2), ["--i" as string]: i }}>
                <i className="top" /><i className="s1" /><i className="s2" />
              </div>
            ))}
          </div>
        </div>
      </Tilt>

      <div className="cols">
        <div>
          <section className="panel">
            <div className="panel-h"><div><h2>Ujian</h2><p>Terbaru di atas. Status mengikuti jadwal.</p></div><Link className="btn ghost sm" href="/admin/ujian">Lihat semua <Icon name="right" size="sm" /></Link></div>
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
            {!exams.length && <div className="empty"><div className="tile"><Icon name="clip" /></div>Belum ada ujian. Guru membuat ujian dan mengimpor soal dari akun masing-masing.</div>}
          </section>
          <section className="panel">
            <div className="panel-h"><div><h2>Aktivitas terbaru</h2><p>Catatan pengawasan dari semua ujian.</p></div><Link className="btn ghost sm" href="/admin/pantau">Pantau <Icon name="right" size="sm" /></Link></div>
            <Feed items={feed} />
          </section>
        </div>
        <section className="panel">
          <div className="panel-h">
            <div><h2>Persiapan ujian</h2><p>{siap === steps.length ? "Semua langkah selesai." : `${siap} dari ${steps.length} langkah selesai.`}</p></div>
            <span className="meter" role="img" aria-label={`${siap} dari ${steps.length} langkah selesai`}>{steps.map(([ok], i) => <i key={i} className={ok ? "on" : ""} />)}</span>
          </div>
          <ol className="steps">
            {steps.map(([ok, t, d, href, l], i) => (
              <li key={t} className={ok ? "ok" : i === nowIdx ? "now" : ""}>
                <span className="dot">{ok ? <Icon name="check" size="sm" /> : i + 1}</span>
                <b>{t}</b>
                <p>{d}</p>
                {!ok && i === nowIdx && <Link className="btn sm" href={href}>{l}</Link>}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
