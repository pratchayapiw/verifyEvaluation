-- งาน ปพ.1 กรณีชำรุด/สูญหาย : รันใน Supabase SQL Editor หลังจาก schema.sql (รันซ้ำได้)
create table if not exists public.pp1_requests (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.pp1_requests enable row level security;
drop policy if exists "staff all" on public.pp1_requests;
create policy "staff all" on public.pp1_requests for all to authenticated using (public.is_staff()) with check (public.is_staff());
