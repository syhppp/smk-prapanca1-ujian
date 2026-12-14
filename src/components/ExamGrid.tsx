"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import LocalTime from "@/components/LocalTime";
import { ask, toast } from "@/lib/ui";
import type { ExamCard } from "@/lib/pantau";
import { bukaUjian, tutupUjian } from "@/app/admin/ujian/[id]/actions";
import { hapusUjianPermanen } from "@/app/guru/ujian/actions";

type Status = "buka" | "jadwal" | "tutup";
const status = (e: ExamCard, now: number): Status => (now < Date.parse(e.mulai) ? "jadwal" : now > Date.parse(e.selesai) ? "tutup" : "buka");
const GROUPS: [Status, string][] = [["buka", "Sedang dibuka"], ["jadwal", "Terjadwal"], ["tutup", "Selesai"]];

/** Exams grouped by schedule (open, upcoming, finished) with an STS/SAS filter and search.
 *  Admin opens/closes inline; guru manages questions inline; everything else sits in the row menu. */
export default function ExamGrid({ exams, admin }: { exams: ExamCard[]; admin: boolean }) {
  const router = useRouter();
  const [tab, setTab] = useState("");
  const [cari, setCari] = useState("");
  const [menu, setMenu] = useState<string | null>(null);
  const now = Date.now();
  const shown = exams.filter((e) => (!tab || e.jenis === tab) && (!cari || `${e.judul} ${e.mapel} ${e.kelas.join(" ")}`.toLowerCase().includes(cari)));

  useEffect(() => {
    if (!menu) return;
    const out = (e: Event) => !(e.target as HTMLElement).closest?.(".more") && setMenu(null);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => (document.removeEventListener("pointerdown", out), document.removeEventListener("keydown", esc));
  }, [menu]);

  async function tutup(e: ExamCard) {
    if (!(await ask("Tutup ujian sekarang?", "Siswa tidak bisa memulai lagi. Siswa yang sedang mengerjakan dikumpulkan otomatis dengan jawaban yang sudah tersimpan.", "Tutup ujian", true))) return;
    await tutupUjian(e.id);
    toast("Ujian ditutup");
    router.refresh();
  }
  async function buka(e: ExamCard) {
    // the close time is set by the server when the admin confirms, so the dialog gives the length and the toast the time
    if (!(await ask("Buka ujian sekarang?", `Siswa ${e.kelas.join(", ")} bisa langsung masuk dengan Password Masuk. Ujian ditutup ${e.durasiMenit + 30} menit setelah Anda menekan Buka ujian (durasi ${e.durasiMenit} menit + 30 menit). Jadwal lama diganti.`, "Buka ujian"))) return;
    const r = await bukaUjian(e.id);
    if (!r.ok || !r.selesai) return toast(r.pesan ?? "Gagal membuka ujian", "err");
    // the school is in WIB whatever the device clock zone is
    const jam = new Date(r.selesai).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
    toast(`Ujian dibuka sampai ${jam} WIB`);
    router.refresh();
  }
  async function hapus(e: ExamCard) {
    setMenu(null);
    const ada = e.peserta > 0 && e.kumpul + e.aktif > 0;
    const msg = ada
      ? `"${e.judul}" beserta soal, jawaban, nilai, dan catatan pelanggaran siswa dihapus permanen. Unduh Excel dulu bila hasilnya masih dibutuhkan.`
      : `"${e.judul}" beserta semua soalnya dihapus permanen.`;
    if (!(await ask("Hapus ujian ini?", msg, "Hapus ujian", true))) return;
    const r = await hapusUjianPermanen(e.id);
    if (!r.ok) return toast(r.pesan ?? "Gagal menghapus ujian", "err");
    toast("Ujian dihapus");
    router.refresh();
  }

  function row(e: ExamCard, k: Status) {
    const pct = e.peserta ? Math.round((e.kumpul / e.peserta) * 100) : 0;
    const open = menu === e.id;
    const flags = [
      !e.pg && !e.esai && <span key="s" className="pill p-red">Belum ada soal</span>,
      !e.adaPassword && (admin
        ? <Link key="p" className="pill p-amber" href={`/admin/ujian/${e.id}#password`}>Password belum diatur</Link>
        : <span key="p" className="pill p-amber">Menunggu password admin</span>),
      e.terkunci > 0 && <span key="t" className="pill p-red">{e.terkunci} terkunci</span>,
    ].filter(Boolean);
    return (
      <article key={e.id} className={`xrow ${open ? "open" : ""}`}>
        <span className={`tile ${e.jenis === "SAS" ? "orange" : ""}`} aria-hidden="true">{e.jenis}</span>
        <div className="xmain">
          <Link className="xtitle" href={admin ? `/admin/ujian/${e.id}` : `/guru/ujian/${e.id}/soal`}>{e.mapel} · {e.judul}</Link>
          <p className="xsub">{e.jenis} · Kelas {e.kelas.join(", ")} · {e.durasiMenit} menit · {e.pg} PG, {e.esai} esai</p>
          {flags.length > 0 && <div className="xflags">{flags}</div>}
        </div>
        <div className="xprog">
          {k === "jadwal" ? (
            <>Mulai <b><LocalTime iso={e.mulai} /></b></>
          ) : (
            <>
              <div><b>{e.kumpul}/{e.peserta}</b> mengumpulkan{e.aktif > 0 && <>, <b>{e.aktif}</b> mengerjakan</>}</div>
              <div className="bar"><i style={{ width: `${pct}%` }} /></div>
            </>
          )}
        </div>
        <div className="xacts">
          {admin
            ? k === "buka"
              ? <button className="btn sm red" onClick={() => tutup(e)}>Tutup</button>
              : <button className="btn sm" onClick={() => buka(e)}>Buka</button>
            : <Link className="btn sm light" href={`/guru/ujian/${e.id}/soal`}>Kelola soal</Link>}
          <div className="more">
            <button className="iconbtn" aria-label={`Tindakan lain: ${e.judul}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setMenu(open ? null : e.id)}><Icon name="more" /></button>
            {open && (
              <div className="more-pop" role="menu">
                {admin
                  ? <Link role="menuitem" href={`/admin/ujian/${e.id}`}><Icon name="radio" size="sm" /> Pantau &amp; password</Link>
                  : <Link role="menuitem" href={`/guru/ujian/${e.id}`}><Icon name="edit" size="sm" /> Pengaturan ujian</Link>}
                <Link role="menuitem" href={`/guru/ujian/${e.id}/koreksi`}><Icon name="check" size="sm" /> Koreksi esai</Link>
                <a role="menuitem" href={`/guru/ujian/${e.id}/export`}><Icon name="download" size="sm" /> Unduh nilai (Excel)</a>
                {k !== "buka" && <><hr /><button role="menuitem" className="danger" onClick={() => hapus(e)}><Icon name="trash" size="sm" /> Hapus ujian</button></>}
              </div>
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <>
      <div className="xbar">
        <div className="seg" role="tablist" aria-label="Jenis ujian">
          {[["", "Semua"], ["STS", "STS"], ["SAS", "SAS"]].map(([v, l]) => (
            <button key={v} role="tab" aria-selected={tab === v} className={tab === v ? "on" : ""} onClick={() => setTab(v)}>
              {l} <span className="c">{exams.filter((e) => !v || e.jenis === v).length}</span>
            </button>
          ))}
        </div>
        <div className="search"><Icon name="search" size="sm" /><input className="i" type="search" placeholder="Cari ujian, mapel, atau kelas" aria-label="Cari ujian" value={cari} onChange={(e) => setCari(e.target.value.trim().toLowerCase())} /></div>
      </div>
      {GROUPS.map(([k, label]) => {
        const list = shown.filter((e) => status(e, now) === k);
        if (k === "jadwal") list.reverse(); // exams arrive newest first; upcoming reads better soonest first
        return list.length > 0 && (
          <section key={k} className={`group ${k}`} aria-labelledby={`g-${k}`}>
            <h2 className="group-h" id={`g-${k}`}>{label} <span className="n">{list.length}</span></h2>
            <div className="inset">{list.map((e) => row(e, k))}</div>
          </section>
        );
      })}
      {!shown.length && (
        <div className="inset"><div className="empty"><div className="tile"><Icon name="clip" /></div>
          {exams.length ? "Tidak ada ujian yang cocok." : admin ? "Belum ada ujian. Ujian dibuat oleh guru." : "Belum ada ujian. Pilih Buat ujian untuk memulai."}</div></div>
      )}
    </>
  );
}
