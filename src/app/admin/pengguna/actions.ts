"use server";

import { revalidatePath } from "next/cache";
import type { Role } from "@prisma/client";
import prisma from "@/lib/db";
import { hashPassword, requireRole } from "@/lib/auth";
import { parseUserCsv } from "@/lib/csv-users";

export type ActionResult = { ok: boolean; pesan: string } | null;

export async function uploadCsv(_p: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("ADMIN");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, pesan: "Pilih file CSV dulu" };
  if (file.size > 2_000_000) return { ok: false, pesan: "File terlalu besar (maks 2 MB)" };
  const { rows, errors } = parseUserCsv(await file.text());
  const existing = new Set(
    (await prisma.user.findMany({ where: { username: { in: rows.map((r) => r.username) } }, select: { username: true } })).map((u) => u.username),
  );
  const baru = rows.filter((r) => !existing.has(r.username));
  const data = await Promise.all(
    baru.map(async (r) => ({ nama: r.nama, username: r.username, role: r.role, kelas: r.kelas, passwordHash: await hashPassword(r.password) })),
  );
  await prisma.user.createMany({ data, skipDuplicates: true });
  revalidatePath("/admin/pengguna");
  const parts = [`${baru.length} ditambahkan`];
  if (existing.size) parts.push(`${existing.size} dilewati (username sudah ada): ${[...existing].join(", ")}`);
  if (errors.length) parts.push(`${errors.length} baris error:\n` + errors.map((e) => `baris ${e.baris}: ${e.pesan}`).join("\n"));
  return { ok: errors.length === 0, pesan: parts.join("\n") };
}

function readUser(form: FormData) {
  const role = String(form.get("role")) as Role;
  return {
    nama: String(form.get("nama") ?? "").trim(),
    username: String(form.get("username") ?? "").trim().toLowerCase(),
    password: String(form.get("password") ?? ""),
    role,
    kelas: String(form.get("kelas") ?? "").trim() || null,
  };
}

function validate(u: ReturnType<typeof readUser>, needPassword: boolean): string | null {
  if (!u.nama) return "Nama wajib diisi";
  if (!["ADMIN", "GURU", "SISWA"].includes(u.role)) return "Peran tidak valid";
  if (u.role === "SISWA" && !u.kelas) return "Kelas wajib untuk siswa";
  if (needPassword && !u.password) return "Password wajib diisi";
  return null;
}

export async function tambahUser(_p: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("ADMIN");
  const u = readUser(form);
  const err = validate(u, true) ?? (/^[a-z0-9._-]+$/.test(u.username) ? null : "Username hanya huruf, angka, titik, - dan _");
  if (err) return { ok: false, pesan: err };
  if (await prisma.user.findUnique({ where: { username: u.username } })) return { ok: false, pesan: "Username sudah dipakai" };
  await prisma.user.create({
    data: { nama: u.nama, username: u.username, role: u.role, kelas: u.kelas, passwordHash: await hashPassword(u.password) },
  });
  revalidatePath("/admin/pengguna");
  return { ok: true, pesan: `Pengguna ${u.username} ditambahkan` };
}

export async function ubahUser(_p: ActionResult, form: FormData): Promise<ActionResult> {
  await requireRole("ADMIN");
  const id = String(form.get("id"));
  const u = readUser(form);
  const err = validate(u, false);
  if (err) return { ok: false, pesan: err };
  await prisma.user.update({
    where: { id },
    data: { nama: u.nama, role: u.role, kelas: u.kelas, ...(u.password ? { passwordHash: await hashPassword(u.password) } : {}) },
  });
  if (u.password) await prisma.session.deleteMany({ where: { userId: id } });
  revalidatePath("/admin/pengguna");
  return { ok: true, pesan: "Tersimpan" };
}

export async function hapusUser(form: FormData): Promise<void> {
  const me = await requireRole("ADMIN");
  const id = String(form.get("id"));
  if (id === me.id) return;
  const user = await prisma.user.findUnique({ where: { id }, include: { _count: { select: { exams: true, materi: true } } } });
  if (!user || user._count.exams + user._count.materi > 0) return; // guru with exams or materials cannot be deleted (would orphan them)
  await prisma.user.delete({ where: { id } });
  revalidatePath("/admin/pengguna");
}
