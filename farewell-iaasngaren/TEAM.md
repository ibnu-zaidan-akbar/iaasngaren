# Backend Team

Jalankan 005_team_content.sql satu kali setelah 004 di Supabase SQL Editor. Tidak perlu mengubah nama profil. Konfigurasi server mengikuti AUTH.md dan .env.example. Video memerlukan CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY dan CLOUDINARY_API_SECRET di server lokal dan Vercel. Gunakan Cloudinary dynamic folders. Jangan gunakan NEXT_PUBLIC_ untuk rahasia.

## API

Grid meminta GET /api/team/content?view=senders untuk nama dan ID pengirim unik. Saat surat dibuka, GET /api/team/content?profile=UUID mengirim isi publik untuk satu anggota. Penyaringan dilakukan oleh server Next.js setelah membaca daftar publik dari Supabase. Tombol muat ulang video meminta ulang isi surat dan tautan pemutaran.

Editor mengirim X-Team-Profile pada setiap POST konten. Server menolak permintaan jika profil tersebut berbeda dari sesi pada cookie permintaan. Identitas tetap berasal dari sesi. Pemeriksaan ini mencegah salah simpan saat berganti profil di tab lain, tanpa mengunci penggunaan beberapa perangkat.

GET /api/team/content menampilkan items yang sudah dipublikasikan oleh profil aktif. GET /api/team/content?scope=mine memerlukan cookie Team dan mengembalikan seluruh konten profil itu termasuk draft. Teks adalah plain text, render sebagai teks biasa. URL video bertanda tangan berlaku 10 menit. Ambil ulang data jika tautan kedaluwarsa. Setelah pembatalan publikasi, tautan yang sudah diterima orang lain bisa dipakai hingga kedaluwarsa. Siapa pun yang memegang kode bersama dapat masuk sebagai profil mana pun.

POST /api/team/content memakai JSON, Origin yang sesuai dan cookie Team. Server mengambil identitas dari sesi. Payload berikut adalah contoh terpisah.

~~~json
{"action":"save","message":"Terima kasih!"}
{"action":"save","message":"Belum selesai","published":false}
{"action":"publish","kind":"text","published":true}
{"action":"publish","kind":"video","published":false}
{"action":"delete","kind":"text"}
{"action":"delete","kind":"video"}
~~~

Save dan finish mengganti konten sejenis, default published=true termasuk saat mengedit. Untuk tetap draft, kirim published=false secara eksplisit. Tidak ada riwayat revisi. Satu profil menyimpan satu teks maksimal 3.000 karakter dan satu video. Menyimpan draft menggantikan versi publik.

## Video

1. Cek file.size maksimal 100.000.000 byte dan durasi maksimal 120 detik sebelum meminta tiket. Kirim {"action":"reserve","bytes":1234567}. Batas enam tiket per profil per jam.
2. Kirim semua fields dari respons sebagai FormData ke url dari respons dengan POST, tambahkan file pada field file. Jangan kirim cookie Team ke Cloudinary. Tidak perlu upload preset unsigned. Cloudinary mengonversi ke MP4 H.264 dengan sisi maksimum 1280 px. File besar bisa memerlukan waktu untuk diproses.
3. Jika sukses kirim {"action":"finish","ticket":"UUID dari reserve","published":true} ke API Team. Server memeriksa tiket, ukuran hasil, jenis dan durasi melalui Admin API. Ukuran sumber di langkah pertama dilaporkan klien, batas server berlaku untuk hasil konversi. Jika gagal, video lama tetap tersedia. Bila respons hilang, baca scope=mine sebelum mengulangi.
4. Status 400 input tidak sesuai, 401 perlu login, 403 origin salah, 404 konten tidak ada, 409 tiket salah atau kedaluwarsa, 422 video ditolak, 429 tunggu, 503 periksa layanan dan konfigurasi. Batalkan publikasi lewat publish dengan published=false.

## Perawatan

Video yang dihapus atau diganti dilepas dari database sebelum penghapusan file. Jika cleanupPending=true atau ada unggahan yang terhenti, jalankan node --env-file=.env.local scripts/team-cleanup.mjs untuk menandai tiket terbengkalai lebih dari dua jam dan melihat jumlah file tertunda. Tambahkan --apply untuk menghapus file video tersebut dari Cloudinary. Di Vercel Production, gunakan root farewell-iaasngaren dan set CRON_SECRET ke nilai acak terpisah minimal 16 karakter, misalnya 32 byte hex. Jangan gunakan kode tim. Setelah deploy, periksa jadwal /api/cron/team-cleanup di Vercel. Jadwal harian 20.00 UTC (sekitar pukul 03.00 WIB). Tanpa rahasia yang valid, pembersihan otomatis dinonaktifkan. Pekerjaan yang tertunda akan dicoba lagi pada jadwal berikutnya. Nonaktifkan profil dengan active=false untuk menyembunyikan kontennya. Hapus kontennya sebelum menghapus profil permanen.

Uji lokal dengan npm run lint, npm run build dan node --test tests/auth.integration.mjs tests/*.test.mjs. tests/team-content.sql hanya untuk database uji kosong setelah migrasi 001, 004 dan 005. Uji live setelah migrasi dengan GET /api/team/content, login profil uji, simpan draft, periksa scope=mine dan daftar publik, publikasikan, uji pemutaran MP4, lalu hapus hanya konten uji.

## Amplop dan foto profil

Saat npm run dev, /team menampilkan satu surat contoh dari Nara jika daftar publik kosong. Buka /team?preview=0 untuk melihat daftar asli atau /team?preview=15#surat untuk meninjau semua amplop contoh. Ubah 15 menjadi angka 1 sampai 15 untuk mencoba jumlah amplop. Mode ini hanya untuk development, memakai nama dan foto fiktif, tanpa menulis ke Supabase. Halaman biasa hanya memuat surat yang sudah dipublikasikan. Status baca tersimpan per browser dan per profil. ID contoh terpisah dari ID asli.

## Foto profil dan Dome Gallery

Jalankan supabase/migrations/006_team_media.sql satu kali di Supabase SQL Editor setelah 005. Gunakan Table Editor pada schema public dengan akun pemilik proyek. Tidak ada formulir pengelolaan foto bagi anggota. Kunci server tetap memakai SUPABASE_SECRET_KEY.

1. Upload gambar publik ke Cloudinary. Salin **Public ID** dari detail aset tanpa ekstensi, bukan Display Name, URL atau nama folder. Jika Cloudinary memberikan ID polos seperti foto_123, masukkan persis nilai tersebut. Nama boleh memakai huruf Latin, angka, garis bawah dan tanda hubung, maksimal 120 karakter di luar prefiks.
2. Untuk segel, edit **team_profiles** pada baris anggota yang sudah ada. Isi portrait_id misalnya ngaren/portraits/ani-v1. Kosongkan dengan NULL untuk kembali ke inisial. Jangan mengganti UUID anggota. Foto hanya diminta untuk profil aktif dengan tulisan atau video publik. Setelah pertama kali terbit, inisial dapat muncul sementara menunggu cache diperbarui.
3. Untuk koleksi terpisah, tambahkan baris ke **team_gallery**. Biarkan id otomatis. Isi public_id misalnya ngaren/gallery/cipelah-v1 atau ngaren/previews/maret-01-v1. Setelah migrasi 008, biarkan month kosong. Galeri tidak menampilkan bulan. Caption opsional maksimal 160 karakter. sort_order terkecil tampil lebih dahulu, nilai bawaan 0. Jika sama, urutannya mengikuti id. visible bernilai true secara default.
4. Untuk mengganti foto, upload dengan Public ID baru lalu ubah nilainya di tabel. Set visible ke false untuk menyembunyikan satu foto. Menghapus baris tidak menghapus aset Cloudinary. Koleksi yang masih kosong atau seluruhnya disembunyikan memakai kembali katalog scrapbook. Foto yang juga ada di scrapbook tetap bisa muncul lewat katalog tersebut.

Server memeriksa pembaruan melalui cache 60 detik. Jika kunjungan pertama masih menampilkan data lama, tunggu sebentar dan muat ulang. Tidak perlu commit atau deploy ulang untuk perubahan data. Jika migrasi belum dijalankan atau layanan tidak tersedia, halaman tetap memakai inisial dan katalog scrapbook.

## Editor anggota

Buka /team lalu pilih ikon profil di kanan atas. Saat development, gunakan /team?preview=0 untuk daftar asli. Preview dengan 1 sampai 15 amplop contoh tidak menyediakan akses tulis. Pilih nama dan masukkan kode kelompok. Tab Tulisan dan Video disimpan terpisah. Terbitkan langsung menampilkan satu bagian di amplop publik. Simpan draf menggantikan bagian tersebut dan menyembunyikannya dari daftar publik. Jika kedua bagian belum terbit, amplop tidak tampil. Keluar setelah selesai menggunakan perangkat bersama.

## Bulk upload Dome Gallery

Jalankan supabase/migrations/007_gallery_batch.sql, 008_general_gallery.sql dan 009_gallery_video.sql sesudah 006 melalui SQL Editor. Gunakan Node.js 24 dan .env.local yang sama dengan bulk upload scrapbook. Dari folder aplikasi jalankan:

~~~cmd
npm run gallery:init
~~~

Taruh semua foto dan video langsung di gallery-media. Subfolder bulan lama juga dibaca setelah folder utama jika masih ada. Foto JPG, JPEG, PNG atau WebP statis maksimal 10 MB dan 50 megapiksel per file. Nama file bebas. Urutan mengikuti nama file dengan urutan angka alami. File dengan isi identik hanya dipakai sekali pada posisi pertama. Caption opsional melalui captions.json di samping media, misalnya {"jalan.jpg":"Jalan ke Cipelah"} dengan maksimal 160 karakter.

~~~cmd
npm run gallery:upload -- --dry-run
npm run gallery:upload
~~~

Perintah pertama hanya memeriksa data lokal. Perintah kedua mengganti SELURUH isi team_gallery, termasuk entri manual dan yang disembunyikan. Pindahkan media lama ke luar gallery-media sebelum validasi jika tidak ingin menampilkannya. Media yang masih ada di folder tetap masuk. Semua baris hasil upload terlihat dan mengikuti urutan serta caption lokal. Jangan menjalankan dua batch bersamaan.

Galeri kosong ditolak. Untuk foto, pengunggah hanya mengirim preview WebP publik hingga 1280 px. Untuk video MP4, MOV, M4V atau WebM maksimal 100 MB per file, pengunggah mengirim file sumber ke Cloudinary. Simpan salinan asli di komputer. Cloudinary mengonversinya menjadi MP4 H.264 dengan audio AAC jika tersedia, sisi terpanjang maksimal 1280 px dan batas 30 fps. Pemrosesan dan pembuatan poster JPEG hingga 480 px dilakukan saat upload. Validasi lokal hanya memeriksa ukuran, ekstensi dan duplikasi video, tanpa menguji codec. Semua video di Dome Gallery bersifat publik. Hanya poster yang dimuat di galeri, pemutar muncul di detail. Video surat tetap terpisah.

Media aktif yang identik dipakai ulang. Jika upload gagal, koleksi yang tampil tidak diganti. Jalankan ulang setelah memperbaiki masalah. Penggantian database berlangsung dalam satu transaksi. Setelah sukses, aset bulk lama yang tidak terpakai dihapus dari Cloudinary. Jika pembersihan gagal, batch berikutnya mencoba lagi. Jangan memakai ulang ID ngaren/gallery/bulk- atau ngaren/gallery/clip- di tempat lain. Aset manual, scrapbook dan foto profil tidak dihapus dari Cloudinary. Halaman lama dalam cache bisa menampilkan gambar pengganti sampai dimuat ulang setelah regenerasi.

## Tiga foto pembuka

Setiap kali halaman Team dimuat, browser mengacak tiga foto berbeda dari scrapbook. Jika unggahan unik kurang dari tiga, foto contoh melengkapi sisanya. Pembuka tidak memerlukan folder atau tabel tambahan.
