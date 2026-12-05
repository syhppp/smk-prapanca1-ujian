import { describe, expect, it } from "vitest";
import { bolehLihat, bolehUbah, jenisBerkas, parseTautan } from "@/lib/materi";

const m = { guruId: "g1", kelas: ["X TKJ 1", "X TKJ 2"] };

describe("akses materi", () => {
  it("siswa hanya melihat materi kelasnya", () => {
    expect(bolehLihat({ id: "s", role: "SISWA", kelas: "X TKJ 1" }, m)).toBe(true);
    expect(bolehLihat({ id: "s", role: "SISWA", kelas: "XI TKJ 1" }, m)).toBe(false);
    expect(bolehLihat({ id: "s", role: "SISWA", kelas: null }, m)).toBe(false);
  });
  it("guru hanya materinya sendiri, admin semua", () => {
    expect(bolehLihat({ id: "g1", role: "GURU", kelas: null }, m)).toBe(true);
    expect(bolehLihat({ id: "g2", role: "GURU", kelas: null }, m)).toBe(false);
    expect(bolehUbah({ id: "g2", role: "GURU", kelas: null }, m)).toBe(false);
    expect(bolehUbah({ id: "a", role: "ADMIN", kelas: null }, m)).toBe(true);
    expect(bolehUbah({ id: "s", role: "SISWA", kelas: "X TKJ 1" }, m)).toBe(false);
  });
});

describe("tautan dan berkas", () => {
  it("hanya menerima tautan http(s)", () => {
    const r = parseTautan("https://youtu.be/abc\n\n  http://drive.google.com/x  \njavascript:alert(1)\nbukan tautan");
    expect(r.ok).toEqual(["https://youtu.be/abc", "http://drive.google.com/x"]);
    expect(r.salah).toEqual(["javascript:alert(1)", "bukan tautan"]);
  });
  it("menolak jenis berkas berbahaya", () => {
    expect(jenisBerkas("Modul 1.PDF")).toBe("application/pdf");
    expect(jenisBerkas("slide.pptx")).toContain("presentation");
    expect(jenisBerkas("gambar.svg")).toBeNull();
    expect(jenisBerkas("halaman.html")).toBeNull();
    expect(jenisBerkas("tanpa-ekstensi")).toBeNull();
  });
});
