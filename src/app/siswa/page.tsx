import Link from "next/link";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { statusEfektif } from "@/lib/attempt";
import Icon from "@/components/Icon";
import PageHead from "@/components/PageHead";

const BADGE = { BERJALAN: ["Sedang dikerjakan", "p-amber"], SELESAI: ["Sudah dikumpulkan", "p-green"], DIPUTUS: ["Akses diputus", "p-red"] } as const;
const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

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
      <header className="topbar">
        <div className="in">
          <div className="brand">{/* eslint-disable-next-line @next/next/no-img-element */}<img className="logo-img" src="/logo-smk.png" alt="Logo SMK Prapanca 1 Surabaya" width={40} height={40} /><span>SMK Prapanca 1 Surabaya<small>Ruang ujian siswa</small></span></div>
          <div className="who">
            <span className="avatar" aria-hidden="true">{initials(user.nama)}</span>
            <span className="meta hide-sm"><b>{user.nama}</b><br /><span>{user.kelas}</span></span>
            <form action="/logout" method="post"><button className="iconbtn" aria-label="Keluar" title="Keluar"><Icon name="logout" /></button></form>
          </div>
        </div>
      </header>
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
