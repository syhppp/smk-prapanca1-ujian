import { describe, expect, test } from "vitest";
import { bolehMulai, bolehSimpanJawaban, hitungBatasWaktu, isDuplikat, jenisMengunci, statusEfektif, terindikasi } from "@/lib/attempt";

const T = (hhmm: string) => new Date(`2026-11-20T${hhmm}:00Z`);
const sec = (d: Date, s: number) => new Date(d.getTime() + s * 1000);

describe("hitungBatasWaktu", () => {
  test("start + duration when it fits in the schedule", () => {
    expect(hitungBatasWaktu(T("10:00"), 90, T("12:00"))).toEqual(T("11:30"));
  });
  test("capped at the scheduled end", () => {
    expect(hitungBatasWaktu(T("11:50"), 90, T("12:00"))).toEqual(T("12:00"));
  });
});

describe("save and status rules", () => {
  const batas = T("11:30");
  test("saves accepted within 2 minute grace, rejected after", () => {
    expect(bolehSimpanJawaban({ status: "BERJALAN", batasWaktu: batas }, sec(batas, 119))).toBe(true);
    expect(bolehSimpanJawaban({ status: "BERJALAN", batasWaktu: batas }, sec(batas, 121))).toBe(false);
  });
  test("saves rejected when finished or cut", () => {
    expect(bolehSimpanJawaban({ status: "SELESAI", batasWaktu: batas }, T("11:00"))).toBe(false);
    expect(bolehSimpanJawaban({ status: "DIPUTUS", batasWaktu: batas }, T("11:00"))).toBe(false);
  });
  test("status becomes SELESAI only after grace", () => {
    expect(statusEfektif({ status: "BERJALAN", batasWaktu: batas }, sec(batas, 60))).toBe("BERJALAN");
    expect(statusEfektif({ status: "BERJALAN", batasWaktu: batas }, sec(batas, 180))).toBe("SELESAI");
    expect(statusEfektif({ status: "DIPUTUS", batasWaktu: batas }, sec(batas, 180))).toBe("DIPUTUS");
  });
});

describe("bolehMulai", () => {
  const exam = { mulai: T("08:00"), selesai: T("12:00"), kelas: ["XI ULP"] };
  test("checks kelas and schedule", () => {
    expect(bolehMulai(exam, { kelas: "XI PHT" }, T("09:00"))).toBe(false);
    expect(bolehMulai(exam, { kelas: "XI ULP" }, T("07:59"))).toBe(false);
    expect(bolehMulai(exam, { kelas: "XI ULP" }, T("12:01"))).toBe(false);
    expect(bolehMulai(exam, { kelas: "XI ULP" }, T("09:00"))).toBe(true);
    expect(bolehMulai(exam, { kelas: null }, T("09:00"))).toBe(false);
  });
});

describe("violations", () => {
  test("which kinds lock", () => {
    expect(jenisMengunci("blur")).toBe(false);
    expect(jenisMengunci("notifikasi")).toBe(false); // logged as a note: calls and system pop-ups look the same
    expect(jenisMengunci("keluar_fullscreen")).toBe(false);
    expect(jenisMengunci("muat_ulang")).toBe(true);
    expect(jenisMengunci("tab_tersembunyi")).toBe(true);
    expect(jenisMengunci("kembali")).toBe(true);
    expect(jenisMengunci("tutup_atau_reload")).toBe(true);
  });
  test("events within 3 s of the same class are one violation", () => {
    const last = { createdAt: T("10:00"), mengunci: true };
    expect(isDuplikat(last, sec(T("10:00"), 2), true)).toBe(true);
    expect(isDuplikat(last, sec(T("10:00"), 4), true)).toBe(false);
    expect(isDuplikat(last, sec(T("10:00"), 2), false)).toBe(false);
    expect(isDuplikat(null, T("10:00"), true)).toBe(false);
  });
  test("terindikasi threshold", () => {
    expect(terindikasi(3, 3)).toBe(true);
    expect(terindikasi(2, 3)).toBe(false);
    expect(terindikasi(10, 0)).toBe(false);
  });
});
