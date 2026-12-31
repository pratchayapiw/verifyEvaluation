-- แบบคำร้องขอ ปพ.6 ออนไลน์ผ่านลิงก์ (pp6form.html) ไม่ต้องเข้าสู่ระบบ : รันหลัง pp1.sql (รันซ้ำได้)
-- ผู้กรอกส่งคำร้องและดูสถานะของคำร้องที่รู้ทั้งเลขคำร้องและเบอร์โทรได้เท่านั้น อ่านรายการอื่นไม่ได้
-- 1 คำร้องมีนักเรียนได้ 1-100 คน รับรวมได้วันละไม่เกิน 300 คน นับตามวันเวลาไทย (เจ้าหน้าที่จัดทำวันละไม่เกิน 100 คน คุมที่หน้าเจ้าหน้าที่)
create or replace function public.pp6_public_submit(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  rid text := gen_random_uuid()::text;
  t timestamptz := now();
  v_year text := coalesce(p ->> 'gradYear', '');
  v_term text := coalesce(p ->> 'term', '');
  v_phone text := regexp_replace(left(coalesce(p ->> 'phone', ''), 20), '\D', '', 'g');
  v_reason text := btrim(left(coalesce(p ->> 'reason', ''), 200));
  v_asker text := btrim(left(coalesce(p ->> 'asker', ''), 120));
  v_rel text := btrim(left(coalesce(p ->> 'relation', ''), 40));
  st jsonb;
  n int;
  dup text;
  used int;
  day0 timestamptz := date_trunc('day', now() at time zone 'Asia/Bangkok') at time zone 'Asia/Bangkok';
  v_no text;
begin
  if jsonb_typeof(p -> 'students') is distinct from 'array' then raise exception 'ไม่มีรายชื่อนักเรียน'; end if;
  n := jsonb_array_length(p -> 'students');
  if n < 1 or n > 100 then raise exception 'ใส่รายชื่อนักเรียนได้ 1–100 คนต่อคำร้อง'; end if;
  if v_year !~ '^25\d\d$' or v_term not in ('1', '2', 'ทั้งปี') or v_phone !~ '^0\d{8,9}$' or v_reason = ''
     or v_rel not in ('นักเรียน', 'บิดา/มารดา', 'ผู้ปกครอง', 'ผู้รับมอบอำนาจ', 'ครู') or (v_rel <> 'นักเรียน' and length(v_asker) < 4)
     or (v_rel = 'นักเรียน' and n > 1) or coalesce(p ->> 'copies', '') !~ '^[1-5]$' or coalesce(p ->> 'consent', '') <> 'true' then
    raise exception 'ข้อมูลไม่ครบหรือไม่ถูกต้อง';
  end if;
  select jsonb_agg(jsonb_build_object(
      'name', btrim(regexp_replace(left(coalesce(e ->> 'name', ''), 120), '\s+', ' ', 'g')), 'sid', btrim(left(coalesce(e ->> 'sid', ''), 10)),
      'level', left(coalesce(e ->> 'level', ''), 5), 'room', btrim(left(coalesce(e ->> 'room', ''), 3))) order by o)
    into st from jsonb_array_elements(p -> 'students') with ordinality x(e, o);
  if exists (select 1 from jsonb_array_elements(st) e where length(e ->> 'name') < 4 or e ->> 'sid' !~ '^\d{4,6}$' or e ->> 'level' !~ '^ม\.[1-6]$' or e ->> 'room' !~ '^\d{1,2}$') then
    raise exception 'ข้อมูลนักเรียนไม่ครบหรือไม่ถูกต้อง';
  end if;
  if (select count(distinct e ->> 'sid') from jsonb_array_elements(st) e) < n then raise exception 'มีเลขประจำตัวนักเรียนซ้ำกันในรายชื่อ'; end if;
  -- กันส่งซ้ำภายใน 10 นาที: นักเรียนคนเดิม ปีและภาคเรียนเดิม
  perform pg_advisory_xact_lock(hashtext('pp6_public_submit'));
  select s ->> 'sid' into dup from pp1_requests r, jsonb_array_elements(r.data -> 'students') s
    where r.updated_at > t - interval '10 minutes' and r.data ->> 'src' = 'link' and (r.data ->> 'at')::timestamptz > t - interval '10 minutes'
      and r.data ->> 'gradYear' = v_year and r.data ->> 'term' = v_term and s ->> 'sid' in (select e ->> 'sid' from jsonb_array_elements(st) e) limit 1;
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
    'gradYear', v_year, 'term', v_term, 'phone', v_phone, 'reason', v_reason, 'relation', v_rel,
    'asker', case when v_rel = 'นักเรียน' then '' else v_asker end, 'copies', (p ->> 'copies')::int));
  return jsonb_build_object('no', v_no, 'at', t);
end $$;

create or replace function public.pp6_public_status(p_no text, p_phone text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('no', data ->> 'no', 'step', (data ->> 'step')::int, 'at', data ->> 'at', 'count', jsonb_array_length(data -> 'students')) from pp1_requests
  where data ->> 'src' = 'link' and data ->> 'no' = upper(btrim(p_no)) and data ->> 'phone' = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') limit 1;
$$;

revoke all on function public.pp6_public_submit(jsonb) from public;
revoke all on function public.pp6_public_status(text, text) from public;
grant execute on function public.pp6_public_submit(jsonb) to anon, authenticated;
grant execute on function public.pp6_public_status(text, text) to anon, authenticated;
