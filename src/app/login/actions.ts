"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import prisma from "@/lib/db";
import { createSession, homeFor, verifyPassword } from "@/lib/auth";
import { checkRateLimit } from "@/lib/ratelimit";

export async function login(_prev: string | null, form: FormData): Promise<string | null> {
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!username || !password) return "Isi username dan password";
  // per username + IP, so a classmate on another phone cannot lock someone out of the exam
  const ip = ((await headers()).get("x-forwarded-for") ?? "").split(",")[0].trim();
  if (!(await checkRateLimit(`login:${username}:${ip}`, 10, 5 * 60_000)))
    return "Terlalu banyak percobaan. Coba lagi 5 menit lagi.";
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) return "Username atau password salah";
  await createSession(user.id);
  redirect(homeFor(user.role));
}
