# Team

Scrapbook dan halaman Team tetap publik. Ikon profil di kanan atas halaman Team membuka login dan editor surat. Siapa pun yang mengetahui kode bersama dapat memilih profil aktif mana pun. Nama profil dapat dibaca publik untuk dropdown. Gunakan nama panggilan bila perlu.

## Persiapan

1. Gunakan Node 24 dan npm ci. Jalankan supabase/migrations/004_team_profiles.sql sekali di SQL Editor setelah migrasi 001. Migrasi 004 menghentikan trigger pendaftaran Google lama jika ada, tanpa menghapus pengguna lama. Tidak perlu menjalankan ulang migrasi sebelumnya.
2. Di Table Editor, ubah display_name pada 15 baris public.team_profiles. Tambah baris bila perlu. Set active=false pada profil yang tidak digunakan untuk mencabut seluruh sesinya. ID dibuat otomatis.
3. Di .env.local gunakan SUPABASE_URL dan SUPABASE_SECRET_KEY (sb_secret_) serta GUESTBOOK_ORIGIN=http://localhost:3000 dan TEAM_ACCESS_CODE berisi kode acak panjang 16-64 karakter tanpa spasi di awal atau akhir, simbol diperbolehkan. Untuk karakter dolar di .env.local ikuti aturan escaping Next.js. Jangan gunakan kredensial lain sebagai kode. Restart server. Pada deployment gunakan origin HTTPS tanpa slash akhir dan atur rahasia melalui environment server. Jangan gunakan NEXT_PUBLIC_ atau membagikan secret key. Rotasi kode membatalkan sesi lama, jangan gunakan lagi kode yang lama.
4. npm run build lalu node --test tests/auth.integration.mjs tests/*.test.mjs. Tes memakai simulasi database. Uji koneksi asli dengan membuka /api/team/profiles. Respons 503 menandakan konfigurasi atau akses database perlu diperiksa.

## Kontrak editor anggota

- GET /api/team/profiles mengembalikan profiles berisi id dan display_name yang aktif.
- POST /api/team/auth/login dengan JSON berisi profileId dan code. Gunakan permintaan same-origin. Berhasil mengembalikan authenticated dan member serta mengganti sesi browser ini. Kode salah 401, input tidak valid 400, delapan kegagalan per profil memblokir percobaan selanjutnya sampai jendela 10 menit berakhir (429).
- GET /api/team/auth/session mengembalikan authenticated dan member atau false dan null. Cookie HttpOnly hanya berlaku untuk /api/team selama tujuh hari. Sesi lain tidak ikut keluar saat pindah profil.
- POST /api/team/auth/logout mencabut sesi perangkat ini. POST lintas origin ditolak.
- API konten memeriksa sesi melalui RPC team_content dan menggunakan ID hasil verifikasi untuk kepemilikan konten. Jangan percaya ID pemilik dari input. Tidak ada JWT Supabase Auth atau auth.uid() untuk sesi ini. Jangan memberi akses tulis langsung ke anon.
- Hanya hash token yang disimpan di ngaren_private. Pembersihan sesi kedaluwarsa dilakukan saat login berhasil. Status aktif diperiksa setiap kali sesi dibaca.
- Route Google lama dihapus. Pengaturan provider dan pendaftaran di Supabase Auth terpisah dari sistem Team ini.
