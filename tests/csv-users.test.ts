import { describe, expect, test } from "vitest";
import { parseUserCsv } from "@/lib/csv-users";

const H = "nama,username,password,peran,kelas";

describe("parseUserCsv", () => {
  test("basic siswa row", () => {
    const r = parseUserCsv(`${H}\nAchmad Rifai Ma'arif,achmad,ggsg3995,siswa,XI ULP`);
    expect(r.errors).toEqual([]);
    expect(r.rows).toEqual([
      { nama: "Achmad Rifai Ma'arif", username: "achmad", password: "ggsg3995", role: "SISWA", kelas: "XI ULP" },
    ]);
  });

  test("BOM, semicolon separator and CRLF give the same result", () => {
    const a = parseUserCsv(`${H}\nAchmad Rifai Ma'arif,achmad,ggsg3995,siswa,XI ULP`);
    const b = parseUserCsv(`﻿nama;username;password;peran;kelas\r\nAchmad Rifai Ma'arif;achmad;ggsg3995;siswa;XI ULP\r\n`);
    expect(b).toEqual(a);
  });

  test("unknown peran is an error on baris 2", () => {
    const r = parseUserCsv(`${H}\nBudi,budi,x,kepala,X`);
    expect(r.errors[0].baris).toBe(2);
    expect(r.rows).toEqual([]);
  });

  test("siswa without kelas is an error", () => {
    expect(parseUserCsv(`${H}\nBudi,budi,x,siswa,`).errors).toHaveLength(1);
  });

  test("duplicate username in file: second is an error", () => {
    const r = parseUserCsv(`${H}\nA,budi,x,siswa,X\nB,Budi,y,siswa,X`);
    expect(r.rows).toHaveLength(1);
    expect(r.errors).toEqual([{ baris: 3, pesan: expect.stringContaining("budi") }]);
  });

  test("guru with empty kelas is fine", () => {
    const r = parseUserCsv(`${H}\nBu Sari,sari,x,guru,`);
    expect(r.rows[0]).toMatchObject({ role: "GURU", kelas: null });
  });

  test("quoted field keeps its comma", () => {
    expect(parseUserCsv(`${H}\n"Putra, Budi",budi,x,siswa,X`).rows[0].nama).toBe("Putra, Budi");
  });

  test("real file shape: 51 rows import cleanly", () => {
    const lines = Array.from({ length: 51 }, (_, i) => `Siswa ${i},s${i},pw${i},siswa,X ULP-PHT`);
    expect(parseUserCsv([H, ...lines].join("\n")).rows).toHaveLength(51);
  });
});
