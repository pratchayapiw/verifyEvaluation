-- ประวัติการเข้าใช้งาน : รันใน Supabase SQL Editor หลังจาก schema.sql (รันซ้ำได้)
create table if not exists public.access_log (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid(),
  at timestamptz not null default now()
);
alter table public.access_log enable row level security;
revoke insert, update, delete on public.access_log from anon, authenticated;
grant insert (user_id) on public.access_log to authenticated;
drop policy if exists "log own insert" on public.access_log;
create policy "log own insert" on public.access_log for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "read own or staff" on public.access_log;
create policy "read own or staff" on public.access_log for select to authenticated using (user_id = auth.uid() or public.is_staff());
