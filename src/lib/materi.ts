/** Rules for e-learning material: who may see or change it, which files and links are accepted. */

/** Total upload size per save. Vercel refuses request bodies above 4.5 MB. */
export const MAKS_UNGGAH = 4 * 1024 * 1024;

const JENIS: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
export const TERIMA_BERKAS = Object.keys(JENIS).map((e) => `.${e}`).join(",");

/** Mime type from the file name, or null when the type is not allowed (no SVG/HTML: they could run scripts). */
export function jenisBerkas(nama: string): string | null {
  const ext = nama.toLowerCase().split(".").pop() ?? "";
  return JENIS[ext] ?? null;
}

/** PDF and pictures open in the browser; office files are downloaded. */
export const bukaLangsung = (mime: string) => mime === "application/pdf" || mime.startsWith("image/");

/** One link per line; only http(s) is accepted so a link can never run script. */
export function parseTautan(teks: string): { ok: string[]; salah: string[] } {
  const ok: string[] = [];
  const salah: string[] = [];
  for (const baris of teks.split(/\r?\n/).map((b) => b.trim()).filter(Boolean)) {
    try {
      const u = new URL(baris);
      if (u.protocol === "http:" || u.protocol === "https:") ok.push(u.toString());
      else salah.push(baris);
    } catch {
      salah.push(baris);
    }
  }
  return { ok, salah };
}

type Pengguna = { id: string; role: string; kelas: string | null };
type Milik = { guruId: string; kelas: string[] };

/** Admin: all. Guru: own material. Siswa: material listing their class. */
export function bolehLihat(u: Pengguna, m: Milik): boolean {
  if (u.role === "ADMIN") return true;
  if (u.role === "GURU") return m.guruId === u.id;
  return u.role === "SISWA" && !!u.kelas && m.kelas.includes(u.kelas);
}

export function bolehUbah(u: Pengguna, m: Milik): boolean {
  return u.role === "ADMIN" || (u.role === "GURU" && m.guruId === u.id);
}

export const ukuranTeks = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);
