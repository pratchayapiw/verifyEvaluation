/* รายชื่อนักเรียนปัจจุบันรายปี (ตาราง pp6_roster) นำเข้าจาก Excel ใช้กับแบบคำร้อง ปพ.6 ออนไลน์: ค้นเลขประจำตัวแล้วขึ้นชั้น ปี และภาคเรียน */
(() => {
  const thisYear = () => { const d = new Date(); return d.getFullYear() + 543 - (d.getMonth() < 4 ? 1 : 0); };
  const R = { year: String(thisYear()), count: null, left: [], mv: '', log: '', busy: false };
  const iso = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
  const must = r => { if (r.error) throw r.error; return r.data; };
  const fail = e => /pp6_roster/.test(e.message || '') ? 'ยังไม่ได้ตั้งค่าฐานข้อมูล ให้รันไฟล์ supabase/pp6_public.sql ใน Supabase ก่อน' : e.message || String(e);
  const flat = s => thaiDigits(s).replace(/\s+/g, ' ').trim();
  async function load() {
    R.count = {};
    try {
      for (let y = thisYear(); y > thisYear() - 6; y--) { const { count, error } = await sb.from('pp6_roster').select('sid', { count: 'exact', head: true }).eq('year', String(y)); if (error) throw error; if (count) R.count[y] = count; }
      R.left = must(await sb.from('pp6_roster').select('sid,name,room,year,left_at').not('left_at', 'is', null).order('left_at', { ascending: false }).limit(300));
    } catch (e) { R.log = fail(e); }
    if (U.view === 'pp6') render();
  }
  function view() {
    if (R.count === null) load();
    const ys = Object.keys(R.count || {}).sort().reverse(), now = String(thisYear());
    return `<div class="card" style="margin-top:16px"><h2>รายชื่อนักเรียนสำหรับแบบคำร้อง ปพ.6 ออนไลน์</h2>
      <p class="muted small">รายชื่อนี้มาจากไฟล์ ปพ.6 ที่นำเข้า ขอ ปพ.6 ได้เฉพาะผู้ที่อยู่ในรายชื่อปีการศึกษาปัจจุบัน (${now}) และนับย้อนหลังไป 3 ปี (${now - 2}–${now}) และปรากฏเฉพาะภาคเรียนที่มีข้อมูล ปพ.6</p>
      <p class="muted small">ผู้ที่ย้ายสถานศึกษาหรือสำเร็จการศึกษาแล้ว ขอ พิมพ์ และดาวน์โหลดไม่ได้ ระบบจะแสดงสถานะและวันที่แทน วันที่สำเร็จการศึกษาใช้จากฐานข้อมูลผู้สำเร็จการศึกษา</p>
      ${ys.length ? `<p>${ys.map(y => `<span class="badge ${y === now ? 'ok' : 'info'}">ปี ${y}: ${R.count[y].toLocaleString('th-TH')} คน</span>`).join(' ')}</p>` : ''}
      ${R.count && !R.count[now] ? `<p class="notice warn">ยังไม่มีรายชื่อนักเรียนปีการศึกษา ${now} แบบคำร้องออนไลน์จึงยังใช้ไม่ได้ ให้นำเข้าไฟล์ ปพ.6 ก่อน</p>` : ''}
      <details data-keep="p6mv" ${R.mv ? 'open' : ''}><summary>บันทึกนักเรียนย้ายสถานศึกษา (${(R.left || []).length} คน)</summary>
      <form data-form="p6left"><div class="row"><label>เลขประจำตัว <input name="sid" size="8" inputmode="numeric" maxlength="6" required></label>
      <label>ย้าย ณ วันที่ <input name="date" type="date" max="${iso()}" value="${iso()}" required></label><button type="submit" class="btn btn-primary sm">บันทึกการย้าย</button></div></form>
      <p role="status">${esc(R.mv)}</p>
      ${(R.left || []).length ? `<div class="tablewrap"><table><thead><tr><th>เลขประจำตัว</th><th>ชื่อ-สกุล</th><th>ชั้นล่าสุด</th><th>ย้าย ณ วันที่</th><th></th></tr></thead><tbody>${R.left.map(s => `<tr><td>${esc(s.sid)}</td><td>${esc(s.name)}</td><td>${esc(s.room)} (${esc(s.year)})</td><td>${esc(new Date(s.left_at + 'T12:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }))}</td><td><button type="button" class="btn btn-outline sm" data-act="p6back" data-sid="${esc(s.sid)}">ยกเลิกการย้าย</button></td></tr>`).join('')}</tbody></table></div>` : ''}</details>
      <details data-keep="p6r" ${R.log ? 'open' : ''}><summary>ปรับรายชื่อด้วย Excel (ถ้ามีนักเรียนย้ายเข้า/ออกหลังพิมพ์ ปพ.6)</summary>
      <div class="row"><label>ปีการศึกษาของไฟล์ <input size="6" inputmode="numeric" maxlength="4" data-in="p6ryear" value="${esc(R.year)}"></label>
      <button type="button" class="btn btn-outline sm" data-act="p6rtpl">ดาวน์โหลดแบบไฟล์ Excel</button></div>
      <p style="margin-top:10px"><label>ไฟล์รายชื่อ (Excel/CSV หลายไฟล์ได้ มีคอลัมน์ เลขประจำตัว ชื่อ-สกุล และชั้น/ห้อง)<br><input type="file" accept=".xlsx,.xls,.csv" multiple data-ch="p6rfile" ${R.busy ? 'disabled' : ''}></label></p>
      <p role="status">${esc(R.log)}</p></details></div>`;
  }
  const classOf = t => { const m = flat(t).match(/([1-6])\s*[\/\-.]\s*(\d{1,2})(?!\d)/); return m ? `ม.${m[1]}/${+m[2]}` : ''; };
  /* อ่านทุกแผ่นงาน: ชั้น/ห้องจากคอลัมน์ ถ้าไม่มีใช้ชื่อแผ่นงานหรือข้อความเหนือหัวตาราง */
  function read(wb) {
    const out = new Map(), bad = [];
    wb.SheetNames.forEach(n => {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' });
      const h = rows.findIndex(r => r.some(c => /เลขประจำตัว(?!ประชาชน|.*ประชาชน)|รหัสนักเรียน|รหัสประจำตัว|เลขนักเรียน/.test(c))); if (h < 0) return;
      const head = rows[h].map(c => String(c).replace(/\s+/g, '')), col = re => head.findIndex(c => re.test(c));
      const iSid = col(/เลขประจำตัว(?!.*ประชาชน)|รหัสนักเรียน|รหัสประจำตัว(?!.*ประชาชน)|เลขนักเรียน/), iFull = col(/ชื่อ.*สกุล/), iPre = col(/คำนำหน้า/), iF = col(/^ชื่อ(ตัว|จริง)?$/), iL = col(/^(ชื่อ)?(นาม)?สกุล$/);
      const iCls = col(/^(ระดับ)?ชั้น/), iRoom = head.findIndex((c, i) => i !== iCls && /^(ห้อง|ห้องที่|กลุ่ม)$/.test(c)), above = classOf(n.replace(/^\D*?(?=[1-6]\D)/, '')) || classOf((rows.slice(0, h).flat().join(' ').match(/(?:ม\.?|มัธยมศึกษาปีที่)\s*[1-6]\s*\/\s*\d{1,2}/) || [''])[0]);
      rows.slice(h + 1).forEach(r => {
        const id = flat(r[iSid]); if (!/^\d{3,6}$/.test(id)) return;
        const sid = id.padStart(5, '0'); let name = flat(iFull >= 0 && iFull !== iF ? `${iPre >= 0 && !flat(r[iFull]).startsWith(flat(r[iPre])) ? r[iPre] : ''}${r[iFull]}` + (iL >= 0 && iL !== iFull ? ' ' + r[iL] : '') : `${iPre >= 0 ? r[iPre] : ''}${r[iF] ?? ''} ${iL >= 0 ? r[iL] : ''}`);
        /* หัวตาราง "ชื่อ-สกุล" ที่ผสานเซลล์: ชื่อและนามสกุลแยกอยู่คอลัมน์ถัดไปที่ไม่มีหัว */
        for (let j = iFull + 1; iFull >= 0 && iL < 0 && j < iFull + 3 && !head[j] && flat(r[j]) && !/\d/.test(flat(r[j])); j++) name += (/^(เด็กหญิง|เด็กชาย|นางสาว|นาย|นาง|ด\.ญ\.|ด\.ช\.|น\.ส\.)$/.test(name) ? '' : ' ') + flat(r[j]);
        const c = iCls >= 0 ? flat(r[iCls]) : '', lv = (c.match(/[1-6]/) || [])[0], rm = iRoom >= 0 ? (flat(r[iRoom]).match(/\d{1,2}$/) || [])[0] : '';
        const room = classOf(c) || (iRoom >= 0 && classOf(r[iRoom])) || (lv && rm ? `ม.${lv}/${+rm}` : '') || above;
        if (name.split(' ').length < 2 || !room) return bad.push(sid);
        out.set(sid, { sid, name, room });
      });
    });
    return { list: [...out.values()], bad };
  }
  async function take(files) {
    const year = flat(R.year);
    if (!/^25\d\d$/.test(year) || +year > thisYear() + 1) return toast('กรอกปีการศึกษาของไฟล์ให้ถูกต้องก่อน', 'err');
    R.busy = true; R.log = 'กำลังนำเข้า…'; render();
    try {
      const all = new Map(), bad = [];
      for (const f of files) { const x = read(XLSX.read(await f.arrayBuffer(), { type: 'array', codepage: 65001 })); x.list.forEach(s => all.set(s.sid, s)); bad.push(...x.bad); }
      if (!all.size) throw new Error('ไม่พบรายชื่อที่มีครบทั้งเลขประจำตัว ชื่อ-สกุล และชั้น/ห้อง' + (bad.length ? ` (ข้อมูลไม่ครบ ${bad.length} แถว)` : ''));
      const at = new Date().toISOString(), list = [...all.values()].map(s => ({ ...s, year, updated_at: at })), rooms = [...new Set(list.map(s => s.room))];
      for (let i = 0; i < list.length; i += 500) must(await sb.from('pp6_roster').upsert(list.slice(i, i + 500)));
      /* ห้องที่อยู่ในไฟล์ใช้รายชื่อล่าสุดเท่านั้น คนที่ไม่อยู่ในไฟล์แล้วเอาออก ยกเว้นผู้ที่บันทึกการย้ายไว้ */
      const gone = must(await sb.from('pp6_roster').delete().eq('year', year).in('room', rooms).is('left_at', null).lt('updated_at', at).select('sid'));
      R.log = `นำเข้าปีการศึกษา ${year} แล้ว ${list.length} คน ${rooms.length} ห้อง` + (gone.length ? ` · เอาผู้ที่ไม่อยู่ในไฟล์ออก ${gone.length} คน` : '') + (bad.length ? ` · ข้อมูลไม่ครบ ไม่ได้นำเข้า ${bad.length} คน: ${bad.slice(0, 10).join(', ')}${bad.length > 10 ? '…' : ''}` : '');
      toast(R.log, bad.length ? 'err' : 'ok');
    } catch (e) { R.log = 'นำเข้าไม่สำเร็จ: ' + fail(e); toast(R.log, 'err'); }
    R.busy = false; const keep = R.log; await load(); R.log = keep; render();
  }
  async function setLeft(sid, date) {
    try { const name = must(await sb.rpc('pp6_set_left', { p_sid: sid, p_date: date })); R.mv = date ? `บันทึกแล้ว: ${sid} ${name}` : `ยกเลิกการย้ายแล้ว: ${sid} ${name}`; toast(R.mv, 'ok'); await load(); }
    catch (e) { R.mv = 'ไม่สำเร็จ: ' + fail(e); toast(R.mv, 'err'); render(); }
  }
  FORMS.p6left = f => { const sid = flat(f.elements.sid.value), date = f.elements.date.value; if (!/^\d{4,6}$/.test(sid) || !date) return toast('กรอกเลขประจำตัว 4–6 หลักและวันที่ย้าย', 'err'); return setLeft(sid, date); };
  ACT.p6back = b => setLeft(b.dataset.sid, null);
  IN.p6ryear = e => { R.year = e.value; };
  CH.p6rfile = e => { if (e.files.length) take([...e.files]); };
  ACT.p6rtpl = () => {
    const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet([['เลขประจำตัว', 'ชื่อ-สกุล', 'ชั้น/ห้อง'], ['01234', 'เด็กหญิงตัวอย่าง นามสกุล', 'ม.2/8']]); ws['!cols'] = [{ wch: 14 }, { wch: 32 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, ws, 'รายชื่อ');
    saveFile(new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'แบบรายชื่อนักเรียน.xlsx');
  };
  window.PP6Roster = { view, read, refresh: () => { R.count = null; } };
})();
