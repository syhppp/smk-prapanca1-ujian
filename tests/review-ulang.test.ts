// @vitest-environment happy-dom
// Dari review-ulang.md (Codex), disesuaikan: impor kini dua langkah (unggahGambarImpor lalu terbitkanSoal),
// jadi tes pertama memeriksa mode pada pemanggilan terbitkanSoal.
import React, { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ExamClient from "@/app/siswa/ujian/[id]/ExamClient";
import ImportClient from "@/app/guru/ujian/[id]/soal/ImportClient";
import { useKamera } from "@/app/siswa/ujian/[id]/useKamera";

const save = vi.hoisted(() => vi.fn());
vi.mock("@/app/guru/ujian/[id]/soal/actions", () => ({ terbitkanSoal: save, unggahGambarImpor: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next/link", () => ({ default: "a" }));
vi.mock("@/components/Icon", () => ({ default: () => null }));
vi.mock("@/app/siswa/ujian/[id]/useLockMode", () => ({
  useLockMode: () => ({ fullscreen: true, masukFullscreen: vi.fn() }),
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const nav = Object.create(navigator);
  Object.defineProperty(nav, "mediaDevices", { value: undefined });
  vi.stubGlobal("navigator", nav);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  save.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("Lanjutkan mempertahankan mode Tambahkan walau opsi disentuh saat pengiriman", async () => {
  let fail!: () => void;
  save.mockImplementationOnce(() => new Promise(resolve => {
    fail = () => resolve(Promise.reject(new TypeError("Terputus")));
  })).mockResolvedValue({ ok: true });
  await act(async () => root.render(createElement(ImportClient, { examId: "e", locked: false })));
  const file = host.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(file, "files", { value: [{ name: "uji.txt", text: async () => "1. Jelaskan proses fotosintesis!" }] });
  await act(async () => { file.dispatchEvent(new Event("change", { bubbles: true })); });
  const radio = host.querySelectorAll<HTMLInputElement>('input[type="radio"]');
  const klik = (label: string) => Array.from(host.querySelectorAll("button")).find(b => b.textContent?.includes(label))!.click();
  act(() => radio[1].click());
  act(() => klik("Simpan soal"));
  expect(save.mock.calls[0][1]).toBe("tambah");
  act(() => radio[0].click());
  await act(async () => { fail(); });
  await act(async () => { klik("Lanjutkan"); });
  expect(save.mock.calls[1][1]).toBe("tambah");
});

test("Jawaban yang ditolak setelah masa tenggang tidak ditampilkan sebagai tersimpan", async () => {
  vi.useFakeTimers();
  localStorage.setItem("ujian:e:a", JSON.stringify({ q: { pilihan: "B", ragu: false, dirty: true } }));
  const fetchMock = vi.fn(async (url: string) => {
    if (url.endsWith("/state")) return Response.json({
      status: "BERJALAN", sisaMs: 60000, attemptKey: "a", answers: [],
      questions: [{ id: "q", jenis: "PG", html: "Soal", options: [{ huruf: "B", html: "Pilihan B" }] }],
    });
    if (url.endsWith("/jawab")) return Response.json({ ok: false, alasan: "selesai" });
    return Response.json({});
  });
  vi.stubGlobal("fetch", fetchMock);
  await act(async () => root.render(createElement(ExamClient, {
    examId: "e", judul: "Uji", nama: "Siswa", durasiMenit: 10, sudahMulai: true,
  })));
  expect(host.textContent).toContain("Menunggu sinyal");
  // Waktu berlalu selama aplikasi ditangguhkan, lalu koneksi pulih.
  vi.setSystemTime(Date.now() + 181000);
  await act(async () => { window.dispatchEvent(new Event("online")); });
  expect(fetchMock.mock.calls.some(([url]) => url.endsWith("/jawab"))).toBe(true);
  expect(host.textContent).not.toContain("Jawaban Anda tersimpan");
});

test("Catatan kamera yang gagal dikirim dicoba kembali ketika jaringan pulih", async () => {
  vi.useFakeTimers();
  const kirim = vi.fn().mockRejectedValueOnce(new TypeError("offline")).mockResolvedValue(Response.json({ terkunci: false }));
  vi.stubGlobal("fetch", kirim);
  function Halaman() {
    useKamera("e", true, true);
    return null;
  }
  await act(async () => root.render(createElement(Halaman)));
  expect(kirim).toHaveBeenCalledTimes(1);
  await act(async () => {
    window.dispatchEvent(new Event("online"));
    await vi.advanceTimersByTimeAsync(30000);
  });
  expect(kirim).toHaveBeenCalledTimes(2);
});
