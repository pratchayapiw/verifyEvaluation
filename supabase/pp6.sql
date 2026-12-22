-- เมนู ปพ.6 : รันใน Supabase SQL Editor หลังจาก schema.sql (รันซ้ำได้)
create table if not exists public.pp6_files (
  sid text not null,
  year text not null,
  room text not null,
  path text not null,
  updated_at timestamptz not null default now(),
  primary key (sid, year)
);
create table if not exists public.pp6_names (
  sid text primary key,
  name text not null
);

alter table public.pp6_files enable row level security;
alter table public.pp6_names enable row level security;
drop policy if exists "staff all" on public.pp6_files;
create policy "staff all" on public.pp6_files for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "staff all" on public.pp6_names;
create policy "staff all" on public.pp6_names for all to authenticated using (public.is_staff()) with check (public.is_staff());

insert into storage.buckets (id, name, public) values ('pp6', 'pp6', false) on conflict (id) do nothing;
drop policy if exists "pp6: staff manage" on storage.objects;
create policy "pp6: staff manage" on storage.objects for all to authenticated
  using (bucket_id = 'pp6' and public.is_staff()) with check (bucket_id = 'pp6' and public.is_staff());
