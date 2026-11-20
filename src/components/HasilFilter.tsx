"use client";

import { useRouter, usePathname } from "next/navigation";
import { useState } from "react";
import Icon from "@/components/Icon";

/** Exam picker + name search for the results page; both live in the URL so the server filters. */
export default function HasilFilter({ exams, ujian, q }: { exams: { id: string; label: string }[]; ujian: string; q: string }) {
  const router = useRouter();
  const path = usePathname();
  const [cari, setCari] = useState(q);
  const go = (u: string, c: string) => {
    const p = new URLSearchParams();
    if (u) p.set("ujian", u);
    if (c) p.set("q", c);
    router.replace(`${path}${p.size ? `?${p}` : ""}`);
  };
  return (
    <form className="toolbar" style={{ margin: 0, flex: 1 }} onSubmit={(e) => { e.preventDefault(); go(ujian, cari.trim()); }}>
      <select className="i mini" value={ujian} onChange={(e) => go(e.target.value, cari.trim())} aria-label="Pilih ujian">
        <option value="">Semua ujian</option>
        {exams.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
      </select>
      <div className="search"><Icon name="search" size="sm" /><input className="i" type="search" placeholder="Cari peserta… (Enter)" aria-label="Cari peserta" value={cari} onChange={(e) => setCari(e.target.value)} /></div>
    </form>
  );
}
