-- แบบคำร้องขอ ปพ.6 ออนไลน์ผ่านลิงก์ (pp6form.html) ไม่ต้องเข้าสู่ระบบ : รันหลัง pp1.sql และ pp6.sql (รันซ้ำได้)
-- ขอได้เฉพาะผู้ที่อยู่ในรายชื่อนักเรียนปีการศึกษาปัจจุบัน ผู้กรอกต้องใส่เลขประจำตัวและชื่อให้ตรงกันก่อนจึงเห็นข้อมูล
-- 1 คำร้องมีนักเรียนได้ 1-100 คน รับรวมวันละไม่เกิน 300 คน (เจ้าหน้าที่จัดทำวันละไม่เกิน 100 คน คุมที่หน้าเจ้าหน้าที่)

-- รายชื่อนักเรียนรายปี (เจ้าหน้าที่นำเข้าจาก Excel) ใช้บอกว่าแต่ละปีอยู่ชั้นใด
create table if not exists public.pp6_roster (
  sid text not null,
  year text not null,
  room text not null,
  name text not null,
  updated_at timestamptz not null default now(),
  primary key (sid, year)
);
alter table public.pp6_roster enable row level security;
drop policy if exists "staff all" on public.pp6_roster;
create policy "staff all" on public.pp6_roster for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- คลังไฟล์ ปพ.6 แยกภาคเรียน: 1 ไฟล์ต่อห้องต่อภาคเรียน แต่ละคนเก็บเลขหน้าของตนเอง (pages นับจาก 0)
alter table public.pp6_files add column if not exists term text not null default '';
alter table public.pp6_files add column if not exists pages int[];
do $$ begin
  if (select array_length(conkey, 1) from pg_constraint where conrelid = 'public.pp6_files'::regclass and contype = 'p') = 2 then
    alter table public.pp6_files drop constraint pp6_files_pkey;
    alter table public.pp6_files add primary key (sid, year, term);
  end if;
end $$;

-- จำนวนครั้งที่ค้นไม่ตรง (กันการสุ่มเดาข้อมูลนักเรียน) เก็บเฉพาะค่าแฮชของที่อยู่เครือข่าย ลบเองหลัง 1 วัน
create table if not exists public.pp6_lookup_fail (who text not null, at timestamptz not null default now(), n int not null);
alter table public.pp6_lookup_fail enable row level security;
revoke all on public.pp6_lookup_fail from anon, authenticated;

create or replace function public.pp6_year() returns int language sql stable set search_path = public as $$
  select extract(year from d)::int + 543 - case when extract(month from d) < 5 then 1 else 0 end from (select now() at time zone 'Asia/Bangkok' as d) x;
$$;
create or replace function public.pp6_norm(t text) returns text language sql immutable set search_path = public as $$
  select regexp_replace(regexp_replace(btrim(coalesce(t, '')), '^(เด็กหญิง|เด็กชาย|นางสาว|นาย|นาง|ด\.\s*ญ\.|ด\.\s*ช\.|น\.\s*ส\.)\s*', ''), '\s+', ' ', 'g');
$$;
-- ข้อมูลนักเรียนปัจจุบัน 1 คน เมื่อเลขและชื่อตรงกัน (null = ไม่ตรงหรือไม่ใช่นักเรียนปัจจุบัน) ปี/ภาคเรียนมาจากไฟล์ ปพ.6 ที่มีจริง
create or replace function public.pp6_student(p_sid text, p_name text) returns jsonb
language sql stable security definer set search_path = public as $$
  with cur as (
    select r.* from pp6_roster r
    where p_sid ~ '^\d{4,6}$' and ltrim(r.sid, '0') = ltrim(p_sid, '0') and r.year = pp6_year()::text
      and length(replace(coalesce(p_name, ''), ' ', '')) >= 2
      and (split_part(pp6_norm(r.name), ' ', 1) in (btrim(p_name), pp6_norm(p_name)) or replace(pp6_norm(r.name), ' ', '') = replace(pp6_norm(p_name), ' ', ''))
    limit 1),
  hist as (
    select f.year, f.room, jsonb_agg(f.term order by f.term) as terms from pp6_files f, cur where f.sid = cur.sid and f.term in ('1', '2') group by f.year, f.room)
  select jsonb_build_object('sid', cur.sid, 'name', cur.name, 'room', cur.room, 'years',
    coalesce((select jsonb_agg(jsonb_build_object('year', year, 'room', room, 'terms', terms) order by year, terms) from hist), '[]'::jsonb)) from cur;
$$;
create or replace function public.pp6_who() returns text language sql stable set search_path = public as $$
  select md5(coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1), '-')) from (select nullif(current_setting('request.headers', true), '')::jsonb h) x;
$$;
create or replace function public.pp6_guard() returns void language plpgsql security definer set search_path = public as $$
begin
  delete from pp6_lookup_fail where at < now() - interval '1 day';
  if (select coalesce(sum(n), 0) from pp6_lookup_fail where who = pp6_who() and at > now() - interval '1 hour') >= 200
     or (select coalesce(sum(n), 0) from pp6_lookup_fail) >= 5000 then
    raise exception 'ค้นข้อมูลไม่ตรงหลายครั้งเกินไป กรุณาลองใหม่ภายหลังหรือติดต่องานวัดผล';
  end if;
end $$;

-- ค้นข้อมูล: p = [{sid, name}, ...]
create or replace function public.pp6_public_lookup(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare res jsonb; bad int;
begin
  if jsonb_typeof(p) is distinct from 'array' or jsonb_array_length(p) not between 1 and 100 then raise exception 'ค้นได้ครั้งละ 1–100 คน'; end if;
  perform pp6_guard();
  if not exists (select 1 from pp6_roster where year = pp6_year()::text) then
    raise exception 'โรงเรียนยังไม่ได้นำเข้ารายชื่อนักเรียนปีการศึกษา % กรุณาติดต่องานวัดผล', pp6_year();
  end if;
  select jsonb_agg(pp6_student(btrim(e ->> 'sid'), left(e ->> 'name', 120)) order by o) into res from jsonb_array_elements(p) with ordinality x(e, o);
  select count(*) into bad from jsonb_array_elements(res) e where e = 'null'::jsonb;
  if bad > 0 then insert into pp6_lookup_fail (who, n) values (pp6_who(), bad); end if;
  return res;
end $$;

-- ส่งคำร้อง: students = [{sid, name, picks: ["2568/1", "2569/2"]}] ชื่อและชั้นใช้จากฐานข้อมูล ไม่ใช้ค่าที่ผู้กรอกส่งมา
create or replace function public.pp6_public_submit(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  rid text := gen_random_uuid()::text;
  t timestamptz := now();
  v_phone text := regexp_replace(left(coalesce(p ->> 'phone', ''), 20), '\D', '', 'g');
  v_reason text := btrim(left(coalesce(p ->> 'reason', ''), 200));
  v_asker text := btrim(left(coalesce(p ->> 'asker', ''), 120));
  v_rel text := btrim(left(coalesce(p ->> 'relation', ''), 40));
  st jsonb := '[]'::jsonb;
  e jsonb; s jsonb; pk jsonb;
  n int; dup text; used int; v_no text;
  day0 timestamptz := date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
begin
  if jsonb_typeof(p -> 'students') is distinct from 'array' then raise exception 'ไม่มีรายชื่อนักเรียน'; end if;
  n := jsonb_array_length(p -> 'students');
  if n < 1 or n > 100 then raise exception 'ใส่รายชื่อนักเรียนได้ 1–100 คนต่อคำร้อง'; end if;
  if v_phone !~ '^0\d{8,9}$' or v_reason = ''
     or v_rel not in ('นักเรียน', 'บิดา/มารดา', 'ผู้ปกครอง', 'ผู้รับมอบอำนาจ', 'ครู') or (v_rel <> 'นักเรียน' and length(v_asker) < 4)
     or (v_rel = 'นักเรียน' and n > 1) or coalesce(p ->> 'copies', '') !~ '^[1-5]$' or coalesce(p ->> 'consent', '') <> 'true' then
    raise exception 'ข้อมูลไม่ครบหรือไม่ถูกต้อง';
  end if;
  perform pp6_guard();
  for e in select value from jsonb_array_elements(p -> 'students') loop
    s := pp6_student(btrim(e ->> 'sid'), left(e ->> 'name', 120));
    if s is null then
      -- คืนค่าแทนการยกเลิก เพื่อให้นับครั้งที่เดาผิดได้
      insert into pp6_lookup_fail (who, n) values (pp6_who(), 1);
      return jsonb_build_object('error', 'เลขประจำตัว ' || left(coalesce(e ->> 'sid', ''), 6) || ' ไม่ตรงกับนักเรียนปัจจุบัน');
    end if;
    if jsonb_typeof(e -> 'picks') is distinct from 'array' then raise exception 'เลือกปีการศึกษาและภาคเรียนอย่างน้อย 1 รายการต่อคน'; end if;
    select jsonb_agg(jsonb_build_object('year', y ->> 'year', 'term', tm, 'room', y ->> 'room') order by y ->> 'year', tm) into pk
      from jsonb_array_elements(s -> 'years') y, jsonb_array_elements_text(y -> 'terms') tm where e -> 'picks' ? ((y ->> 'year') || '/' || tm);
    if pk is null then raise exception 'เลือกปีการศึกษาและภาคเรียนอย่างน้อย 1 รายการต่อคน'; end if;
    st := st || jsonb_build_object('sid', s ->> 'sid', 'name', s ->> 'name', 'level', split_part(s ->> 'room', '/', 1), 'room', split_part(s ->> 'room', '/', 2), 'picks', pk);
  end loop;
  if (select count(distinct x ->> 'sid') from jsonb_array_elements(st) x) < n then raise exception 'มีเลขประจำตัวนักเรียนซ้ำกันในรายชื่อ'; end if;
  perform pg_advisory_xact_lock(hashtext('pp6_public_submit'));
  -- กันส่งซ้ำภายใน 10 นาที: นักเรียนคนเดิม ปีและภาคเรียนเดิม
  select o ->> 'sid' into dup from pp1_requests r, jsonb_array_elements(r.data -> 'students') o, jsonb_array_elements(st) x
    where r.updated_at > t - interval '10 minutes' and r.data ->> 'src' = 'link' and (r.data ->> 'at')::timestamptz > t - interval '10 minutes'
      and o ->> 'sid' = x ->> 'sid' and exists (select 1 from jsonb_array_elements(coalesce(o -> 'picks', '[]'::jsonb)) a, jsonb_array_elements(x -> 'picks') b where a ->> 'year' = b ->> 'year' and a ->> 'term' = b ->> 'term') limit 1;
  if dup is not null then raise exception 'เลขประจำตัว % มีคำร้องเมื่อสักครู่แล้ว ส่งซ้ำได้หลัง 10 นาที', dup; end if;
  -- เพดานรับคำร้องรวมต่อวัน (นับจำนวนนักเรียน)
  select coalesce(sum(jsonb_array_length(r.data -> 'students')), 0) into used from pp1_requests r
    where r.updated_at >= day0 and r.data ->> 'src' = 'link' and (r.data ->> 'at')::timestamptz >= day0;
  if used >= 300 then raise exception 'วันนี้รับคำร้องครบ 300 คนแล้ว กรุณายื่นใหม่พรุ่งนี้'; end if;
  if used + n > 300 then raise exception 'วันนี้รับได้อีก % คน แต่คำร้องนี้มี % คน กรุณาลดรายชื่อหรือยื่นใหม่พรุ่งนี้', 300 - used, n; end if;
  v_no := 'ปพ6-' || (extract(year from t at time zone 'Asia/Bangkok')::int + 543) || '-' || upper(left(rid, 6));
  insert into pp1_requests (id, data) values (rid, jsonb_build_object(
    'id', rid, 'type', 'pp6', 'src', 'link', 'ext', true, 'kind', 'สูญหาย', 'step', 0, 'docs', '[]'::jsonb,
    'at', to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'no', v_no, 'students', st,
    'name', st -> 0 ->> 'name', 'sid', st -> 0 ->> 'sid', 'level', st -> 0 ->> 'level', 'room', st -> 0 ->> 'room',
    'phone', v_phone, 'reason', v_reason, 'relation', v_rel,
    'asker', case when v_rel = 'นักเรียน' then '' else v_asker end, 'copies', (p ->> 'copies')::int));
  return jsonb_build_object('no', v_no, 'at', t, 'students', st);
end $$;

create or replace function public.pp6_public_status(p_no text, p_phone text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('no', data ->> 'no', 'step', (data ->> 'step')::int, 'at', data ->> 'at', 'count', jsonb_array_length(data -> 'students')) from pp1_requests
  where data ->> 'src' = 'link' and data ->> 'no' = upper(btrim(p_no)) and data ->> 'phone' = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') limit 1;
$$;

-- ฟังก์ชันภายใน: ผู้ใช้เว็บเรียกตรงไม่ได้
revoke all on function public.pp6_year(), public.pp6_norm(text), public.pp6_student(text, text), public.pp6_who(), public.pp6_guard() from public, anon, authenticated;
revoke all on function public.pp6_public_lookup(jsonb), public.pp6_public_submit(jsonb), public.pp6_public_status(text, text) from public;
grant execute on function public.pp6_public_lookup(jsonb), public.pp6_public_submit(jsonb), public.pp6_public_status(text, text) to anon, authenticated;
