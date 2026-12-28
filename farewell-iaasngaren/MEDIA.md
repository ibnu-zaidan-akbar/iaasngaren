# Media Journey Ngaren

Jalankan perintah dari folder aplikasi farewell-iaasngaren. Aplikasi tetap memakai contoh lokal saat konfigurasi belum lengkap.

## Setup sekali

1. Buat proyek Supabase. Buka SQL Editor lalu jalankan isi supabase/migrations/001_scrapbook.sql sekali pada proyek baru. Cek 64 baris di Table Editor, public.scrapbook_slots. Jangan ekspos skema ngaren_private melalui Data API.
2. Di Cloudinary, catat Cloud Name. Buat salinan foto publik dengan sisi terpanjang maksimal 1280 piksel dan hapus metadata sensitif sebelum mengunggah. Gunakan aset image bertipe upload. Tentukan Public ID persis seperti ngaren/previews/maret-01-v1 tanpa ekstensi. Nama folder di Media Library saja belum tentu menjadi bagian dari Public ID.
3. Simpan file asli secara terpisah. Jangan unggah file asli sebagai aset publik karena pengunjung bisa menghilangkan parameter transformasi dari URL. Bila memakai Cloudinary untuk arsip, gunakan delivery type authenticated, bukan sekadar folder bernama private. Pemetaan ngaren_private.originals opsional dan belum dipakai untuk download.
4. Salin .env.example menjadi .env.local. Isi SUPABASE_URL dengan Project URL, SUPABASE_PUBLISHABLE_KEY dengan publishable key berawalan sb_publishable_, dan CLOUDINARY_CLOUD_NAME. Tidak perlu service role atau API secret. Atur juga ketiga variabel pada Vercel untuk deployment yang sesuai. Root Directory adalah farewell-iaasngaren.
5. Jalankan npm run dev. Setelah mengubah environment, restart server atau deploy ulang. Jangan commit .env.local.

## Uji satu foto

Di Table Editor urutkan berdasarkan page dan position. Edit baris 1-1 (Maret kiri) dan isi preview_id dengan ngaren/previews/maret-01-v1 serta caption. Muat ulang buku dan buka foto itu. Gambar kecil dibatasi 640 px dan galeri 1280 px. Pada produksi, halaman divalidasi ulang setelah 60 detik saat ada kunjungan. Refresh lagi setelah regenerasi selesai.

Untuk mengganti foto, gunakan Public ID baru lalu perbarui preview_id dan caption. Untuk memindahkan foto, pindahkan kedua nilai bersama. Kosongkan keduanya dengan NULL untuk kembali ke contoh. Jangan mengubah id, page, position, month_name atau side. File publik tetap ada di Cloudinary sampai dihapus di layanan tersebut.

Bila foto tidak muncul, periksa log server, izin Data API, Public ID dan ketersediaan file. Preview publik dapat disimpan pengunjung. Download anggota, login dan galeri tambahan berada di tahap berikutnya.

## Upload bertahap dari komputer

Pakai Node.js 24 dari folder aplikasi. Jalankan npm ci lalu npm run media:init.
Folder scrapbook-media dibuat otomatis dan diabaikan Git. Semua file asli tetap di komputer sampai perintah upload dijalankan.

| Folder | Kiri | Kanan |
| --- | --- | --- |
| maret | 01–02 | 03–07 |
| april | 01–03 | 04–09 |
| mei | 01–06 | 07–10 |
| juni | 01–04 | 05–10 |
| juli | 01–04 | 05–08 |
| agustus | 01–05 | 06–10 |
| september | 01–04 | 05–10 |

Gunakan nama seperti scrapbook-media/juli/05.jpg. Nomor yang kosong tidak menggeser urutan. Batas lokal 10 MB dan 50 megapiksel per gambar statis JPG, JPEG, PNG atau WebP. Batas layanan bisa berbeda. Opsional, buat captions.json per bulan, misalnya {"05":"Sore di Cipelah"}. Maksimal 160 karakter. Caption kosong menghapus caption. Untuk file sama tanpa caption baru, caption yang ada dipertahankan.

1. Jalankan npm run media:upload -- --dry-run untuk validasi offline dan estimasi ukuran preview. Tidak memeriksa status slot di server.
2. Sebelum upload nyata, jalankan supabase/migrations/002_media.sql sekali di SQL Editor setelah 001. Jangan menjalankan ulang 001.
3. Tambahkan SUPABASE_SECRET_KEY (sb_secret_ dari Supabase), CLOUDINARY_API_KEY dan CLOUDINARY_API_SECRET dari Cloudinary ke .env.local untuk upload lokal. Untuk Team, atur juga ketiganya di environment server Vercel. Jangan masukkan rahasia ke NEXT_PUBLIC_, Git atau chat.
4. Jalankan npm run media:upload -- --check untuk memeriksa 64 slot tanpa mengunggah apa pun. Pembacaan memakai SUPABASE_PUBLISHABLE_KEY dan publikasi memakai SUPABASE_SECRET_KEY melalui RPC migrasi 002.

   Jalankan npm run media:upload -- --month=maret untuk satu bulan atau npm run media:upload untuk semua bulan. Preview WebP maksimal 1280 px akan tersedia untuk publik. Original memakai delivery type authenticated. Gunakan lingkungan Cloudinary dengan dynamic folders dan tanpa transformasi masuk yang mengubah original.
5. Slot terisi berbeda dilaporkan protected. Penggantian satu slot memakai ID database, misalnya npm run media:upload -- --month=maret --replace=1-1. File lain di bulan terpilih tetap diproses untuk slot kosong. Untuk tes satu foto, taruh hanya foto tes di folder bulan tersebut.
6. Jika gagal, perbaiki penyebabnya dan ulangi perintah. Sinkronisasi berlangsung per slot. Aset yang sudah dikirim bisa tetap ada di Cloudinary saat database gagal. ID berbasis isi dan overwrite dimatikan agar pengulangan aman. File lama tidak otomatis dihapus. Untuk menarik foto publik, hapus juga aset publik di Cloudinary setelah memeriksa penggunaannya.

Jangan menyebarkan URL original bertanda tangan. Download anggota belum diaktifkan. Gunakan Git untuk deployment, jangan sertakan folder media lokal.
