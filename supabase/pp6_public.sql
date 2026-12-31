-- แบบคำร้องขอ ปพ.6 ออนไลน์ผ่านลิงก์ (pp6form.html) ไม่ต้องเข้าสู่ระบบ : รันหลัง pp1.sql (รันซ้ำได้)
-- ผู้กรอกส่งคำร้องและดูสถานะของคำร้องที่รู้ทั้งเลขคำร้องและเบอร์โทรได้เท่านั้น อ่านรายการอื่นไม่ได้
create or replace function public.pp6_public_submit(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  rid text := gen_random_uuid()::text;
  t timestamptz := now();
  v_name text := btrim(regexp_replace(left(coalesce(p ->> 'name', ''), 120), '\s+', ' ', 'g'));
  v_sid text := btrim(left(coalesce(p ->> 'sid', ''), 10));
  v_level text := coalesce(p ->> 'level', '');
  v_room text := btrim(left(coalesce(p ->> 'room', ''), 3));
  v_year text := coalesce(p ->> 'gradYear', '');
  v_term text := coalesce(p ->> 'term', '');
  v_phone text := regexp_replace(left(coalesce(p ->> 'phone', ''), 20), '\D', '', 'g');
  v_reason text := btrim(left(coalesce(p ->> 'reason', ''), 200));
  v_asker text := btrim(left(coalesce(p ->> 'asker', ''), 120));
  v_rel text := btrim(left(coalesce(p ->> 'relation', ''), 40));
  v_copies int;
  v_no text;
begin
  if length(v_name) < 4 or v_sid !~ '^\d{4,6}$' or v_level !~ '^ม\.[1-6]$' or v_room !~ '^\d{1,2}$'
     or v_year !~ '^25\d\d$' or v_term not in ('1', '2', 'ทั้งปี') or v_phone !~ '^0\d{8,9}$' or v_reason = ''
     or v_rel not in ('นักเรียน', 'บิดา/มารดา', 'ผู้ปกครอง', 'ผู้รับมอบอำนาจ') or (v_rel <> 'นักเรียน' and length(v_asker) < 4)
     or coalesce(p ->> 'copies', '') !~ '^[1-5]$' or coalesce(p ->> 'consent', '') <> 'true' then
    raise exception 'ข้อมูลไม่ครบหรือไม่ถูกต้อง';
  end if;
  v_copies := (p ->> 'copies')::int;
  -- กันส่งซ้ำและกันส่งถล่ม (นับทีละคำสั่ง)
  perform pg_advisory_xact_lock(hashtext('pp6_public_submit'));
  if exists (select 1 from pp1_requests where data ->> 'src' = 'link' and data ->> 'sid' = v_sid and data ->> 'level' = v_level
             and data ->> 'gradYear' = v_year and data ->> 'term' = v_term and updated_at > t - interval '10 minutes') then
    raise exception 'มีคำร้องของนักเรียนคนนี้เมื่อสักครู่แล้ว';
  end if;
  if (select count(*) from pp1_requests where data ->> 'src' = 'link' and (data ->> 'at')::timestamptz > t - interval '1 day') >= 300 then
    raise exception 'วันนี้มีคำร้องจำนวนมาก กรุณาส่งใหม่พรุ่งนี้หรือติดต่องานวัดผล';
  end if;
  v_no := 'ปพ6-' || (extract(year from t at time zone 'Asia/Bangkok')::int + 543) || '-' || upper(left(rid, 6));
  insert into pp1_requests (id, data) values (rid, jsonb_build_object(
    'id', rid, 'type', 'pp6', 'src', 'link', 'ext', true, 'kind', 'สูญหาย', 'step', 0, 'docs', '[]'::jsonb,
    'at', to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), 'no', v_no,
    'name', v_name, 'sid', v_sid, 'level', v_level, 'room', v_room, 'gradYear', v_year, 'term', v_term,
    'phone', v_phone, 'reason', v_reason, 'relation', v_rel, 'asker', case when v_rel = 'นักเรียน' then '' else v_asker end, 'copies', v_copies));
  return jsonb_build_object('no', v_no, 'at', t);
end $$;

create or replace function public.pp6_public_status(p_no text, p_phone text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('no', data ->> 'no', 'step', (data ->> 'step')::int, 'at', data ->> 'at') from pp1_requests
  where data ->> 'src' = 'link' and data ->> 'no' = upper(btrim(p_no)) and data ->> 'phone' = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') limit 1;
$$;

revoke all on function public.pp6_public_submit(jsonb) from public;
revoke all on function public.pp6_public_status(text, text) from public;
grant execute on function public.pp6_public_submit(jsonb) to anon, authenticated;
grant execute on function public.pp6_public_status(text, text) to anon, authenticated;
