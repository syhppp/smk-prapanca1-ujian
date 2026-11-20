"use client";

import { useActionState } from "react";
import { login } from "./actions";

export default function LoginPage() {
  const [error, action, pending] = useActionState(login, null);
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center p-4">
      <h1 className="mb-1 text-center text-2xl font-bold">Ujian Sekolah</h1>
      <p className="mb-6 text-center text-slate-600">PTS &amp; PAS Online</p>
      <form action={action} className="card space-y-4">
        <div>
          <label className="label" htmlFor="username">Username</label>
          <input className="input" id="username" name="username" autoComplete="username" autoCapitalize="none" required />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        <button className="btn w-full" disabled={pending}>{pending ? "Memeriksa…" : "Masuk"}</button>
      </form>
    </main>
  );
}
