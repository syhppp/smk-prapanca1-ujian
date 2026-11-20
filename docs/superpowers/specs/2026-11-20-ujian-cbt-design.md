# Desain: Aplikasi Ujian PTS/PAS (CBT) Sekolah

Tanggal: 2026-11-20 · Status: menunggu persetujuan

## 1. Maksud dan alasan

Seorang guru ingin sekolahnya bisa menyelenggarakan ujian PTS dan PAS secara online. Siswa mengerjakan di **HP masing-masing, di dalam kelas, memakai data seluler sendiri**. Sekitar **75 siswa ujian bersamaan**. Masalah utama yang ingin diatasi adalah siswa membuka aplikasi/tab lain saat ujian, jadi inti aplikasi ini adalah **mode terkunci**: begitu siswa meninggalkan halaman ujian, layar terkunci dan hanya bisa dibuka dengan Password Keluar. Password itu dipegang pengawas, bukan siswa.

Ada tiga peran: Siswa, Guru, Admin. Bahasa antarmuka: Bahasa Indonesia.

**Sukses berarti:**
- Ujian berjalan lancar di HP dengan sinyal yang putus-sambung.
- Jawaban tidak pernah hilang.
- Admin langsung melihat siapa yang melanggar.
- Guru bisa mengimpor soal dari Word yang biasa ia tulis, lalu mengunduh nilai ke Excel.

## 2. Tujuan, non-tujuan, anti-tujuan

**Tujuan:** semua fitur di bagian 4.

**Non-tujuan (sengaja tidak dibuat sekarang; pemilik akan menyampaikan kalau ada tambahan):**
- Acak urutan soal atau pilihan.
- Bank soal bersama antar guru.
- Rumus Equation Word (OMML).
- Siswa melihat nilainya sendiri.
- Domain sendiri.
- Nilai sebagian untuk esai.
- Fitur lain di luar daftar ini, termasuk abstraksi dan refactor yang tidak diperlukan.

**Anti-tujuan (gagal walaupun "jalan"):**
- Jawaban siswa hilang karena sinyal putus atau halaman dimuat ulang.
- Siswa bisa menutup layar kunci tanpa password, misalnya dengan reload, kembali, atau mengubah sesuatu di klien.
- Kunci jawaban PG atau password terkirim ke HP siswa.
- Aplikasi mengklaim bisa *memblokir* tombol Home atau tab baru. Itu tidak mungkin di browser (lihat 4.1).
- Halaman ujian berat dan lambat di HP murah dengan data seluler.

## 3. Batasan

- **Stack (wajib):**
  - Next.js (App Router) + TypeScript
  - PostgreSQL + Prisma
  - Tailwind CSS
  - Sesi berbasis cookie httpOnly yang disimpan di tabel sesi
  - Password di-hash dengan bcrypt (`bcryptjs`, agar tidak perlu kompilasi native di Vercel)
  - `mammoth` untuk .docx; parser sendiri untuk .txt
  - `docker-compose.yml` untuk DB lokal tetap disediakan.
- **Hosting gratis:** Vercel (Hobby) dengan alamat `….vercel.app`, dan Neon (free) untuk Postgres.
  - Batas body request di fungsi Vercel ±4,5 MB, jadi import soal bergambar tidak boleh dikirim dalam satu request besar (lihat 4.2).
  - Penyimpanan Neon gratis ±0,5 GB, jadi gambar perlu dikecilkan.
- **Mesin pemilik:** Node 24 sudah ada; Docker dan psql belum ada. Development lokal bisa langsung memakai database Neon (branch dev), sedangkan docker-compose tetap disediakan untuk yang punya Docker.
- **Perangkat siswa:** HP Android (Chrome) dan mungkin iPhone (Safari).
  - Fullscreen API tidak tersedia di iPhone Safari. Deteksi dan penguncian tetap berjalan di sana.
  - Halaman ujian harus ringan dan nyaman dipakai dengan satu tangan.
- **Skala:** satu sekolah, ±75 siswa serentak, beberapa ratus akun. Polling setiap beberapa detik masih wajar; tidak perlu websocket.
- Siapa pun yang tahu alamatnya bisa membuka situs, jadi semua aturan akses harus dicek di server.

## 4. Fitur

### 4.1 Siswa

1. **Login** dengan username dan password akun.
2. **Daftar ujian** untuk kelasnya yang jadwalnya sedang berjalan. Ujian yang sudah selesai ia kerjakan diberi tanda "Selesai".
3. **Masuk ujian** dengan mengisi **Password Masuk** milik ujian tersebut. Verifikasinya di server.
4. **Halaman ujian:**
   - Soal PG dan esai, termasuk gambar dan tabel.
   - Grid nomor soal yang menandai mana yang sudah dijawab dan mana yang ragu-ragu.
   - Tombol ragu-ragu dan tombol sebelumnya/berikutnya.
   - **Timer** hitung mundur.
5. **Timer dihitung di server.**
   - Batas waktu = min(waktu mulai + durasi, jadwal selesai ujian). *Keputusan saya.*
   - Klien hanya menampilkan sisa waktu dari server.
   - Saat waktu habis, klien mengirim otomatis.
   - Server tetap menolak simpanan setelah batas waktu, dan menganggap attempt selesai walaupun klien tidak mengirim.
6. **Autosave.**
   - Setiap perubahan jawaban (dan tanda ragu-ragu) disimpan dulu di `localStorage`, lalu dikirim ke server.
   - Kalau gagal, perubahan masuk antrean dan dikirim ulang otomatis saat online kembali dan secara berkala.
   - Indikator kecil menunjukkan status: "Tersimpan" atau "Menunggu sinyal…".
   - Saat halaman dibuka lagi, jawaban diambil dari server dan digabung dengan antrean lokal yang belum terkirim.
   - **Jawaban yang datang terlambat** (*keputusan saya*):
     - Saat attempt terkunci, simpanan **tetap diterima**. Soal tertutup overlay, jadi jawaban yang datang pasti dibuat sebelum kunci.
     - Setelah batas waktu, simpanan masih diterima selama **masa tenggang 2 menit** (waktu server), untuk antrean yang tertunda sinyal.
     - Simpanan ditolak setelah siswa menekan Selesai, setelah diputus, atau lewat masa tenggang.
     - Jam HP tidak dipercaya.
7. **Tombol Selesai.**
   - Dialog konfirmasi menampilkan jumlah soal yang belum dijawab dan yang masih ragu-ragu.
   - Sebelum selesai, semua jawaban di antrean dikirim dulu.
   - Setelah selesai, jawaban terkunci dan siswa tidak bisa masuk ujian itu lagi.
   - Siswa **tidak** melihat nilainya.
8. **Mode Terkunci (anti-keluar).** Strateginya **DETEKSI + KUNCI LAYAR + CATAT**, tidak memblokir total.
   - **Yang dideteksi:**
     - `visibilitychange` (pindah tab/aplikasi, tombol Home, layar dimatikan)
     - `window blur`
     - keluar fullscreen
     - tombol Kembali (`popstate`; riwayat ditahan dengan `history.pushState`)
     - `beforeunload` (tutup tab atau reload); dikirim dengan `navigator.sendBeacon`
     - halaman ujian dimuat ulang saat attempt sedang berjalan
   - **Kejadian yang MENGUNCI layar** (keputusan pemilik, pilihan b): kejadian yang benar-benar meninggalkan halaman.
     - `visibilitychange` ke hidden (pindah aplikasi/tab, tombol Home)
     - tombol Kembali
     - tutup tab atau reload
     - halaman ujian dimuat ulang saat attempt sedang berjalan
   - **Kejadian yang HANYA DICATAT** (tanpa mengunci dan tanpa menambah hitungan ambang N):
     - `window blur` tanpa halaman tersembunyi (panel notifikasi, pop-up sistem)
     - keluar fullscreen
     - Kejadian ini tetap terlihat di detail pelanggaran pada layar pantau admin.
   - **Saat kejadian pengunci terdeteksi:**
     - Overlay penuh langsung menutupi dan menyembunyikan soal.
     - Server mencatat pelanggaran (jenis dan waktu) dan menandai attempt **terkunci**.
     - Jika halaman masih tampil dalam mode non-fullscreen, tampilkan tombol kecil "Kembali ke layar penuh".
   - Beberapa kejadian yang muncul berdekatan (dalam ±3 detik), misalnya reload yang memicu `beforeunload` sekaligus "dimuat ulang", dihitung **satu** pelanggaran. *Keputusan saya.*
   - **Status kunci disimpan di server.** Reload atau membuka ulang halaman tetap menampilkan overlay, jadi kunci tidak bisa dilewati dari klien. Reload sendiri juga dihitung sebagai pelanggaran. *Keputusan saya: kunci yang ketat lebih aman. Akibatnya, kalau browser Android menutup tab di latar belakang, siswa juga terkunci, dan itu memang diinginkan.*
   - **Membuka kunci:**
     - Overlay hanya terbuka dengan **Password Keluar** yang benar, dan verifikasinya di server.
     - Yang mengetik password adalah guru pengawas.
     - Setiap password salah dicatat sebagai pelanggaran jenis `password_salah`.
     - Setelah terbuka, siswa melanjutkan ujiannya.
     - Timer tetap berjalan selama terkunci.
   - **Proteksi tambahan di klien, sebisanya:**
     - Meminta fullscreen saat mulai (kalau didukung).
     - Memblokir klik kanan, copy/cut/paste, seleksi teks pada soal, dan pintasan F12, Ctrl+T/W/N/C/V/U/P.
   - **Penanda pelanggar:** setelah **N pelanggaran** (diatur admin per ujian, bawaan 3), siswa otomatis ditandai **"terindikasi melanggar"**. Tidak ada pemutusan otomatis.
   - **Diputus admin:** HP siswa mengecek status ke server berkala, sekaligus sebagai *heartbeat* setiap ±10 detik. Kalau diputus, halaman langsung keluar ke pesan "Akses Anda diputus".
   - **README** wajib menulis batasan ini dengan jujur. Browser tidak bisa mencegah tombol Home, tab baru, atau aplikasi lain; yang dilakukan aplikasi ini hanyalah mendeteksi, mengunci, dan mencatat.

### 4.2 Guru

1. **Login.** Guru hanya melihat dan mengelola ujian miliknya sendiri.
2. **Membuat/mengubah ujian:**
   - Judul, mapel, jenis (PTS/PAS), kelas tujuan (bisa lebih dari satu, dipilih dari kelas yang ada di data siswa).
   - Durasi (menit) dan jadwal mulai–selesai.
   - Bobot PG/esai: bawaan 70/30 dan bisa diubah, dengan syarat totalnya 100. Kalau ujian tidak punya esai, PG otomatis bernilai 100, dan sebaliknya.
   - Setelah ada siswa yang mulai mengerjakan:
     - teks soal dan pilihan tidak bisa diubah, dan soal tidak bisa ditambah atau dihapus (*keputusan saya*);
     - **kunci jawaban PG tetap bisa dibetulkan guru** (keputusan pemilik).
     - Karena itu nilai PG **tidak disimpan saat siswa selesai**, melainkan dihitung dari jawaban dan kunci terkini setiap kali nilai ditampilkan atau diunduh.
3. **Import soal** dari `.docx` atau `.txt`. Halaman import menampilkan format di bawah ini dan tombol **"Unduh template"** (versi .docx dan .txt).

   **Format baku**, yang sama dengan cara guru biasa menulis soal:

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

   Aturan parsing:
   - Soal baru dimulai oleh baris yang diawali nomor diikuti titik atau kurung, misalnya `1.` atau `1)`. Teks soal boleh beberapa baris atau paragraf.
   - Penomoran **otomatis Word** (daftar bernomor A., B., 1., 2.) juga harus terbaca, sama seperti nomor yang diketik manual. *Keputusan saya:* daftar `<ol><li>` dari mammoth diubah dulu menjadi baris bernomor.
   - Baris bernomor **di dalam soal** (misalnya "Perhatikan pernyataan berikut: 1) … 2) …") tidak boleh memecah soal. *Keputusan saya:* baris dihitung sebagai soal baru hanya jika nomornya adalah nomor soal berikutnya yang diharapkan (n+1) **dan** soal sebelumnya sudah lengkap, yaitu PG sudah punya baris Jawaban, atau soal tanpa pilihan yang dianggap esai. Kasus yang masih meleset terlihat di pratinjau.
   - Pilihan adalah baris yang diawali `A.` sampai `E.` (juga `A)`), dengan minimal 2 pilihan.
   - `Jawaban : X` tidak peka huruf besar/kecil dan spasinya bebas. Hurufnya harus salah satu pilihan yang ada.
   - Soal yang **tidak punya pilihan dan tidak punya baris Jawaban** dianggap **esai**.
   - Soal yang punya pilihan tapi tidak punya Jawaban (atau sebaliknya) ditandai **error**.
   - **Gambar dan tabel** dari .docx ikut tersimpan pada soal atau pilihan tempat gambar/tabel itu berada. Rumus Equation tidak didukung, dan kalau terdeteksi, guru diberi peringatan.

   Alur dan teknis:
   - Parsing dilakukan **di browser** (mammoth bisa berjalan di browser). Guru lalu melihat **pratinjau**: daftar soal, jenisnya, kuncinya, dan error per nomor. Guru memilih **Simpan** (bisa menimpa atau menambah ke soal yang sudah ada) atau **Batal**.
   - HTML hasil mammoth wajib disanitasi di server sebelum disimpan. Yang diizinkan hanya tag teks dasar, tabel, dan `img` dengan `data:`.
   - Gambar dikecilkan di browser (lebar maksimal ±800 px, JPEG/WebP) agar halaman ujian ringan di data seluler.
   - Soal dikirim ke server bertahap (beberapa soal per request) agar tidak melewati batas ±4,5 MB Vercel.
   - Selain lewat import, guru bisa **menghapus** soal dan **mengedit teks/kunci** satu soal secara sederhana. *Keputusan saya: perbaikan salah ketik tanpa harus mengimpor ulang. Kalau dianggap kelebihan, cukup hapus lalu impor ulang.*
4. **Koreksi esai:** untuk setiap ujian, guru melihat jawaban esai per siswa (atau per soal) dan menandai **Benar/Salah**. Ada penanda berapa jawaban yang belum dikoreksi.
5. **Unduh nilai (Excel .xlsx)** per ujian, satu baris per siswa peserta.
   - Kolom: Nama, Username, Kelas, Status, PG benar/jumlah, Nilai PG, Esai benar/jumlah, Nilai Esai, Nilai Akhir, Jumlah Pelanggaran, Terindikasi.
   - Rumus:
     - `Nilai PG = bobotPG × benarPG ÷ jumlahPG`
     - `Nilai Esai = bobotEsai × benarEsai ÷ jumlahEsai`
     - `Nilai Akhir = Nilai PG + Nilai Esai`, dibulatkan 2 desimal.
   - Siswa **diputus** → semua nilai 0.
   - Siswa tidak ikut → status "Tidak ikut" dan nilai kosong.
   - Esai yang belum dikoreksi dihitung salah, dan baris itu diberi keterangan "esai belum dikoreksi lengkap".

### 4.3 Admin

1. **Kelola pengguna:**
   - **Unggah CSV** dengan kolom `nama,username,password,peran,kelas`. `peran` berisi siswa, guru, atau admin. `kelas` wajib untuk siswa. Contoh nyata: 51 siswa di kelas X ULP-PHT, XI ULP, dan XI PHT.
   - Password langsung di-hash, dan file tidak disimpan.
   - Username yang sudah ada dilewati dan dilaporkan. Baris yang salah dilaporkan beserta nomor barisnya, sedangkan baris lain tetap masuk.
   - Admin juga bisa menambah satu pengguna lewat form, mengubah data atau mereset password, dan menghapus pengguna.
   - Admin pertama dibuat lewat skrip seed dengan username/password dari variabel environment.
2. **Password per ujian.**
   - Admin mengatur **Password Masuk** dan **Password Keluar** untuk setiap ujian. Tiap mapel berbeda.
   - **Password Keluar bisa diganti kapan saja di tengah sesi** dan langsung berlaku.
   - Password disimpan di server dan tidak pernah dikirim ke klien siswa. Admin boleh melihatnya kembali di layar admin, karena admin perlu membacakannya ke pengawas. *Keputusan saya: disimpan apa adanya (tidak di-hash) supaya bisa ditampilkan. Ini password sesi ujian, bukan password akun.*
   - Admin juga mengatur **ambang N** pelanggaran per ujian.
3. **Pantau ujian (live).** Untuk setiap ujian ada tabel semua siswa peserta (dari kelas tujuan), diperbarui otomatis setiap ±5 detik.
   - **Status:** Belum mulai · Sedang mengerjakan · Terkunci · Selesai · Diputus.
   - **Indikator online/offline** dari heartbeat terakhir (offline kalau lebih dari 30 detik). Ini menjawab pertanyaan "siapa yang sudah/belum login".
   - **Jumlah pelanggaran.** Siswa terindikasi atau yang baru melanggar langsung disorot merah dan naik ke atas. Detail pelanggaran (jenis dan jam) bisa dibuka.
   - Ringkasan di atas tabel: berapa siswa belum mulai, sedang mengerjakan, selesai, dan diputus.
   - Tombol **Putus akses** per siswa, dengan konfirmasi. Efeknya: HP siswa langsung keluar, siswa tidak bisa masuk lagi, dan nilainya 0.
   - Tombol **Buka akses** untuk siswa yang diputus. Efeknya: attempt lama beserta jawabannya dihapus, siswa **mengulang dari awal dengan waktu penuh**, dan harus mengisi Password Masuk lagi. Log pelanggaran lama tetap disimpan sebagai riwayat. *Keputusan saya.* Waktu penuh tetap dibatasi jadwal selesai ujian (lihat 4.1.5).
4. Admin bisa melihat semua ujian dari semua guru. Membuat dan mengisi soal tetap tugas guru.

## 5. Keamanan (wajib, di server)

- Setiap route dan action mengecek sesi dan peran.
  - Guru hanya bisa mengakses ujian miliknya.
  - Siswa hanya bisa mengakses ujian untuk kelasnya, dan hanya dalam jadwal.
- Kunci jawaban PG, Password Masuk/Keluar, dan data siswa lain **tidak pernah** dikirim ke klien siswa. Penilaian PG dilakukan di server.
- Semua perubahan jawaban ditolak kalau attempt sudah selesai, diputus, terkunci, atau melewati batas waktu.
- Percobaan password (login, Password Masuk, Password Keluar) diberi jeda atau batas wajar untuk mencegah tebak-tebakan otomatis. Password Keluar yang salah tetap dicatat.
- Cookie sesi: httpOnly, Secure, SameSite=Lax.

## 6. Bentuk data (garis besar; detail diserahkan ke builder)

| Tabel | Isi |
|---|---|
| `User` | nama, username unik, passwordHash, peran, kelas (teks, untuk siswa) |
| `Session` | sesi login berbasis cookie |
| `Exam` | guru, judul, mapel, jenis, kelas[], durasi, jadwal mulai/selesai, bobotPG/bobotEsai, passwordMasuk, passwordKeluar, ambangPelanggaran |
| `Question` | ujian, urutan, jenis PG/esai, html soal, pilihan (huruf + html), kunci |
| `Attempt` | siswa, ujian, status, waktu mulai, batas waktu, terkunci, lastSeen, terindikasi |
| `Answer` | attempt, soal, pilihan atau teks esai, ragu, koreksiEsai (benar/salah/null) |
| `Violation` | siswa, ujian, attempt, jenis, waktu |

Satu siswa hanya punya satu attempt aktif per ujian.

## 7. Diserahkan ke builder

- Struktur folder, desain halaman, dan komponen UI (ringan, mobile-first, tombol besar, kontras baik).
- Library Excel (`exceljs` atau sejenisnya), library sanitasi HTML, dan cara kompresi gambar.
- Detail mekanisme antrean autosave dan heartbeat.
- Cara rate-limit yang sederhana (boleh dicatat di DB).
- Template .docx/.txt yang bisa diunduh.

**Uji minimal (wajib):** parser import (PG, esai, multi-baris, error), rumus nilai, dan aturan batas waktu/status attempt.

**README:**
- Cara deploy ke Vercel + Neon langkah demi langkah untuk orang awam.
- Cara membuat admin pertama.
- Format CSV dan format import.
- Batasan mode terkunci.
