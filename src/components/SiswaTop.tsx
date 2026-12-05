import Link from "next/link";
import type { User } from "@prisma/client";
import Icon from "@/components/Icon";

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** Student header with the Ujian / Materi switch. Not used on the exam screen, which has its own bar. */
export default function SiswaTop({ user, aktif }: { user: User; aktif: "ujian" | "materi" }) {
  return (
    <header className="topbar">
      <div className="in">
        <div className="brand">{/* eslint-disable-next-line @next/next/no-img-element */}<img className="logo-img" src="/logo-smk.png" alt="Logo SMK Prapanca 1 Surabaya" width={40} height={40} /><span className="hide-sm">SMK Prapanca 1 Surabaya<small>Ruang siswa</small></span></div>
        <nav className="seg" aria-label="Menu siswa">
          <Link href="/siswa" className={aktif === "ujian" ? "on" : ""} aria-current={aktif === "ujian" ? "page" : undefined}><Icon name="clip" size="sm" /> Ujian</Link>
          <Link href="/siswa/materi" className={aktif === "materi" ? "on" : ""} aria-current={aktif === "materi" ? "page" : undefined}><Icon name="book" size="sm" /> Materi</Link>
        </nav>
        <div className="who">
          <span className="avatar" aria-hidden="true">{initials(user.nama)}</span>
          <span className="meta hide-sm"><b>{user.nama}</b><br /><span>{user.kelas}</span></span>
          <form action="/logout" method="post"><button className="iconbtn" aria-label="Keluar" title="Keluar"><Icon name="logout" /></button></form>
        </div>
      </div>
    </header>
  );
}
