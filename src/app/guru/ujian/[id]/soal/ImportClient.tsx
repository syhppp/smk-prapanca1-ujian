"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { blocksFromTxt } from "@/lib/import/blocks";
import { parseQuestions, type ParsedQuestion } from "@/lib/import/parse";
import { simpanSoalChunk } from "./actions";

const MAX_W = 800;
const CHUNK_BYTES = 800_000;
type Impor = { id: string; chunks: ParsedQuestion[][]; dari: number };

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

  /** Continue an interrupted import from the failed chunk with the same id (the server skips chunks it already has). */
  async function simpan(job: Impor | null) {
    if (!qs) return;
    setBusy(true); setMsg("");
    if (!job) {
      // send in chunks so each request stays well under the hosting body limit
      const chunks: ParsedQuestion[][] = [];
      let cur: ParsedQuestion[] = [];
      let size = 0;
      for (const q of qs) {
        const s = JSON.stringify(q).length;
        if (cur.length && size + s > CHUNK_BYTES) { chunks.push(cur); cur = []; size = 0; }
        cur.push(q); size += s;
      }
      if (cur.length) chunks.push(cur);
      job = { id: crypto.randomUUID(), chunks, dari: 0 };
    }
    for (let i = job.dari; i < job.chunks.length; i++) {
      const r = await simpanSoalChunk(examId, mode, i === 0, job.chunks[i], `${job.id}:${i}`).catch(() => null);
      if (!r?.ok) {
        setLanjut({ ...job, dari: i });
        setMsg(r?.pesan ?? (
          `Bagian ${i + 1} dari ${job.chunks.length} belum terkirim${i ? `; ${i} bagian pertama sudah tersimpan` : ""}. ` +
          "Periksa sinyal lalu tekan Lanjutkan. Bagian yang sudah tersimpan tidak akan terduplikasi. Jangan pilih file lagi dan jangan tutup halaman ini."
        ));
        setBusy(false); router.refresh(); return;
      }
    }
    setLanjut(null);
    setMsg(`${qs.length} soal tersimpan`);
    setQs(null); setBusy(false);
    router.refresh();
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
              {/* the mode cannot change halfway: the rest of an interrupted import must land the same way */}
              <label className="check"><input type="radio" checked={mode === "ganti"} disabled={!!lanjut} onChange={() => setMode("ganti")} /> Ganti semua soal</label>
              <label className="check"><input type="radio" checked={mode === "tambah"} disabled={!!lanjut} onChange={() => setMode("tambah")} /> Tambahkan</label>
              <span className="spacer" />
              <button className="btn ghost" disabled={busy || !!lanjut} onClick={() => setQs(null)}>Batal</button>
              {lanjut ? (
                <button className="btn" disabled={busy} onClick={() => simpan(lanjut)}><Icon name="refresh" size="sm" /> Lanjutkan (bagian {lanjut.dari + 1} dari {lanjut.chunks.length})</button>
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
