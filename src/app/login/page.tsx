"use client";

import { useActionState, useState } from "react";
import Icon from "@/components/Icon";
import { login } from "./actions";

export default function LoginPage() {
  const [error, action, pending] = useActionState(login, null);
  const [show, setShow] = useState(false);
  return (
    <div className="auth">
      <section className="auth-hero">
        <div className="brand" style={{ position: "relative", zIndex: 1 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-img" src="/logo-smk.jpg" alt="Logo SMK Prapanca 1 Surabaya" width={56} height={56} style={{ background: "#fff", padding: 4 }} />
          <span>SMK Prapanca 1 Surabaya<small style={{ color: "#fde68a" }}>Platform ujian online</small></span>
        </div>
        <div style={{ position: "relative", zIndex: 1, marginTop: 40 }}>
          <h2>Ujian tertata. Siswa tetap fokus.</h2>
          <p>PTS dan PAS di HP siswa — jawaban tersimpan otomatis, layar terkunci saat siswa meninggalkan ujian, dan nilai siap di Excel.</p>
          <ul className="feat">
            <li><span className="tile"><Icon name="lock" /></span><div><b>Mode terkunci</b><span>Pindah aplikasi atau tab langsung mengunci layar dan tercatat.</span></div></li>
            <li><span className="tile"><Icon name="radio" /></span><div><b>Pantau langsung</b><span>Lihat siapa yang mengerjakan, selesai, atau melanggar — detik itu juga.</span></div></li>
            <li><span className="tile"><Icon name="file" /></span><div><b>Impor dari Word</b><span>Soal, gambar, dan tabel terbawa otomatis.</span></div></li>
          </ul>
        </div>
        <p style={{ position: "relative", zIndex: 1, fontSize: 13, marginTop: 24, color: "#fde68a" }}>PTS &amp; PAS online</p>
      </section>
      <section className="auth-form">
        <div className="box">
          <p className="eyebrow">Selamat datang</p>
          <h1>Masuk ke ruang ujian</h1>
          <p className="sub">Gunakan username dan password dari sekolah.</p>
          <form action={action} className="card" style={{ marginTop: 20 }}>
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
              <button className="btn block" disabled={pending}>{pending ? "Memeriksa…" : <>Masuk <Icon name="arrow" size="sm" /></>}</button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
