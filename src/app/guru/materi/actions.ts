"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import prisma from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { daftarKelas } from "@/lib/guru";
import { bolehUbah, jenisBerkas, MAKS_UNGGAH, parseTautan, ukuranTeks } from "@/lib/materi";

export type HasilMateri = { ok: boolean; pesan: string } | null;

async function milikSaya(id: string) {
  const user = await requireRole("GURU", "ADMIN");
  const m = await prisma.materi.findUnique({ where: { id }, select: { id: true, guruId: true, kelas: true } });
  return m && bolehUbah(user, m) ? { user, m } : null;
}

export async function simpanMateri(_p: HasilMateri, form: FormData): Promise<HasilMateri> {
  const user = await requireRole("GURU", "ADMIN");
  const id = String(form.get("id") ?? "");
  const judul = String(form.get("judul") ?? "").trim().slice(0, 200);
  const mapel = String(form.get("mapel") ?? "").trim().slice(0, 100);
  const isi = String(form.get("isi") ?? "").slice(0, 20_000);
  const kelasAda = new Set(await daftarKelas());
  const kelas = form.getAll("kelas").map(String).filter((k) => kelasAda.has(k));
  const { ok: tautan, salah } = parseTautan(String(form.get("tautan") ?? ""));
  const berkas = form.getAll("berkas").filter((f): f is File => typeof f === "object" && f.size > 0);

  if (!judul || !mapel) return { ok: false, pesan: "Judul dan mapel wajib diisi" };
  if (!kelas.length) return { ok: false, pesan: "Pilih minimal satu kelas" };
  if (salah.length) return { ok: false, pesan: `Tautan tidak valid (harus diawali https://): ${salah[0]}` };
  const ditolak = berkas.find((f) => !jenisBerkas(f.name));
  if (ditolak) return { ok: false, pesan: `Jenis file tidak didukung: ${ditolak.name}. Gunakan PDF, gambar, Word, PowerPoint, atau Excel.` };
  const total = berkas.reduce((n, f) => n + f.size, 0);
  if (total > MAKS_UNGGAH) return { ok: false, pesan: `Total file ${ukuranTeks(total)}, maksimal ${ukuranTeks(MAKS_UNGGAH)} sekali simpan. Unggah sebagian, simpan, lalu tambah sisanya.` };

  if (id && !(await milikSaya(id))) return { ok: false, pesan: "Materi tidak ditemukan" };
  const data = { judul, mapel, kelas, isi, tautan };
  const m = id ? await prisma.materi.update({ where: { id }, data }) : await prisma.materi.create({ data: { ...data, guruId: user.id } });
  for (const f of berkas)
    await prisma.berkasMateri.create({
      data: { materiId: m.id, nama: f.name.slice(0, 200), mime: jenisBerkas(f.name)!, ukuran: f.size, data: Buffer.from(await f.arrayBuffer()) },
    });
  revalidatePath("/guru/materi");
  revalidatePath("/siswa/materi");
  if (!id) redirect(`/guru/materi/${m.id}?baru=1`);
  revalidatePath(`/guru/materi/${id}`);
  return { ok: true, pesan: berkas.length ? `Materi tersimpan, ${berkas.length} file ditambahkan` : "Materi tersimpan" };
}

export async function hapusBerkas(form: FormData): Promise<void> {
  const b = await prisma.berkasMateri.findUnique({ where: { id: String(form.get("id")) }, select: { id: true, materiId: true } });
  if (!b || !(await milikSaya(b.materiId))) return;
  await prisma.berkasMateri.delete({ where: { id: b.id } });
  revalidatePath(`/guru/materi/${b.materiId}`);
  revalidatePath("/siswa/materi");
}

export async function hapusMateri(form: FormData): Promise<void> {
  const id = String(form.get("id"));
  if (!(await milikSaya(id))) return;
  await prisma.materi.delete({ where: { id } });
  revalidatePath("/guru/materi");
  revalidatePath("/siswa/materi");
  redirect("/guru/materi");
}
