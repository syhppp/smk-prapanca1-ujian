"use client";

import { useActionState, useState } from "react";
import Icon from "@/components/Icon";
import { login } from "./actions";

/** The school emblem's pentagon (yellow, five white circles at the corners), drawn large behind the glass card. */
function Pentagon() {
  const pts = "100,24 176.1,79.3 147,168.7 53,168.7 23.9,79.3";
  return (
    <svg className="auth-penta" viewBox="0 0 200 200" aria-hidden="true">
      <polygon points={pts} fill="#f5cf00" stroke="#06152e" strokeWidth="3" strokeLinejoin="round" />
      {pts.split(" ").map((p) => {
        const [cx, cy] = p.split(",");
        return <circle key={p} cx={cx} cy={cy} r="13" fill="#fff" stroke="#06152e" strokeWidth="3" />;
      })}
    </svg>
  );
}

export default function LoginPage() {
  const [error, action, pending] = useActionState(login, null);
  const [show, setShow] = useState(false);
  return (
    <div className="auth">
      <header className="brand auth-brand">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo-img" src="/logo-smk.png" alt="Logo SMK Prapanca 1 Surabaya" width={44} height={44} />
        <span>SMK Prapanca 1 Surabaya<small>Ujian online</small></span>
      </header>

      <main className="auth-body">
        <div className="auth-copy">
          <h1>Ujian tertata.<br />Siswa tetap fokus.</h1>
          <p>STS dan SAS dikerjakan dari HP. Setiap jawaban langsung tersimpan.</p>
        </div>

        <div className="auth-stage">
          <Pentagon />
          <form action={action} className="auth-card">
            <h2>Masuk ke ruang ujian</h2>
            <p className="sub">Pakai username dan password dari sekolah.</p>
            <div className="stack">
              <div><label className="l" htmlFor="username">Username</label><input className="i" id="username" name="username" autoComplete="username" autoCapitalize="none" required /></div>
              <div>
                <label className="l" htmlFor="password">Password</label>
                <div className="pw">
                  <input className="i" id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required />
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Sembunyikan password" : "Tampilkan password"}><Icon name={show ? "eyeoff" : "eye"} /></button>
                </div>
              </div>
              {error && <p className="err" role="alert">{error}</p>}
              <button className="btn block" disabled={pending}>{pending ? "Memeriksa…" : "Masuk"}</button>
            </div>
          </form>
        </div>
      </main>

      <footer className="auth-foot">Lupa password? Minta ke admin sekolah atau wali kelas.</footer>
    </div>
  );
}
