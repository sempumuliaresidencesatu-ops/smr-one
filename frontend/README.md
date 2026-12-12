# SMR-ONE Frontend

Frontend administrasi Sempu Mulia Residence. Aplikasi menggunakan React, TypeScript, Vite, dan Supabase Auth/Data API.

## Persiapan

1. Gunakan Node.js versi yang mendukung Vite 8.
2. Pastikan proyek Supabase dan skema live SMR-ONE sudah tersedia.
3. Salin `.env.example` menjadi `.env`, lalu isi konfigurasi berikut menggunakan **Project URL** dan **publishable key/anon key** dari Supabase:

   ```dotenv
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<publishable-or-anon-key>
   ```

   Jangan gunakan database password atau service-role key di frontend. Berkas `.env` sudah dikecualikan dari Git.

4. Jalankan migrasi keamanan yang sesuai dengan skema live dari folder `../supabase/migrations/` melalui Supabase SQL Editor sebagai database owner. Baca `../supabase/README.md` terlebih dahulu. Jangan menerapkan skema lain yang tidak sesuai database live.
5. Buat pengguna email/kata sandi di Supabase Authentication, lalu buat profil `super_admin` untuk ID pengguna tersebut dengan contoh SQL pada `../supabase/README.md`. Buat profil `admin_keuangan` atau `warga` untuk pengguna lain. Warga memerlukan `kavling_id` miliknya.

## Menjalankan secara lokal

```sh
npm install
npm run dev
```

Buka alamat lokal yang dicetak Vite (biasanya `http://localhost:5173`). Setelah mengubah `.env`, mulai ulang server Vite.

## Build produksi

```sh
npm run build
npm run preview
```

Perintah build menjalankan pemeriksaan TypeScript dan membuat aset produksi ke `dist/`. Untuk deployment, atur kedua variabel `VITE_SUPABASE_*` pada environment build di layanan hosting. Hosting harus mengarahkan fallback rute SPA ke `index.html`.

## Catatan akses

- Peran dan pembatasan baris dikendalikan oleh Supabase RLS; pembatasan menu di frontend hanya untuk navigasi.
- Pengguna Auth dan profil awal harus disiapkan melalui Supabase. Aplikasi browser tidak membuat identitas Auth karena itu memerlukan kredensial server tepercaya.
- Jika konfigurasi Supabase belum lengkap, halaman login menampilkan peringatan dan operasi data tidak tersedia.
- Build berhasil tidak membuktikan koneksi ke proyek Supabase. Verifikasi login, profil, serta baca/tulis sesuai peran setelah konfigurasi dan migrasi selesai.

## Deploy ke Vercel

1. Pastikan repository Git berisi folder `frontend` dan file `frontend/vercel.json`. Jangan commit `.env` atau file rahasia.
2. Impor repository di Vercel, lalu set **Root Directory** ke `frontend`.
3. Gunakan framework preset **Vite**, Build Command `npm run build`, dan Output Directory `dist`. Install Command dapat memakai nilai otomatis Vercel (`npm install`).
4. Di **Project Settings → Environment Variables**, tambahkan untuk Production (dan Preview jika dibutuhkan):

   ```dotenv
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<publishable-or-anon-key>
   ```

   Gunakan publishable/anon key Supabase saja. Jangan menambahkan `service_role`, database password, Meta token, atau secret Edge Function ke variabel `VITE_*`.
5. Deploy. File `vercel.json` mengarahkan rute React Router seperti `/login`, `/laporan`, dan `/meter-air` kembali ke `index.html`, sehingga refresh langsung pada halaman tersebut tetap bekerja.
6. Setelah mendapat domain HTTPS Vercel, buka **Supabase → Authentication → URL Configuration**. Atur **Site URL** ke domain produksi dan tambahkan domain produksi serta domain preview yang akan dipakai pada **Redirect URLs**. Pertahankan `http://localhost:5173/**` untuk pengembangan lokal.
7. Cek login, pembacaan/penulisan data sesuai peran, dan buka URL langsung seperti `/login` atau `/laporan`. PWA dapat di-install dari Chrome Android setelah situs tersedia lewat HTTPS. Data Supabase tetap memerlukan internet.
