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
