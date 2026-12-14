"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { blocksFromTxt } from "@/lib/import/blocks";
import { parseQuestions, type ParsedQuestion } from "@/lib/import/parse";
import { terbitkanSoal, unggahGambarImpor } from "./actions";

const MAX_W = 800;
const CHUNK_BYTES = 800_000; // images per request, well under the hosting body limit
const MAKS_TEKS = 3_500_000; // all question text goes in one request (limit 4.5 MB, with room for JSON escaping)
const DATA_IMG = /src="(data:image\/[^"]+)"/g;
/** One import: mode fixed when it starts; `gambar` maps each inline image to its uploaded id (kept across Lanjutkan). */
type Impor = { id: string; mode: "ganti" | "tambah"; items: ParsedQuestion[]; gambar: Record<string, string> };
const semuaHtml = (items: ParsedQuestion[]) => items.flatMap((q) => [q.html, ...q.options.map((o) => o.html)]);

/** Downscale an image to MAX_W px wide JPEG so exam pages stay light on mobile data. */
async function shrink(dataUrl: string): Promise<string> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const scale = Math.min(1, MAX_W / img.naturalWidth);
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * scale);
  c.height = Math.round(img.naturalHeight * scale);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff"; // transparent PNGs would turn black in JPEG
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

/** Shrink every embedded data: image in the html (done after mammoth: its async image hook is not awaited reliably). */
async function shrinkImages(html: string): Promise<string> {
  const srcs = [...new Set([...html.matchAll(/src="(data:image\/[^"]+)"/g)].map((m) => m[1]))];
  for (const src of srcs) {
    const small = await shrink(src).catch(() => src);
    html = html.split(src).join(small);
  }
  return html;
}

async function readWord(file: File) {
  const { readDocx } = await import("@/lib/import/docx"); // loads mammoth only when needed
  const res = await readDocx(await file.arrayBuffer());
  for (const b of res.blocks) b.html = await shrinkImages(b.html);
  return res;
}

export default function ImportClient({ examId, locked }: { examId: string; locked: boolean }) {
  const router = useRouter();
  const [qs, setQs] = useState<ParsedQuestion[] | null>(null);
  const [warn, setWarn] = useState("");
  const [msg, setMsg] = useState("");
  const [mode, setMode] = useState<"ganti" | "tambah">("ganti");
  const [busy, setBusy] = useState(false);
  const [lanjut, setLanjut] = useState<Impor | null>(null);

  async function onFile(file: File | undefined) {
    setQs(null); setWarn(""); setMsg(""); setLanjut(null);
    if (!file) return;
    setBusy(true);
    try {
      if (file.name.toLowerCase().endsWith(".docx")) {
        const { blocks, adaRumus } = await readWord(file);
        if (adaRumus) setWarn("File berisi rumus Equation Word yang tidak didukung dan akan hilang. Ganti rumus dengan teks biasa atau gambar.");
        setQs(parseQuestions(blocks));
      } else if (file.name.toLowerCase().endsWith(".txt")) {
        setQs(parseQuestions(blocksFromTxt(await file.text())));
      } else setMsg("File harus .docx atau .txt");
    } catch {
      setMsg("File tidak bisa dibaca. Pastikan file .docx (bukan .doc) atau .txt.");
    } finally {
      setBusy(false);
    }
  }

  /**
   * Images first (invisible to students until published), then every question in one request that the server applies
   * in one transaction. Lanjutkan reruns the same job: uploaded images are skipped and a published import is not repeated.
   */
  async function simpan(job: Impor | null) {
    if (!qs) return;
    setMsg("");
    if (!job) {
      // size once images become short /api/gambar links
      const teks = semuaHtml(qs).reduce((n, h) => n + h.replace(DATA_IMG, "x".repeat(60)).length, 0);
      if (teks > MAKS_TEKS) return setMsg("Teks soal terlalu besar untuk sekali simpan. Bagi file menjadi dua, impor yang pertama dengan pilihan yang Anda mau, lalu yang kedua dengan Tambahkan.");
      job = { id: crypto.randomUUID(), mode, items: qs, gambar: {} };
    }
    const j = job;
    setBusy(true); setLanjut(null);
    try {
      const sisa = [...new Set(semuaHtml(j.items).flatMap((h) => [...h.matchAll(DATA_IMG)].map((m) => m[1])))].filter((u) => !j.gambar[u]);
      for (let i = 0; i < sisa.length; ) {
        const batch: string[] = [];
        for (let size = 0; i < sisa.length && (!batch.length || size + sisa[i].length <= CHUNK_BYTES); i++) {
          size += sisa[i].length;
          batch.push(sisa[i]);
        }
        const r = await unggahGambarImpor(examId, batch);
        if (!r.ok || !r.ids) return setMsg(r.pesan);
        batch.forEach((u, k) => (j.gambar[u] = r.ids![k]));
      }
      const pakaiId = (h: string) => h.replace(DATA_IMG, (m, u: string) => (j.gambar[u] ? `src="/api/gambar/${j.gambar[u]}"` : m));
      const items = j.items.map((q) => ({ ...q, html: pakaiId(q.html), options: q.options.map((o) => ({ ...o, html: pakaiId(o.html) })) }));
      const r = await terbitkanSoal(examId, j.mode, items, j.id);
      if (!r.ok) return setMsg(r.pesan);
      setMsg(r.pesan);
      setQs(null);
      router.refresh();
    } catch {
      setLanjut(j);
      setMsg("Soal belum tersimpan karena koneksi terputus. Soal yang lama masih utuh. Periksa sinyal lalu tekan Lanjutkan; gambar yang sudah terkirim tidak dikirim ulang.");
    } finally {
      setBusy(false);
    }
  }

  const errCount = qs?.filter((q) => q.errors.length).length ?? 0;

  if (locked)
    return (
      <div className="note warn" style={{ marginBottom: 20 }}>
        <Icon name="lock" />
        <div>Ujian sudah dikerjakan siswa, jadi soal tidak bisa diimpor ulang. <b>Kunci jawaban PG masih bisa dibetulkan</b> di bawah — nilai dihitung ulang otomatis.</div>
      </div>
    );

  return (
    <section className="panel">
      <div className="panel-h"><div><h2>Impor soal</h2><p>Pilih file Word (.docx) atau teks (.txt), periksa pratinjau, lalu simpan.</p></div></div>
      <div className="panel-b">
        <label className="file">
          <Icon name="file" size="lg" />
          <b>{busy ? "Memproses…" : "Pilih file soal"}</b>
          <span>.docx atau .txt</span>
          <input type="file" accept=".docx,.txt" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        {warn && <div className="note warn" style={{ marginTop: 12 }}><Icon name="alert" /><div>{warn}</div></div>}
        {msg && <p className="ok" role="status">{msg}</p>}

        {qs && (
          <>
            <div className={`note ${errCount ? "warn" : "info"}`} style={{ margin: "14px 0" }}>
              <Icon name={errCount ? "alert" : "check"} />
              <div>Ditemukan <b>{qs.length} soal</b> ({qs.filter((q) => q.jenis === "PG").length} PG, {qs.filter((q) => q.jenis === "ESAI").length} esai).
                {errCount > 0 ? ` ${errCount} soal bermasalah — perbaiki file lalu unggah ulang.` : " Periksa pratinjau, lalu simpan."}</div>
            </div>
            <div style={{ maxHeight: 440, overflowY: "auto", paddingRight: 4 }}>
              {qs.map((q) => (
                <div key={q.nomor} className={`card flat q ${q.errors.length ? "bad" : ""}`}>
                  <div className="q-head">
                    <span className="q-num">{q.nomor}</span>
                    <span className={`pill plain ${q.jenis === "PG" ? "p-blue" : "p-orange"}`}>{q.jenis === "PG" ? "Pilihan ganda" : "Esai"}</span>
                    {q.kunci && <span className="pill p-green plain">Kunci {q.kunci}</span>}
                  </div>
                  <div className="soal" dangerouslySetInnerHTML={{ __html: q.html }} />
                  {q.options.map((o) => (
                    <div key={o.huruf} className={`q-opt ${o.huruf === q.kunci ? "key" : ""}`}><span className="h">{o.huruf}.</span><div className="soal" dangerouslySetInnerHTML={{ __html: o.html }} /></div>
                  ))}
                  {q.errors.map((e) => <p key={e} className="err"><Icon name="alert" size="sm" /> {e}</p>)}
                </div>
              ))}
            </div>
            <div className="row" style={{ marginTop: 14 }}>
              {/* the mode is fixed once saving starts: a resumed import must land the same way */}
              <label className="check"><input type="radio" checked={(lanjut?.mode ?? mode) === "ganti"} disabled={busy || !!lanjut} onChange={() => setMode("ganti")} /> Ganti semua soal</label>
              <label className="check"><input type="radio" checked={(lanjut?.mode ?? mode) === "tambah"} disabled={busy || !!lanjut} onChange={() => setMode("tambah")} /> Tambahkan</label>
              <span className="spacer" />
              <button className="btn ghost" disabled={busy} onClick={() => (setQs(null), setLanjut(null))}>Batal</button>
              {lanjut ? (
                <button className="btn" disabled={busy} onClick={() => simpan(lanjut)}><Icon name="refresh" size="sm" /> Lanjutkan menyimpan</button>
              ) : (
                <button className="btn" disabled={busy || errCount > 0 || qs.length === 0} onClick={() => simpan(null)}><Icon name="check" size="sm" /> Simpan soal</button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
