-- งาน ปพ.1 กรณีชำรุด/สูญหาย : รันใน Supabase SQL Editor หลังจาก schema.sql (รันซ้ำได้)
create table if not exists public.pp1_requests (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.pp1_requests enable row level security;
drop policy if exists "staff all" on public.pp1_requests;
create policy "staff all" on public.pp1_requests for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ผู้ใช้ภายนอกที่ได้รับอนุมัติ: ยื่นคำร้อง ปพ.6 และดูเฉพาะคำร้องของตนเอง (แก้ไขไม่ได้)
-- ปพ.1 เป็นงานของเจ้าหน้าที่เท่านั้น ผู้ใช้ภายนอกยื่นออนไลน์ไม่ได้
alter table public.pp1_requests add column if not exists owner uuid;
drop policy if exists "external read own" on public.pp1_requests;
create policy "external read own" on public.pp1_requests for select to authenticated
  using (owner = auth.uid() and public.is_approved_agency());
drop policy if exists "external submit" on public.pp1_requests;
create policy "external submit" on public.pp1_requests for insert to authenticated
  with check (public.is_approved_agency() and owner = auth.uid() and data->>'id' = id
    and data->>'step' = '0' and data->'docs' = '[]'::jsonb and data->>'type' = 'pp6'
    and octet_length(data::text) < 4000);
