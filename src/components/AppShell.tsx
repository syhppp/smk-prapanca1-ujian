"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Icon, { type IconName } from "@/components/Icon";

export type MenuItem = { href: string; label: string; icon: IconName; badge?: number; badgeLive?: boolean };

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** Sidebar + topbar frame for admin and guru pages. Becomes a drawer below 960px. */
export default function AppShell({ nama, role, menu, children }: { nama: string; role: "ADMIN" | "GURU"; menu: MenuItem[]; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
  }, [path]);
  // longest matching href wins, so /admin/ujian/x highlights "Daftar ujian", not "Ringkasan"
  const active = menu.filter((m) => path === m.href || path.startsWith(m.href + "/")).sort((a, b) => b.href.length - a.href.length)[0];
  const today = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className={`shell ${open ? "drawer-open" : ""}`}>
      <aside className="side" aria-label="Menu utama">
        <div className="brand">
          <span className="logo"><Icon name="book" /></span>
          <span><b>Ujian<span>Sekolah</span></b><small>Platform asesmen sekolah</small></span>
        </div>
        <div className="side-label">RUANG KERJA <span className="pill p-green plain">{role === "ADMIN" ? "ADMIN" : "GURU"}</span></div>
        <nav className="menu">
          {menu.map((m) => (
            <Link key={m.href} href={m.href} className={m === active ? "on" : ""} aria-current={m === active ? "page" : undefined}>
              <Icon name={m.icon} />
              {m.label}
              {!!m.badge && <span className={`count ${m.badgeLive ? "live" : ""}`}>{m.badge}</span>}
            </Link>
          ))}
        </nav>
        <div className="side-tip">
          <Icon name="shield" />
          <b>Ujian lebih terjaga</b>
          Siswa yang meninggalkan halaman ujian langsung terkunci dan tercatat di Pantau ujian.
        </div>
        <div className="side-foot">
          <span className="tile" style={{ width: 36, height: 36, borderRadius: 10 }}><Icon name="cap" size="sm" /></span>
          <div><b>Ujian Sekolah</b>PTS &amp; PAS online</div>
        </div>
      </aside>
      <div className="scrim" onClick={() => setOpen(false)} />
      <header className="topbar">
        <div className="in">
          <button className="iconbtn burger" onClick={() => setOpen(true)} aria-label="Buka menu"><Icon name="menu" /></button>
          <div className="crumbs">Ruang kerja <Icon name="right" size="sm" /> <b>{active?.label ?? "Ruang kerja"}</b></div>
          <div className="who">
            <span className="today">{today}</span>
            <span className="avatar" aria-hidden="true">{initials(nama)}</span>
            <span className="meta hide-sm"><b>{nama}</b><br /><span>{role === "ADMIN" ? "Administrator" : "Guru"}</span></span>
            <form action="/logout" method="post"><button className="iconbtn" aria-label="Keluar" title="Keluar"><Icon name="logout" /></button></form>
          </div>
        </div>
      </header>
      <main className="app"><div className="wrap">{children}</div></main>
      <footer className="app"><div><span>Ujian Sekolah · ruang ujian yang tertib</span><span>PTS &amp; PAS</span></div></footer>
    </div>
  );
}
