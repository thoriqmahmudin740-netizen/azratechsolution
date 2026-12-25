-- AZRATECH NEWS: jalankan seluruh skrip ini di Supabase > SQL Editor > New query.
-- Admin dibuat melalui Authentication > Users, lalu UID-nya dimasukkan ke tabel admins.

create extension if not exists pgcrypto;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.berita (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  excerpt text,
  content text not null,
  category text not null default 'Teknologi',
  image_url text,
  status text not null default 'draft' check (status in ('draft','published')),
  author_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists berita_status_created_idx on public.berita(status, created_at desc);
create index if not exists berita_slug_idx on public.berita(slug);

alter table public.admins enable row level security;
alter table public.berita enable row level security;

grant select on public.admins to authenticated;
grant select on public.berita to anon, authenticated;
grant insert, update, delete on public.berita to authenticated;

-- Admin hanya boleh melihat baris identitas admin miliknya sendiri.
drop policy if exists "admin can read own admin record" on public.admins;
create policy "admin can read own admin record" on public.admins
for select to authenticated using (user_id = (select auth.uid()));

-- Pengunjung umum hanya membaca berita yang sudah tayang.
drop policy if exists "public read published news" on public.berita;
create policy "public read published news" on public.berita
for select to anon, authenticated using (status = 'published');

-- Admin yang terdaftar dapat membaca semua berita, termasuk draft.
drop policy if exists "admins read all news" on public.berita;
create policy "admins read all news" on public.berita
for select to authenticated using (
  exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
);

drop policy if exists "admins insert news" on public.berita;
create policy "admins insert news" on public.berita
for insert to authenticated with check (
  exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
  and author_id = (select auth.uid())
);

drop policy if exists "admins update news" on public.berita;
create policy "admins update news" on public.berita
for update to authenticated using (
  exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
) with check (
  exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
);

drop policy if exists "admins delete news" on public.berita;
create policy "admins delete news" on public.berita
for delete to authenticated using (
  exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
);

-- Bucket publik: URL foto dapat ditampilkan pada website.
-- Operasi tulis tetap hanya untuk admin. Jangan izinkan anon upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('berita-images', 'berita-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "admins upload news images" on storage.objects;
create policy "admins upload news images" on storage.objects
for insert to authenticated with check (
  bucket_id = 'berita-images'
  and exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
);

drop policy if exists "admins read image object records" on storage.objects;
create policy "admins read image object records" on storage.objects
for select to authenticated using (
  bucket_id = 'berita-images'
  and exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
);

drop policy if exists "admins update news images" on storage.objects;
create policy "admins update news images" on storage.objects
for update to authenticated using (
  bucket_id = 'berita-images'
  and exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
) with check (
  bucket_id = 'berita-images'
  and exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
);

drop policy if exists "admins delete news images" on storage.objects;
create policy "admins delete news images" on storage.objects
for delete to authenticated using (
  bucket_id = 'berita-images'
  and exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
);

-- Setelah akun admin dibuat di Authentication > Users, jalankan perintah ini
-- dengan mengganti UUID contoh menggunakan UID akun Anda:
-- insert into public.admins (user_id) values ('PASTE-USER-UID-DI-SINI');
