"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { blocksFromTxt } from "@/lib/import/blocks";
import { parseQuestions, type ParsedQuestion } from "@/lib/import/parse";
import { simpanSoalChunk } from "./actions";

const FORMAT = `1. Ibu kota Indonesia adalah ...
A. Bandung
B. Jakarta
C. Surabaya
D. Medan
E. Makassar
Jawaban : B

2. Jelaskan proses fotosintesis!`;

const MAX_W = 800;
const CHUNK_BYTES = 800_000;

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

  async function onFile(file: File | undefined) {
    setQs(null); setWarn(""); setMsg("");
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

  async function simpan() {
    if (!qs) return;
    setBusy(true); setMsg("");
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
    for (let i = 0; i < chunks.length; i++) {
      const r = await simpanSoalChunk(examId, mode, i === 0, chunks[i]).catch(() => ({
        ok: false,
        pesan: `Gagal menyimpan (bagian ${i + 1} dari ${chunks.length}). Periksa sinyal, lalu impor ulang dengan pilihan "Ganti semua soal".`,
      }));
      if (!r.ok) { setMsg(r.pesan); setBusy(false); router.refresh(); return; }
    }
    setMsg(`${qs.length} soal tersimpan`);
    setQs(null); setBusy(false);
    router.refresh();
  }

  const errCount = qs?.filter((q) => q.errors.length).length ?? 0;

  if (locked) return <p className="card text-sm text-slate-600">Ujian sudah dikerjakan siswa, jadi soal tidak bisa diimpor ulang. Kunci jawaban PG masih bisa dibetulkan di bawah.</p>;

  return (
    <div className="card space-y-3">
      <h2 className="font-semibold">Import soal (.docx atau .txt)</h2>
      <details className="text-sm">
        <summary className="cursor-pointer text-blue-700">Lihat format penulisan soal</summary>
        <pre className="mt-2 overflow-x-auto rounded bg-slate-100 p-3 text-xs">{FORMAT}</pre>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700">
          <li>Soal diawali nomor (<code>1.</code> atau <code>1)</code>), pilihan diawali huruf A–E, lalu baris <code>Jawaban : B</code>.</li>
          <li>Soal tanpa pilihan dan tanpa baris Jawaban dianggap <b>esai</b>.</li>
          <li>Gambar dan tabel di Word ikut terbawa. Rumus Equation Word tidak didukung.</li>
          <li>Jika memakai penomoran otomatis Word dan pratinjau terlihat salah, ketik nomor dan huruf secara manual.</li>
        </ul>
      </details>
      <div className="flex flex-wrap gap-2 text-sm">
        <a className="btn-light" href="/template-soal.docx" download>Unduh template .docx</a>
        <a className="btn-light" href="/template-soal.txt" download>Unduh template .txt</a>
      </div>
      <input type="file" accept=".docx,.txt" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} className="block w-full text-sm" />
      {busy && <p className="text-sm text-slate-600">Memproses…</p>}
      {warn && <p className="rounded bg-amber-50 p-2 text-sm text-amber-800">{warn}</p>}
      {msg && <p className="text-sm font-medium" role="status">{msg}</p>}

      {qs && (
        <div className="space-y-3">
          <p className="text-sm">
            Ditemukan <b>{qs.length}</b> soal ({qs.filter((q) => q.jenis === "PG").length} PG, {qs.filter((q) => q.jenis === "ESAI").length} esai).
            {errCount > 0 && <span className="text-red-600"> {errCount} soal bermasalah — perbaiki file lalu unggah ulang.</span>}
          </p>
          <div className="max-h-[28rem] space-y-2 overflow-y-auto">
            {qs.map((q) => (
              <div key={q.nomor} className={`rounded border p-2 text-sm ${q.errors.length ? "border-red-400 bg-red-50" : "border-slate-200"}`}>
                <div className="mb-1 font-semibold">{q.nomor}. {q.jenis}{q.kunci && ` · kunci ${q.kunci}`}</div>
                <div className="soal" dangerouslySetInnerHTML={{ __html: q.html }} />
                {q.options.map((o) => (
                  <div key={o.huruf} className={`soal flex gap-1 ${o.huruf === q.kunci ? "font-semibold text-green-700" : ""}`}>
                    <span>{o.huruf}.</span><div dangerouslySetInnerHTML={{ __html: o.html }} />
                  </div>
                ))}
                {q.errors.map((e) => <p key={e} className="text-red-600">⚠ {e}</p>)}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" checked={mode === "ganti"} onChange={() => setMode("ganti")} /> Ganti semua soal</label>
            <label className="flex items-center gap-2"><input type="radio" checked={mode === "tambah"} onChange={() => setMode("tambah")} /> Tambahkan ke soal yang ada</label>
          </div>
          <div className="flex gap-2">
            <button className="btn" disabled={busy || errCount > 0 || qs.length === 0} onClick={simpan}>Simpan</button>
            <button className="btn-light" disabled={busy} onClick={() => setQs(null)}>Batal</button>
          </div>
        </div>
      )}
    </div>
  );
}
