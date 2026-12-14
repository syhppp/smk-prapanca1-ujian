import type { AttemptStatus } from "@prisma/client";

/** Answers still reaching the server this long after the deadline are accepted (queued on a weak signal). */
export const GRACE_MS = 120_000;
/** Longest essay answer, in characters (same unit as a textarea's maxLength). */
export const MAKS_ESAI = 10_000;
/** Events of the same class within this window count as one violation (e.g. beforeunload + reload). */
export const DEDUPE_MS = 3_000;

export const JENIS_PELANGGARAN = [
  "tab_tersembunyi",
  "kembali",
  "tutup_atau_reload",
  "muat_ulang",
  "password_salah",
  "blur",
  "keluar_fullscreen",
  "notifikasi",
  "kamera_mati",
] as const;
export type JenisPelanggaran = (typeof JENIS_PELANGGARAN)[number];

export const LABEL_PELANGGARAN: Record<JenisPelanggaran, string> = {
  tab_tersembunyi: "Pindah aplikasi/tab",
  kembali: "Tombol kembali",
  tutup_atau_reload: "Tutup/muat ulang tab",
  muat_ulang: "Halaman dibuka ulang",
  password_salah: "Password keluar salah",
  blur: "Fokus hilang (notifikasi/pop-up)",
  keluar_fullscreen: "Keluar layar penuh",
  notifikasi: "Membuka panel notifikasi",
  kamera_mati: "Kamera tidak menyala",
};

type A = { status: AttemptStatus; batasWaktu: Date };

/** Admin "Buka sekarang": open from now for the exam's duration plus 30 minutes. One rule for the dialog and the server. */
export const tutupSaatDibuka = (nowMs: number, durasiMenit: number) => new Date(nowMs + (durasiMenit + 30) * 60_000);

export function hitungBatasWaktu(mulai: Date, durasiMenit: number, selesaiUjian: Date): Date {
  return new Date(Math.min(mulai.getTime() + durasiMenit * 60_000, selesaiUjian.getTime()));
}

export function statusEfektif(a: A, now: Date): AttemptStatus {
  return a.status === "BERJALAN" && now.getTime() > a.batasWaktu.getTime() + GRACE_MS ? "SELESAI" : a.status;
}

/**
 * statusEfektif as Prisma filters. A student who never comes back after time-up stays BERJALAN in the database
 * until their next request, so every query about "still working" or "finished" must use these, not the raw status.
 */
export const whereBerjalan = (now: Date) => ({ status: "BERJALAN" as const, batasWaktu: { gte: new Date(now.getTime() - GRACE_MS) } });
export const whereSelesai = (now: Date) => ({
  OR: [{ status: "SELESAI" as const }, { status: "BERJALAN" as const, batasWaktu: { lt: new Date(now.getTime() - GRACE_MS) } }],
});

/** A locked attempt accepts saves only this long after the lock: answers queued just before leaving the page. */
export const LOCK_SAVE_MS = 30_000;

export function bolehSimpanJawaban(a: A & { terkunci?: boolean }, now: Date, terkunciSejak?: Date | null): boolean {
  if (a.status !== "BERJALAN" || now.getTime() > a.batasWaktu.getTime() + GRACE_MS) return false;
  return !a.terkunci || (!!terkunciSejak && now.getTime() - terkunciSejak.getTime() <= LOCK_SAVE_MS);
}

/**
 * A state call is a reload/second device unless it is a retry right after the very first load
 * (lost response on a weak signal at exam start). A real reload is still caught by the beforeunload report.
 */
export function isMuatUlang(a: { mulai: Date; lastSeen: Date }, now: Date): boolean {
  const pertama = a.lastSeen.getTime() - a.mulai.getTime() <= 15_000;
  return !(pertama && now.getTime() - a.mulai.getTime() <= 30_000) && a.lastSeen.getTime() !== a.mulai.getTime();
}

/** Counts toward the threshold: locking events while not already locked (screen-off while waiting is not new). */
export function dihitung(j: JenisPelanggaran, sudahTerkunci: boolean): boolean {
  return jenisMengunci(j) && !sudahTerkunci;
}

export function bolehMulai(exam: { mulai: Date; selesai: Date; kelas: string[] }, user: { kelas: string | null }, now: Date): boolean {
  return !!user.kelas && exam.kelas.includes(user.kelas) && now >= exam.mulai && now <= exam.selesai;
}

export function jenisMengunci(j: JenisPelanggaran): boolean {
  return j === "tab_tersembunyi" || j === "kembali" || j === "tutup_atau_reload" || j === "muat_ulang";
}

/** Caller skips this for password_salah: every wrong password is logged (as a note, not counted toward N). */
export function isDuplikat(last: { createdAt: Date; mengunci: boolean } | null, now: Date, mengunci: boolean): boolean {
  return !!last && last.mengunci === mengunci && now.getTime() - last.createdAt.getTime() < DEDUPE_MS;
}

export function terindikasi(jumlahMengunci: number, ambang: number): boolean {
  return ambang > 0 && jumlahMengunci >= ambang;
}
