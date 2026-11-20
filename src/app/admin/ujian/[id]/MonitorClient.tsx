"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { LABEL_PELANGGARAN, type JenisPelanggaran } from "@/lib/attempt";
import type { MonitorRow } from "@/app/api/admin/ujian/[examId]/monitor/route";
import { bukaAkses, putusAkses } from "./actions";

type Data = { ringkasan: Record<"belumMulai" | "mengerjakan" | "terkunci" | "selesai" | "diputus", number>; siswa: MonitorRow[] };

const STATUS: Record<MonitorRow["status"], [string, string]> = {
  BELUM_MULAI: ["Belum mulai", "bg-slate-100 text-slate-700"],
  MENGERJAKAN: ["Mengerjakan", "bg-blue-100 text-blue-800"],
  TERKUNCI: ["Terkunci", "bg-amber-100 text-amber-900"],
  SELESAI: ["Selesai", "bg-green-100 text-green-800"],
  DIPUTUS: ["Diputus", "bg-red-100 text-red-800"],
};

const jam = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default function MonitorClient({ examId, ambang }: { examId: string; ambang: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [baru, setBaru] = useState<Set<string>>(new Set());
  const prev = useRef<Map<string, number>>(new Map());

  const muat = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/ujian/${examId}/monitor`, { cache: "no-store" });
      const d: Data = await res.json();
      if (!res.ok) throw new Error();
      // highlight rows whose violation count went up since the last poll
      const up = new Set(d.siswa.filter((s) => prev.current.has(s.userId) && s.pelanggaran > prev.current.get(s.userId)!).map((s) => s.userId));
      prev.current = new Map(d.siswa.map((s) => [s.userId, s.pelanggaran]));
      setBaru(up);
      setData(d);
      setErr("");
    } catch {
      setErr("Gagal memuat data, mencoba lagi…");
    }
  }, [examId]);

  useEffect(() => {
    void muat();
    const iv = setInterval(muat, 5000);
    return () => clearInterval(iv);
  }, [muat]);

  async function aksi(s: MonitorRow, putus: boolean) {
    const msg = putus
      ? `Putus akses ${s.nama}? Siswa langsung keluar dari ujian dan nilainya 0.`
      : `Buka akses ${s.nama}? Jawaban lama dihapus dan siswa mengulang dari awal dengan waktu penuh.`;
    if (!confirm(msg)) return;
    await (putus ? putusAkses : bukaAkses)(examId, s.userId);
    await muat();
  }

  if (!data) return <p className="text-slate-600">{err || "Memuat pemantauan…"}</p>;
  const r = data.ringkasan;
  const chips: [string, number, string][] = [
    ["Belum mulai", r.belumMulai, "bg-slate-100"],
    ["Mengerjakan", r.mengerjakan, "bg-blue-100"],
    ["Terkunci", r.terkunci, "bg-amber-100"],
    ["Selesai", r.selesai, "bg-green-100"],
    ["Diputus", r.diputus, "bg-red-100"],
  ];

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-2 font-semibold">Pemantauan langsung</h2>
        {chips.map(([l, n, c]) => <span key={l} className={`rounded-full px-3 py-1 text-sm ${c}`}>{l}: <b>{n}</b></span>)}
        {err && <span className="text-sm text-red-600">{err}</span>}
      </div>
      <p className="text-xs text-slate-600">Diperbarui otomatis tiap 5 detik. Pelanggaran = kejadian yang mengunci layar{ambang > 0 ? `; ${ambang} atau lebih ditandai merah` : ""}.</p>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="table">
          <thead>
            <tr><th>Siswa</th><th>Kelas</th><th>Status</th><th>Online</th><th>Pelanggaran</th><th></th></tr>
          </thead>
          <tbody>
            {data.siswa.map((s) => {
              const [label, cls] = STATUS[s.status];
              const merah = s.terindikasi || baru.has(s.userId);
              return (
                <Fragment key={s.userId}>
                  <tr className={merah ? "bg-red-50" : ""}>
                    <td>
                      <p className="font-medium">{s.nama}</p>
                      <p className="text-xs text-slate-500">{s.username}</p>
                      {s.terindikasi && <p className="text-xs font-semibold text-red-700">⚠ Terindikasi melanggar</p>}
                    </td>
                    <td>{s.kelas}</td>
                    <td><span className={`rounded px-2 py-0.5 text-xs font-semibold ${cls}`}>{label}</span></td>
                    <td>{s.status === "BELUM_MULAI" || s.status === "SELESAI" || s.status === "DIPUTUS" ? "–" : s.online ? <span className="text-green-700">● online</span> : <span className="text-slate-500">○ offline</span>}</td>
                    <td>
                      {s.detail.length ? (
                        <button className={`underline ${s.pelanggaran ? "font-bold text-red-700" : ""}`} onClick={() => setOpen(open === s.userId ? null : s.userId)}>
                          {s.pelanggaran} {s.detail.length > s.pelanggaran && <span className="font-normal text-slate-500">(+{s.detail.length - s.pelanggaran} catatan)</span>}
                        </button>
                      ) : 0}
                    </td>
                    <td className="whitespace-nowrap">
                      {s.status === "DIPUTUS" ? (
                        <button className="btn-light py-1 text-sm" onClick={() => aksi(s, false)}>Buka akses</button>
                      ) : (
                        <button className="btn-danger py-1 text-sm" onClick={() => aksi(s, true)}>Putus akses</button>
                      )}
                    </td>
                  </tr>
                  {open === s.userId && (
                    <tr>
                      <td colSpan={6} className="bg-slate-50">
                        <ul className="space-y-1 text-sm">
                          {s.detail.map((d, i) => (
                            <li key={i}>
                              <span className="font-mono">{jam(d.createdAt)}</span> — {LABEL_PELANGGARAN[d.jenis as JenisPelanggaran] ?? d.jenis}
                              {!d.mengunci && <span className="text-slate-500"> (hanya dicatat)</span>}
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
