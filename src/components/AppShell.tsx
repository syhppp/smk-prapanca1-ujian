"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Icon, { type IconName } from "@/components/Icon";

export type MenuItem = { href: string; label: string; icon: IconName; badge?: number; badgeLive?: boolean };

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** One floating glass nav bar (brand + menu + user) for admin and guru pages. Below 1200px the menu drops down from the burger. */
export default function AppShell({ nama, role, menu, children }: { nama: string; role: "ADMIN" | "GURU"; menu: MenuItem[]; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(false);
  }, [path]);
  // longest matching href wins, so /admin/ujian/x highlights "Daftar ujian", not "Ringkasan"
  const active = menu.filter((m) => path === m.href || path.startsWith(m.href + "/")).sort((a, b) => b.href.length - a.href.length)[0];

  return (
    <div className={`shell ${open ? "drawer-open" : ""}`}>
      <div className="scrim" onClick={() => setOpen(false)} />
      <header className="topbar">
        <div className="in">
          <button className="iconbtn burger" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open} aria-controls="menu-utama"><Icon name="menu" /></button>
          <div className="brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="logo-img" src="/logo-smk.jpg" alt="Logo SMK Prapanca 1 Surabaya" width={38} height={38} />
            <span><b>SMK Prapanca 1</b><small>Surabaya · Ujian online</small></span>
          </div>
          <nav id="menu-utama" className="menu" aria-label="Menu utama">
            {menu.map((m) => (
              <Link key={m.href} href={m.href} className={m === active ? "on" : ""} aria-current={m === active ? "page" : undefined}>
                <Icon name={m.icon} />
                {m.label}
                {!!m.badge && <span className={`count ${m.badgeLive ? "live" : ""}`}>{m.badge}</span>}
              </Link>
            ))}
          </nav>
          <div className="who">
            <span className="avatar" aria-hidden="true">{initials(nama)}</span>
            <span className="meta hide-sm"><b>{nama}</b><br /><span>{role === "ADMIN" ? "Administrator" : "Guru"}</span></span>
            <form action="/logout" method="post"><button className="iconbtn" aria-label="Keluar" title="Keluar"><Icon name="logout" /></button></form>
          </div>
        </div>
      </header>
      <main className="app"><div className="wrap">{children}</div></main>
      <footer className="app"><div><span>SMK Prapanca 1 Surabaya · ruang ujian yang tertib</span><span>STS &amp; SAS</span></div></footer>
    </div>
  );
}
