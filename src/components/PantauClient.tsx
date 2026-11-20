"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { ask, toast } from "@/lib/ui";
import type { FeedItem, MonitorRow, RowStatus } from "@/lib/pantau";
import { bukaAkses, putusAkses } from "@/app/admin/ujian/[id]/actions";

type Data = { rows: MonitorRow[]; feed: FeedItem[]; exams: { id: string; label: string }[] };

const ST: Record<RowStatus, [string, string]> = {
  BELUM_MULAI: ["Belum mulai", "p-gray"], MENGERJAKAN: ["Mengerjakan", "p-blue"], TERKUNCI: ["Terkunci", "p-amber"], SELESAI: ["Selesai", "p-green"], DIPUTUS: ["Diputus", "p-red"],
};
const CHIPS: [string, string, string][] = [
  ["", "Semua", "#64748b"], ["MENGERJAKAN", "Mengerjakan", "#1e3a8a"], ["TERKUNCI", "Terkunci", "#d97706"],
  ["FLAG", "Ada pelanggaran", "#dc2626"], ["SELESAI", "Selesai", "#15803d"], ["BELUM_MULAI", "Belum mulai", "#94a3b8"],
];
const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const jam = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

/** Live supervision table. Without examId: every exam being watched now; with examId: that exam only. */
export default function PantauClient({ examId }: { examId?: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [ujian, setUjian] = useState("");
  const [fst, setFst] = useState("");
  const [cari, setCari] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [baru, setBaru] = useState<Set<string>>(new Set());
  const seen = useRef(new Map<string, number>());

  const muat = useCallback(async () => {
    if (document.querySelector(".modal")) return; // don't redraw under an open dialog
    try {
      const res = await fetch(`/api/admin/pantau${examId ? `?exam=${examId}` : ""}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const d: Data = await res.json();
      const up = new Set<string>();
      for (const r of d.rows) {
        const k = `${r.examId}:${r.userId}`;
        if (seen.current.has(k) && r.pelanggaran > seen.current.get(k)!) {
          up.add(k);
          toast(`${r.nama}: ${r.detail.find((x) => x.mengunci)?.label ?? "pelanggaran"}`, "err");
        }
        seen.current.set(k, r.pelanggaran);
      }
      setBaru(up);
      setData(d);
      setErr(false);
    } catch {
      setErr(true);
    }
  }, [examId]);

  useEffect(() => {
    void muat();
    const iv = setInterval(muat, 3000);
    return () => clearInterval(iv);
  }, [muat]);

  async function aksi(r: MonitorRow, putus: boolean) {
    const ok = putus
      ? await ask("Putus akses siswa?", `${r.nama} langsung keluar dari ujian dan nilainya 0. Akses bisa dibuka kembali nanti.`, "Putus akses", true)
      : await ask("Buka akses kembali?", `Jawaban lama ${r.nama} dihapus dan siswa mengulang dari awal dengan waktu penuh.`, "Buka akses");
    if (!ok) return;
    try {
      await (putus ? putusAkses : bukaAkses)(r.examId, r.userId);
      toast(putus ? "Akses siswa diputus" : "Akses dibuka kembali");
    } catch {
      toast("Gagal, periksa koneksi lalu coba lagi", "err");
    }
    await muat();
  }

  if (!data) return <div className="panel">{err ? <div className="empty">Gagal memuat data, mencoba lagi…</div> : <div className="empty">Memuat pemantauan…</div>}</div>;

  const rows = data.rows.filter((r) => !ujian || r.examId === ujian);
  const count = (s: string) => (s === "" ? rows.length : s === "FLAG" ? rows.filter((r) => r.terindikasi || r.pelanggaran > 0).length : rows.filter((r) => r.status === s).length);
  const shown = rows.filter(
    (r) => (!cari || r.nama.toLowerCase().includes(cari) || r.username.includes(cari)) && (!fst || (fst === "FLAG" ? r.terindikasi || r.pelanggaran > 0 : r.status === fst)),
  );
  const dalamSesi = count("MENGERJAKAN") + count("TERKUNCI");

  return (
    <>
      {!examId && (
        <div className="live">
          {data.exams.length ? (
            <>
              <b>Pemantauan sesi</b>
              <span>{dalamSesi} peserta dalam sesi · {data.exams.length} ujian dibuka</span>
              <span className="spacer" />
              {data.exams.length > 1 && (
                <select className="i mini" value={ujian} onChange={(e) => setUjian(e.target.value)} aria-label="Pilih ujian">
                  <option value="">Semua ujian</option>
                  {data.exams.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
                </select>
              )}
              <span>Pembaruan tiap 3 detik{err && " · koneksi terputus"}</span>
            </>
          ) : (
            <>
              <b>Tidak ada ujian yang sedang dibuka</b>
              <span className="spacer" />
              <Link className="btn sm light" href="/admin/ujian">Buka ujian di Daftar ujian</Link>
            </>
          )}
        </div>
      )}

      <div className="fchips" style={{ marginBottom: 16 }}>
        {CHIPS.map(([v, l, col]) => (
          <button key={v} className={`fchip ${fst === v ? "on" : ""}`} style={{ ["--c" as string]: col }} onClick={() => setFst(v)} aria-pressed={fst === v}>
            {l} <b>{count(v)}</b>
          </button>
        ))}
      </div>

      <section className="panel">
        <div className="panel-h">
          <div><h2>Aktivitas peserta</h2><p>Klik jumlah kejadian untuk melihat rinciannya.</p></div>
          <div className="toolbar" style={{ margin: 0 }}>
            <div className="search"><Icon name="search" size="sm" /><input className="i" type="search" placeholder="Cari peserta…" aria-label="Cari peserta" value={cari} onChange={(e) => setCari(e.target.value.trim().toLowerCase())} /></div>
          </div>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Peserta</th>{!examId && <th>Ujian</th>}<th>Progres</th><th>Status</th><th>Indikasi</th><th>Koneksi</th><th /></tr></thead>
            <tbody>
              {shown.map((r) => {
                const k = `${r.examId}:${r.userId}`;
                const aktif = r.status === "MENGERJAKAN" || r.status === "TERKUNCI";
                return (
                  <Fragment key={k}>
                    <tr className={`${r.terindikasi ? "flag" : ""} ${baru.has(k) ? "new" : ""}`}>
                      <td>
                        <div className="person"><span className="avatar">{initials(r.nama)}</span>
                          <div><b>{r.nama}</b><span>{r.terindikasi ? <span style={{ color: "var(--danger)", fontWeight: 700 }}><Icon name="alert" size="sm" /> Terindikasi melanggar</span> : r.kelas}</span></div></div>
                      </td>
                      {!examId && <td><b style={{ fontSize: 14 }}>{r.ujian}</b><br /><span className="mut" style={{ fontSize: 13 }}>{r.jenis}</span></td>}
                      <td className="prog"><small>{r.dijawab}/{r.jumlahSoal} soal</small><div className="bar"><i style={{ width: `${r.jumlahSoal ? (r.dijawab / r.jumlahSoal) * 100 : 0}%` }} /></div></td>
                      <td><span className={`pill ${ST[r.status][1]}`}>{ST[r.status][0]}</span></td>
                      <td>
                        {r.detail.length ? (
                          <button className={`linkbtn ${r.pelanggaran ? "hot" : ""}`} onClick={() => setOpen(open === k ? null : k)} aria-expanded={open === k}>
                            {r.pelanggaran} kejadian{r.catatan > 0 && <span className="mut"> +{r.catatan}</span>}
                          </button>
                        ) : <span className="mut">–</span>}
                      </td>
                      <td>{aktif ? (r.online ? <span className="pill p-green plain"><Icon name="wifi" size="sm" /> Online</span> : <span className="pill p-gray plain">Offline</span>) : <span className="mut">–</span>}</td>
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        {r.status === "DIPUTUS" ? (
                          <button className="btn light sm" onClick={() => aksi(r, false)}><Icon name="unlock" size="sm" /> Buka akses</button>
                        ) : r.status !== "SELESAI" && (
                          <button className="btn red sm" onClick={() => aksi(r, true)}><Icon name="power" size="sm" /> Putus</button>
                        )}
                      </td>
                    </tr>
                    {open === k && (
                      <tr className="log"><td colSpan={examId ? 6 : 7}><ul>
                        {r.detail.map((d, i) => (
                          <li key={i}><time>{new Date(d.createdAt).toLocaleTimeString("id-ID")}</time><span className={`pill ${d.mengunci ? "p-red" : "p-gray"}`}>{d.mengunci ? "Dihitung" : "Catatan"}</span>{d.label}</li>
                        ))}
                      </ul></td></tr>
                    )}
                  </Fragment>
                );
              })}
              {!shown.length && (
                <tr><td colSpan={7}><div className="empty"><div className="tile"><Icon name="users" /></div>{rows.length ? "Tidak ada peserta yang cocok." : "Belum ada peserta pada ujian yang dibuka."}</div></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="panel-h"><div><h2>Catatan pengawasan</h2><p>Aktivitas terbaru dari ujian ini.</p></div></div>
        <Feed items={data.feed} />
      </section>
    </>
  );
}

export function Feed({ items }: { items: FeedItem[] }) {
  if (!items.length) return <div className="empty"><div className="tile"><Icon name="pulse" /></div>Belum ada aktivitas.</div>;
  return (
    <ul className="feed">
      {items.map((x, i) => (
        <li key={i}><span className={`fi ${x.tone}`}><Icon name={x.icon} size="sm" /></span><div><b>{x.who}</b><p>{x.what}</p></div><time>{jam(x.at)}</time></li>
      ))}
    </ul>
  );
}
