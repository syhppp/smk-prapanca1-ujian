"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon, { type IconName } from "@/components/Icon";

export type MenuItem = { href: string; label: string; short: string; icon: IconName; badge?: number; badgeLive?: boolean };

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** Glass bar on top for admin and guru pages. The menu sits inside it on wide screens (icons only below 1200px)
 *  and moves to a floating tab bar at the bottom on phones. */
export default function AppShell({ nama, role, menu, children }: { nama: string; role: "ADMIN" | "GURU"; menu: MenuItem[]; children: React.ReactNode }) {
  const path = usePathname();
  // longest matching href wins, so /admin/ujian/x highlights "Daftar ujian", not "Ringkasan"
  const active = menu.filter((m) => path === m.href || path.startsWith(m.href + "/")).sort((a, b) => b.href.length - a.href.length)[0];
  const badge = (m: MenuItem) => !!m.badge && <span className={`count ${m.badgeLive ? "live" : ""}`}>{m.badge}</span>;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="in">
          <div className="brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="logo-img" src="/logo-smk.png" alt="Logo SMK Prapanca 1 Surabaya" width={38} height={38} />
            <span><b>SMK Prapanca 1</b><small>Surabaya · Ujian online</small></span>
          </div>
          <nav className="menu" aria-label="Menu utama">
            {menu.map((m) => (
              <Link key={m.href} href={m.href} className={m === active ? "on" : ""} aria-current={m === active ? "page" : undefined} title={m.label}>
                <Icon name={m.icon} />
                <span className="lbl">{m.label}</span>
                {badge(m)}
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
      <nav className="tabbar" aria-label="Menu utama">
        {menu.map((m) => (
          <Link key={m.href} href={m.href} className={m === active ? "on" : ""} aria-current={m === active ? "page" : undefined}>
            <Icon name={m.icon} />
            {m.short}
            {badge(m)}
          </Link>
        ))}
      </nav>
    </div>
  );
}
