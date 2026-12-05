import Link from "next/link";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { statusEfektif } from "@/lib/attempt";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";
import SiswaTop from "@/components/SiswaTop";

const BADGE = { BERJALAN: ["Sedang dikerjakan", "p-amber"], SELESAI: ["Sudah dikumpulkan", "p-green"], DIPUTUS: ["Akses diputus", "p-red"] } as const;

/** One Wallet-style pass per open exam: subject on a coloured band (STS blue, SAS school gold), facts, then the action. */
export default async function SiswaHome() {
  const user = await requireRole("SISWA");
  const now = new Date();
  const exams = await prisma.exam.findMany({
    where: { kelas: { has: user.kelas ?? "" }, mulai: { lte: now }, selesai: { gte: now } },
    orderBy: { mulai: "asc" },
    include: { attempts: { where: { userId: user.id } }, _count: { select: { questions: true } } },
  });
  return (
    <>
      <SiswaTop user={user} aktif="ujian" />
      <main className="narrow">
        <PageHead eyebrow={`Halo, ${user.nama.split(" ")[0]}`} title="Ujian hari ini" sub={`Kelas ${user.kelas ?? "-"}`} />
        {exams.map((e) => {
          const a = e.attempts[0];
          const st = a ? statusEfektif(a, now) : null;
          const badge = st ? BADGE[st] : null;
          const bisa = !st || st === "BERJALAN";
          return (
            <article key={e.id} className={`pass ${e.jenis === "SAS" ? "sas" : ""}`}>
              <div className="pass-top">
                <div><h2>{e.mapel}</h2><p>{e.judul}</p></div>
                <span className="pass-kind">{e.jenis}</span>
              </div>
              <dl className="pass-meta">
                <div><dt>Durasi</dt><dd>{e.durasiMenit} menit</dd></div>
                <div><dt>Jumlah soal</dt><dd>{e._count.questions}</dd></div>
              </dl>
              {(badge || bisa) && (
                <div className="pass-foot">
                  {badge && <span className={`pill ${badge[1]}`}>{badge[0]}</span>}
                  {bisa && <Link href={`/siswa/ujian/${e.id}`} className="btn block">{st ? "Lanjutkan ujian" : "Mulai ujian"}</Link>}
                </div>
              )}
            </article>
          );
        })}
        {!exams.length && <div className="card"><div className="empty"><div className="tile"><Icon name="cal" /></div>Belum ada ujian yang dibuka untuk kelas Anda.</div></div>}
        <div className="note info"><Icon name="shield" /><div>Selama ujian, jangan pindah aplikasi, membuka tab lain, atau menekan tombol kembali/Home. Layar akan terkunci dan tercatat sebagai pelanggaran.</div></div>
      </main>
    </>
  );
}
