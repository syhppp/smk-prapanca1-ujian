// @vitest-environment happy-dom
import { describe, expect, test, vi } from "vitest";
import { bolehSimpanJawaban, dihitung, isMuatUlang, jenisMengunci, LOCK_SAVE_MS } from "@/lib/attempt";
import { kumpulkan } from "@/lib/kumpulkan";
import { extractDataImages } from "@/lib/images";
import { blocksFromDocxHtml } from "@/lib/import/blocks";

const T = new Date("2026-11-20T10:00:00Z");
const sec = (s: number) => new Date(T.getTime() + s * 1000);

describe("Critical 1: Selesai never sent while answers are unsent", () => {
  test("does not call selesai when the queue cannot be flushed", async () => {
    const kirim = vi.fn(async () => ({ status: "SELESAI" }));
    const r = await kumpulkan(async () => false, kirim, { tries: 3, delayMs: 0 });
    expect(r).toBe("tertunda");
    expect(kirim).not.toHaveBeenCalled();
  });
  test("sends selesai once the queue is flushed", async () => {
    const kirim = vi.fn(async () => ({ status: "SELESAI" }));
    let n = 0;
    expect(await kumpulkan(async () => ++n >= 2, kirim, { tries: 3, delayMs: 0 })).toBe("SELESAI");
    expect(kirim).toHaveBeenCalledOnce();
  });
});

describe("Important 2: lock enforced on the server", () => {
  const a = { status: "BERJALAN" as const, batasWaktu: sec(3600) };
  test("locked attempt accepts saves only shortly after the lock", () => {
    expect(bolehSimpanJawaban({ ...a, terkunci: true }, sec(20), T)).toBe(true);
    expect(bolehSimpanJawaban({ ...a, terkunci: true }, sec(LOCK_SAVE_MS / 1000 + 5), T)).toBe(false);
    expect(bolehSimpanJawaban({ ...a, terkunci: false }, sec(600))).toBe(true);
  });
});

describe("Important 1: images stored apart from question html", () => {
  test("data: images are replaced by /api/gambar urls", () => {
    let i = 0;
    const r = extractDataImages('<p>a<img src="data:image/jpeg;base64,QUJD"></p><img src="data:image/png;base64,REVG">', () => `g${++i}`);
    expect(r.html).toBe('<p>a<img src="/api/gambar/g1"></p><img src="/api/gambar/g2">');
    expect(r.images).toEqual([
      { id: "g1", mime: "image/jpeg", base64: "QUJD" },
      { id: "g2", mime: "image/png", base64: "REVG" },
    ]);
  });
});

describe("Minor fixes", () => {
  test("retry of the first state load within 15 s is not a reload", () => {
    expect(isMuatUlang({ mulai: T, lastSeen: T }, sec(3))).toBe(false);
    expect(isMuatUlang({ mulai: T, lastSeen: sec(2) }, sec(10))).toBe(false);
    expect(isMuatUlang({ mulai: T, lastSeen: sec(2) }, sec(40))).toBe(true);
    expect(isMuatUlang({ mulai: T, lastSeen: sec(300) }, sec(310))).toBe(true);
  });
  test("wrong password is logged but does not count toward N", () => {
    expect(jenisMengunci("password_salah")).toBe(false);
  });
  test("events while already locked do not count again", () => {
    expect(dihitung("tab_tersembunyi", false)).toBe(true);
    expect(dihitung("tab_tersembunyi", true)).toBe(false);
    expect(dihitung("blur", false)).toBe(false);
  });
  test("docx formats are ignored when their count does not match the list items", () => {
    const b = blocksFromDocxHtml("<ol><li>a</li><li>b</li></ol>", [{ marker: "letter", key: "1:0" }]);
    expect(b.every((x) => x.list?.marker === "unknown")).toBe(true);
  });
});
