// @vitest-environment happy-dom
// Letakkan di tests/ lalu jalankan npm test -- ujian-review.test.ts.
// Ekspektasi di bawah menggambarkan perilaku yang diinginkan.
import { afterEach, expect, test, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { useAutosave } from "@/app/siswa/ujian/[id]/useAutosave";
import { kumpulkan } from "@/lib/kumpulkan";
import { hitungNilai } from "@/lib/score";
import { setKoreksi } from "@/app/guru/ujian/[id]/koreksi/actions";
import { POST as jawab } from "@/app/api/ujian/[examId]/jawab/route";

const db = vi.hoisted(() => {
  const attempt = { id: "a", examId: "e", status: "BERJALAN", terkunci: false, batasWaktu: new Date(Date.now() + 3600000) };
  const answer = { id: "j", attempt, questionId: "q", teks: "Draf", pilihan: null, koreksi: null as boolean | null };
  const question = { id: "q", jenis: "ESAI" as const, kunci: null };
  return { attempt, answer, question };
});
vi.mock("@/lib/db", () => ({
  default: {
    question: { findMany: async () => [db.question] },
    answer: {
      findUnique: async () => db.answer,
      update: async ({ data }: { data: object }) => Object.assign(db.answer, data),
      upsert: async ({ update }: { update: object }) => Object.assign(db.answer, update),
    },
    $transaction: (ops: Promise<unknown>[]) => Promise.all(ops),
  }
}));
vi.mock("@/lib/guru", () => ({ requireExamOwner: async () => ({}) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/violations", () => ({ terkunciSejak: vi.fn() }));
vi.mock("@/lib/exam-access", () => ({
  siswaApi: async () => ({ attempt: db.attempt }),
  readJson: (req: Request) => req.json(),
  json: (data: unknown, status = 200) => Response.json(data, { status }),
}));

let cleanup = () => {};
afterEach(() => {
  cleanup();
  cleanup = () => {};
  vi.unstubAllGlobals();
  localStorage.clear();
  vi.useRealTimers();
  Object.assign(db.answer, { teks: "Draf", koreksi: null });
});

async function mount() {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  let hook!: ReturnType<typeof useAutosave>;
  const root = createRoot(document.createElement("div"));
  const rejected = vi.fn();
  function Harness() {
    hook = useAutosave("e", "a", rejected);
    return null;
  }
  await act(async () => { root.render(createElement(Harness)); });
  cleanup = () => { act(() => root.unmount()); };
  return () => hook;
}

test("Esai pertama keluar dari antrean setelah server mengonfirmasi", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: true })));
  const hook = await mount();
  act(() => hook().ubah("q", { teks: "Jawaban", ragu: false }));
  await act(async () => { await hook().flush(); });
  expect(hook().pending).toBe(0);
});

test("Pengumpulan menunggu perubahan terakhir selama pengiriman berlangsung", async () => {
  const sent: string[] = [];
  let release!: () => void;
  const slow = new Promise<void>(resolve => { release = resolve; });
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
    const value = JSON.parse(String(init.body)).items[0].pilihan;
    if (value === "A") await slow;
    sent.push(value);
    return Response.json({ ok: true });
  }));
  const hook = await mount();
  act(() => hook().ubah("q", { pilihan: "A" }));
  await act(async () => {
    const result = kumpulkan(hook().flush, async () => {
      sent.push("selesai");
      return { status: "SELESAI" };
    }, { tries: 1 });
    hook().ubah("q", { pilihan: "B" });
    release();
    await result;
  });
  expect(sent.includes("selesai") && sent.indexOf("B") < 0).toBe(false);
});

async function kirimEsai(teks: string) {
  const req = new Request("https://ujian.invalid/jawab", {
    method: "POST", body: JSON.stringify({ items: [{ questionId: "q", teks }] }),
  });
  const res = await jawab(req, { params: Promise.resolve({ examId: "e" }) });
  return res.json();
}

test("Koreksi draf tidak boleh otomatis memberi nilai penuh pada esai yang berbeda", async () => {
  await setKoreksi("j", true);
  expect((await kirimEsai("Teks baru")).ok).toBe(true);
  expect(db.answer.teks).toBe("Teks baru");
  const nilai = hitungNilai({ bobotPG: 0, bobotEsai: 100, diputus: false, questions: [db.question], answers: [db.answer] });
  expect(nilai.nilaiAkhir).toBe(0);
});

test("Server hanya mengonfirmasi esai yang tersimpan utuh", async () => {
  const teks = "x".repeat(10001);
  const hasil = await kirimEsai(teks);
  if (hasil.ok) expect(db.answer.teks.length).toBe(teks.length);
  else expect(db.answer.teks).toBe("Draf");
});
