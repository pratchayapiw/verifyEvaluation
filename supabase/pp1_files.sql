-- เมนู ปพ.1 : รันใน Supabase SQL Editor หลังจาก schema.sql และ pp6.sql (ใช้รายชื่อนักเรียนร่วมกัน) (รันซ้ำได้)
create table if not exists public.pp1_files (
  sid text not null,
  year text not null,
  room text not null,
  path text not null,
  updated_at timestamptz not null default now(),
  primary key (sid, year)
);

alter table public.pp1_files enable row level security;
drop policy if exists "staff all" on public.pp1_files;
create policy "staff all" on public.pp1_files for all to authenticated using (public.is_staff()) with check (public.is_staff());

insert into storage.buckets (id, name, public) values ('pp1', 'pp1', false) on conflict (id) do nothing;
drop policy if exists "pp1: staff manage" on storage.objects;
create policy "pp1: staff manage" on storage.objects for all to authenticated
  using (bucket_id = 'pp1' and public.is_staff()) with check (bucket_id = 'pp1' and public.is_staff());

-- ชุดที่ / เลขที่ ปพ.1 ที่อ่านจากหัวกระดาษตอนนำเข้า (ไฟล์ที่ไม่มีเลขจะไม่ถูกนำเข้า)
alter table public.pp1_files add column if not exists pp1_set text;
alter table public.pp1_files add column if not exists pp1_no text;

-- ปพ.1 แบบสแกน: ช่องลงนามว่างหรือไม่ และตำแหน่งที่จะพิมพ์ชื่อ/วันที่ (ว่าง = ไฟล์จากโปรแกรม)
alter table public.pp1_files add column if not exists scan jsonb;
