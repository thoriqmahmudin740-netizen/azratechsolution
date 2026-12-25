# Azratech News — Admin CMS

Panel admin Next.js + Supabase untuk membuat, mengedit, menghapus, mengelola draft/publikasi, dan mengunggah foto berita.

## 1. Siapkan Supabase

1. Buka proyek **Azratech-News** di Supabase.
2. Masuk **SQL Editor → New query**.
3. Buka `supabase/schema.sql`, salin seluruh isinya, tempel di SQL Editor, lalu tekan **Run**.
4. Buka **Authentication → Users → Add user**. Buat akun admin menggunakan email dan password yang kuat. Matikan sign-up publik bila tidak diperlukan.
5. Salin **UID** user yang dibuat.
6. Kembali ke SQL Editor, jalankan (ganti UUID dengan UID asli):

   ```sql
   insert into public.admins (user_id) values ('UUID-USER-ADMIN-ANDA');
   ```

   Jangan pernah menambahkan akun yang tidak dipercaya ke tabel `admins`.
7. Buka **Project Settings → API Keys** (atau **Connect**) dan salin Project URL serta **publishable key**. Pada proyek lama, `anon` key juga dapat digunakan.

## 2. Jalankan aplikasi di komputer

Butuh Node.js versi 20.9 atau lebih baru dan npm.

```bash
npm install
```

Salin `.env.example` menjadi `.env.local`, kemudian isi:

```env
NEXT_PUBLIC_SUPABASE_URL=https://PROJECT-REF-ANDA.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_... 
```

Gunakan Publishable Key yang ditampilkan Supabase. Jangan masukkan `service_role` atau secret key ke file ini. File `.env.local` diabaikan Git.

Lalu jalankan:

```bash
npm run dev
```

Buka http://localhost:3000. Login dengan akun yang UID-nya sudah didaftarkan pada tabel `admins`.

## 3. Upload ke GitHub

1. Buat repository baru di GitHub, misalnya `azratech-news-admin`.
2. Ekstrak folder proyek ini.
3. Buka terminal pada folder proyek, lalu jalankan:

   ```bash
   git init
   git add .
   git commit -m "Initial Azratech News admin CMS"
   git branch -M main
   git remote add origin https://github.com/USERNAME/azratech-news-admin.git
   git push -u origin main
   ```

4. Pastikan `.env.local` tidak ikut terunggah. Jangan commit key rahasia.

## 4. Terbitkan website admin

Untuk aplikasi Next.js, gunakan Vercel (GitHub menyimpan source code; Vercel menjalankan aplikasi):

1. Buka https://vercel.com dan login dengan GitHub.
2. Pilih **Add New → Project**, lalu impor repository `azratech-news-admin`.
3. Di **Environment Variables**, tambahkan `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dengan nilai yang sama seperti `.env.local`.
4. Tekan **Deploy**. Setelah selesai, buka URL deployment dan login.
5. Jika memakai domain sendiri, tambahkan domain pada pengaturan proyek Vercel.

## 5. Fitur yang tersedia

- Login email/password melalui Supabase Auth.
- Pemeriksaan hak admin melalui tabel `admins`.
- Statistik jumlah berita, tayang, dan draft.
- Tambah, edit, hapus berita.
- Kategori, ringkasan, isi, status draft/publikasi.
- Upload gambar JPG/PNG/WebP/GIF maksimal 5 MB ke Storage `berita-images`.
- Daftar berita dan pencarian judul/kategori.
- RLS untuk membatasi data dan upload hanya kepada admin.

## Catatan keamanan dan batasan

- RLS adalah lapisan keamanan utama; pemeriksaan admin di tampilan bukan pengganti RLS.
- Bucket `berita-images` bersifat publik untuk pembacaan file melalui URL. Jangan simpan dokumen pribadi di bucket ini.
- Kode awal ini mengelola CMS admin. Halaman publik/beranda pembaca berita belum termasuk.
- Jika foto diganti, file foto lama tidak otomatis dihapus dari Storage; hapus file lama secara manual bila ingin menghemat kuota.
- Sebelum produksi, aktifkan perlindungan tambahan seperti MFA untuk admin, password kuat, pembatasan percobaan login, dan verifikasi email sesuai kebutuhan.
