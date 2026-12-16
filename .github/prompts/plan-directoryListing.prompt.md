# Plan: Tambahkan Directory Listing ke Cloudflare Pages

Repo saat ini berupa koleksi file statis Markdown/JSON/CSV/Python tanpa framework, `package.json`, build config, atau `index.html`. Karena itu implementasi paling aman adalah membuat staging directory deployment, menyalin seluruh aset, lalu menghasilkan `index.html` listing untuk setiap folder yang belum memiliki `index.html`.

## Steps

1. Tambahkan skrip Node di `scripts/generate-pages-index.mjs`.
2. Skrip menerima direktori source dan output, misalnya `node scripts/generate-pages-index.mjs . .pages-dist`.
3. Skrip menyalin isi repo ke `.pages-dist`, dengan pengecualian khusus untuk direktori staging sendiri, `.git`, dan direktori/file tersembunyi yang bukan konten publik.
4. Untuk setiap folder hasil copy, skrip:
   - Skip folder yang sudah memiliki `index.html` agar tidak menimpa halaman nyata.
   - List direktori dan file secara alfabetis.
   - Tampilkan nama, ukuran, dan waktu modifikasi.
   - Berikan tautan parent `../` pada folder non-root.
   - Escape nama HTML dan encode path tautan dengan aman.
5. Buat `index.html` root yang menampilkan folder root dan file root. Karena workspace saat ini tidak punya halaman utama, listing root menjadi landing deployment yang aman.
6. Tambahkan `package.json` minimal dengan skrip `build:pages` dan `deploy:pages`:
   - `build:pages`: jalankan generator ke `.pages-dist`.
   - `deploy:pages`: jalankan Wrangler Pages deploy `.pages-dist --project-name=zodiacbrain`.
7. Tambahkan `.gitignore` entry `.pages-dist/` agar staging tidak masuk repo.

## Dependency and scope

- Implementasi tidak memerlukan framework, binding, D1, KV, atau R2.
- Aset lama dianggap immutable per deployment. Hasil listing selalu snapshot dari deploy terakhir.
- Tidak menyertakan Pages Function atau file manager R2 pada tahap ini.
- Generator hanya menampilkan file/folder publik yang tersedia di staging dan tidak mengakses Cloudflare API.

## Relevant files

- `scripts/generate-pages-index.mjs` — generator utama; menyalin source dan membuat index rekursif.
- `package.json` — command build/deploy lokal yang dapat dipakai konsisten.
- `.gitignore` — mengecualikan output staging.
- `.pages-dist/` — output generated, tidak dikomit.
- Root `README.md` tetap dipertahankan sebagai file, tetapi root deployment akan memakai `index.html` generated.

## Verification

1. Jalankan `npm run build:pages` dan pastikan `.pages-dist/index.html` terbentuk.
2. Periksa setiap folder utama memiliki `.pages-dist/<folder>/index.html` kecuali folder yang sudah memiliki index sendiri.
3. Jalankan server lokal dari staging, misalnya `npx wrangler pages dev .pages-dist`, lalu buka root dan beberapa direktori.
4. Cek tautan, parent directory, nama file dengan spasi/karakter khusus, dan folder kosong.
5. Jalankan `npx wrangler pages deploy .pages-dist --project-name=zodiacbrain` untuk deployment ke Cloudflare Pages. (pastikan bukan bikin pages.dev baru, tetapi update yang sudah ada: https://zodiacbrain.pages.dev/ atau https://dash.cloudflare.com/3675a7a5e4752b202c948cdc7a168efe/pages/view/zodiacbrain/deployments/new itu sudah incude id account cloudflare nya.)

## Boundary decisions

- Keluar dari scope: upload/hapus file dinamis, autentikasi, search server-side, dan file manager cPanel-like.
- Keputusan: listing statis, bukan Pages Function, karena tidak ada manifest/build pipeline saat ini dan tidak ada API Pages untuk enumerate asset dari Function.

## Post-deployment behavior

- Setiap penambahan, penghapusan, atau penggantian file memerlukan build dan deploy ulang.
- URL folder tanpa nama file akan dilayani oleh `index.html` yang dihasilkan.
