import type { Role } from "@prisma/client";

export type UserRow = { nama: string; username: string; password: string; role: Role; kelas: string | null };

const ROLES: Record<string, Role> = { siswa: "SISWA", guru: "GURU", admin: "ADMIN" };
const COLS = ["nama", "username", "password", "peran", "kelas"] as const;

/** Split one CSV line, honouring double quotes ("" = literal quote). */
function splitLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') (cur += '"'), i++;
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) out.push(cur), (cur = "");
    else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export function parseUserCsv(text: string): { rows: UserRow[]; errors: { baris: number; pesan: string }[] } {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  const rows: UserRow[] = [];
  const errors: { baris: number; pesan: string }[] = [];
  const header = lines[0] ?? "";
  const sep = header.includes(";") ? ";" : ",";
  const names = splitLine(header, sep).map((h) => h.toLowerCase());
  const idx = Object.fromEntries(COLS.map((c) => [c, names.indexOf(c)]));
  const missing = COLS.filter((c) => idx[c] < 0);
  if (missing.length) return { rows, errors: [{ baris: 1, pesan: `Kolom tidak ditemukan: ${missing.join(", ")}` }] };

  const seen = new Set<string>();
  lines.slice(1).forEach((line, i) => {
    const baris = i + 2;
    if (!line.trim()) return;
    const f = splitLine(line, sep);
    const get = (c: (typeof COLS)[number]) => f[idx[c]] ?? "";
    const nama = get("nama");
    const username = get("username").toLowerCase();
    const password = get("password");
    const role = ROLES[get("peran").toLowerCase()];
    const kelas = get("kelas") || null;
    let pesan = "";
    if (!nama || !username || !password) pesan = "nama, username dan password wajib diisi";
    else if (!/^[a-z0-9._-]+$/.test(username)) pesan = `username "${username}" hanya boleh huruf, angka, titik, - dan _`;
    else if (!role) pesan = `peran "${get("peran")}" tidak dikenal (siswa/guru/admin)`;
    else if (role === "SISWA" && !kelas) pesan = "kelas wajib untuk siswa";
    else if (seen.has(username)) pesan = `username "${username}" dobel di file`;
    if (pesan) return void errors.push({ baris, pesan });
    seen.add(username);
    rows.push({ nama, username, password, role, kelas });
  });
  return { rows, errors };
}
