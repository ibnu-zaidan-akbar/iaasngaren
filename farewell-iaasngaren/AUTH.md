# Autentikasi Team

Halaman / dan /team tetap publik. Cookie HttpOnly dibatasi ke /api/team sehingga halaman dan Server Components tidak membaca sesi. UI mendatang perlu membaca sesi melalui endpoint same-origin.

## Setup

1. Setelah migration 001, jalankan supabase/migrations/003_guestbook_auth.sql satu kali di SQL Editor. Migration 002 untuk media terpisah. Tabel public.guestbook_members otomatis memuat pengguna Google yang sudah ada. Periksa daftar ini sebelum peluncuran. Set active=false melalui Table Editor untuk mencabut akses anggota.
2. Gunakan SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY yang sudah ada. Isi GUESTBOOK_ORIGIN=http://localhost:3000 untuk lokal, serta origin HTTPS yang tepat tanpa slash akhir di production. Restart setelah mengubah environment.
3. Di Google Cloud buat OAuth client Web application. Gunakan callback dari Supabase Authentication > Providers > Google sebagai Authorized redirect URI Google, biasanya https://PROJECT_REF.supabase.co/auth/v1/callback. Isi Client ID dan Client Secret di Supabase saja. Gunakan akun uji jika aplikasi Google masih dalam mode pengujian.
4. Di Supabase Authentication > URL Configuration tambahkan http://localhost:3000/api/team/auth/callback dan URL HTTPS produksi dengan path yang sama ke Redirect URLs. Periksa Site URL sebelum peluncuran.
5. Untuk proyek khusus Ngaren, nonaktifkan provider lain yang tidak digunakan setelah meninjau dampak pada akun lama. Gunakan Allow new users to sign up hanya selama pendaftaran. Pengaturan ini berlaku satu proyek. Semua pendaftar baru lewat Google selama periode itu otomatis menjadi anggota. Tutup pendaftaran dan periksa akun sebelum memberi fitur sensitif.
6. Uji login dari localhost dengan POST form navigasi browser ke /api/team/auth/google. Setelah callback, buka /api/team/auth/session. Uji logout dengan POST same-origin. Uji akun lama dan akun baru setelah pendaftaran ditutup.

## Kontrak backend

- POST /api/team/auth/google memulai Google OAuth PKCE melalui redirect 303. Gunakan form, bukan fetch lintas origin.
- GET /api/team/auth/callback menukar kode, memeriksa keanggotaan lalu kembali ke /team. Jika ditolak akan kembali dengan ?auth=failed.
- GET /api/team/auth/session mengembalikan authenticated dan member (id serta display_name), atau false dan null untuk akses publik. Respons 503 menandakan konfigurasi atau layanan bermasalah.
- POST /api/team/auth/logout menutup sesi lokal. Kedua POST membutuhkan Origin sesuai GUESTBOOK_ORIGIN.
- Untuk API tulis mendatang gunakan withAuth dan membership di server. Tolak akses jika hasilnya null. Gunakan kebijakan RLS pada tabel pesan sebelum mengaktifkan CRUD. active=false mencabut hak di aplikasi, bukan menghapus akun Auth.
- Tidak ada perubahan UI atau download scrapbook di tahap ini.

## Uji lokal

Jalankan npm ci, npm run build, lalu node --test tests/auth.integration.mjs. Tes menggunakan server Supabase simulasi. Jalankan node --test tests/*.test.mjs untuk regresi buku dan media.
