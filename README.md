# Ujian Sekolah — STS & SAS Online

Aplikasi web untuk ujian STS dan SAS di HP siswa. Ada tiga peran:

- **Siswa** — masuk ujian dengan Password Masuk, mengerjakan soal PG dan esai, lalu mengumpulkan. Jawaban tersimpan otomatis dan tetap aman walaupun sinyal putus.
- **Guru** — membuat ujian, mengimpor soal dari Word (.docx) atau .txt, membetulkan kunci jawaban, mengoreksi esai (Benar/Salah), dan mengunduh nilai ke Excel.
- **Admin** — menambah akun (unggah CSV), mengatur Password Masuk/Keluar dan ambang pelanggaran, memantau ujian langsung, serta memutus atau membuka kembali akses siswa.

## Batasan Mode Terkunci (penting, mohon dibaca)

Browser di HP maupun laptop **tidak bisa benar-benar mencegah** siswa menekan tombol Home, membuka tab baru, atau berpindah ke aplikasi lain. Strategi aplikasi ini adalah **DETEKSI + KUNCI LAYAR + CATAT**:

1. **Deteksi.** Begitu siswa meninggalkan halaman ujian, aplikasi langsung mengetahuinya. Yang terdeteksi: pindah aplikasi/tab, tombol Home, tombol Kembali, menutup atau memuat ulang tab, dan membuka ujian di HP/tab lain.
2. **Kunci layar.** Soal langsung disembunyikan dan layar meminta **Password Keluar**. Status terkunci disimpan di server, jadi memuat ulang halaman tidak bisa melewatinya.
3. **Catat.** Setiap kejadian tercatat lengkap dengan jenis dan jamnya, termasuk setiap Password Keluar yang salah. Admin langsung melihatnya di layar pantau.

Ada juga kejadian yang **hanya dicatat** tanpa mengunci layar: menarik panel notifikasi ("Membuka panel notifikasi", dikenali dari usapan di tepi atas layar yang diambil alih sistem), pop-up sistem atau fokus hilang, dan keluar dari layar penuh. Tarik-untuk-muat-ulang dimatikan selama ujian.

Setelah mencapai ambang pelanggaran (bawaan 3), siswa ditandai merah sebagai "terindikasi melanggar". Siswa **tidak** diputus otomatis; keputusan memutus tetap di tangan admin.

Klik kanan, copy/paste, dan pintasan keyboard (F12, Ctrl+T/W/N/C/V) diblokir sebisanya di browser. Tetap saja, siswa yang paham teknis bisa mengakalinya, jadi **pengawasan di kelas tetap diperlukan**.

Di iPhone (Safari) mode layar penuh tidak tersedia, tetapi deteksi dan penguncian tetap berjalan.

## Tidak didukung

- Rumus yang dibuat dengan fitur **Insert → Equation** di Word akan hilang saat impor. Tulis rumus sebagai teks biasa (mis. x² + 3x) atau sebagai gambar.
- File Word lama `.doc`. Simpan dulu sebagai `.docx`.

## Format file

### CSV akun (Admin → Pengguna → Unggah CSV)

```
nama,username,password,peran,kelas
Aminah Hariyanti,aminah,rahasia1,siswa,X ULP-PHT
Bu Sari,sari,rahasia2,guru,
```

- `peran`: `siswa`, `guru`, atau `admin`. Kolom `kelas` wajib diisi untuk siswa.
- Pemisah boleh koma atau titik koma (CSV dari Excel versi Indonesia memakai titik koma).
- Username yang sudah ada akan dilewati. Password disimpan dalam bentuk teracak (hash), dan file CSV-nya tidak disimpan di server.
- File ini berisi password asli, jadi jangan disebar.

### Soal (Guru → Soal → Import)

```
1. Ibu kota Indonesia adalah ...
A. Bandung
B. Jakarta
C. Surabaya
D. Medan
E. Makassar
Jawaban : B

2. Jelaskan proses fotosintesis!
```

- Pilihan boleh 2 sampai 5 (A–E).
- Soal yang tidak punya pilihan dan tidak punya baris `Jawaban` dianggap **esai**.
- Gambar dan tabel di Word ikut terbawa. Gambar otomatis dikecilkan supaya ringan di data seluler.
- Penomoran otomatis Word juga terbaca. Kalau pratinjau terlihat salah, ketik nomor dan huruf secara manual.
- Template bisa diunduh di halaman import.

### Nilai

- `Nilai PG = bobot PG × benar ÷ jumlah soal PG`
- `Nilai Esai = bobot esai × benar ÷ jumlah soal esai`
- `Nilai Akhir = Nilai PG + Nilai Esai`

Bobot bawaannya 70/30 dan bisa diubah per ujian. Jika ujian tidak punya soal esai, bobot PG otomatis 100. Siswa yang diputus mendapat nilai 0. Nilai selalu dihitung dari kunci terbaru, jadi membetulkan kunci langsung mengubah nilai.

## Cara deploy gratis (Vercel + Neon)

Yang dibutuhkan: akun GitHub, akun [Neon](https://neon.tech), akun [Vercel](https://vercel.com) (semuanya gratis dan bisa daftar memakai akun Google/GitHub), serta Node.js 20+ di komputer.

1. **Database (Neon).**
   - Buat project baru dan pilih region **Singapore**.
   - Di tombol **Connect**, salin dua *connection string*:
     - **Direct** (tanpa `-pooler`): `postgresql://user:pass@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`. Dipakai sekali dari komputer di langkah 3.
     - **Pooled** (ada `-pooler` di nama host): dipakai di Vercel pada langkah 4. Tambahkan `&pgbouncer=true&connection_limit=5` di akhirnya.
     - Banyak siswa membuka aplikasi bersamaan. Kalau Vercel memakai string Direct, koneksi database bisa habis; string Pooled mencegahnya.
2. **Kode ke GitHub.** Buat repository baru (private), lalu unggah folder `ujian-app` ini ke sana.
3. **Siapkan database dari komputer.** Di folder `ujian-app`:
   - Buat file `.env` berisi:
     ```
     DATABASE_URL="<connection string Direct dari Neon>"
     ADMIN_USERNAME="admin"
     ADMIN_PASSWORD="<password admin yang kuat>"
     ```
   - Jalankan:
     ```
     npm install
     npx prisma db push
     npm run seed
     ```
4. **Vercel.**
   - Pilih *Add New → Project* lalu import repository tadi.
   - Di *Environment Variables*, isi `DATABASE_URL` dengan connection string **Pooled** dari langkah 1.
   - Klik **Deploy**. Alamat aplikasinya nanti seperti `https://nama-project.vercel.app`.
5. **Mulai pakai.**
   - Login sebagai admin dan unggah CSV akun.
   - Guru membuat ujian dan mengimpor soal.
   - Admin mengisi Password Masuk/Keluar di menu **Ujian → Pantau & password**.

Untuk ±75 siswa serentak, paket gratis Vercel dan Neon sudah cukup. Tetap lakukan uji coba dengan beberapa siswa sebelum hari ujian.

## Pengembangan lokal

Butuh Node.js 20+.

```
npm install
cp .env.example .env
```

Database lokal bisa dijalankan dengan salah satu cara berikut:

- **Docker:** `docker compose up -d`, lalu pakai `DATABASE_URL` baris pertama di `.env.example`.
- **Tanpa Docker:** `npm run db:dev` (PGlite, hanya untuk pengembangan), lalu pakai `DATABASE_URL` khusus PGlite di `.env.example`.

Setelah itu:

```
npm run db:push
npm run seed
npm run dev
npm test
```
