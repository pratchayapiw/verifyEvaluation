/* งาน ปพ.1 กรณีชำรุด/สูญหาย (เฉพาะเจ้าหน้าที่) ต้องรัน supabase/pp1.sql ก่อนใช้ */
(() => {
  const STEPS = ['รับคำร้อง', 'ตรวจหลักฐานครบ', 'จัดทำ ปพ.1', 'ผอ.ลงนาม', 'ประทับตรา', 'ส่งมอบแล้ว'];
  const DOCS = {
    'สูญหาย': ['ใบแจ้งความ', 'รูปถ่าย', 'สำเนาบัตรประชาชน'],
    'ชำรุด': ['ปพ.1 ฉบับที่ชำรุด', 'รูปถ่าย', 'สำเนาบัตรประชาชน']
  };
  const P = { rows: null, msg: '', kind: 'สูญหาย', q: '', draft: {} };
  const must = r => { if (r.error) throw r.error; return r.data; };
  const fail = e => /pp1_/.test(e.message || '') ? 'ยังไม่ได้ตั้งค่าฐานข้อมูล ปพ.1 ให้รันไฟล์ supabase/pp1.sql ใน Supabase ก่อน' : 'ทำรายการไม่สำเร็จ: ' + (e.message || e);
  const docsOf = d => [...DOCS[d.kind], ...(d.proxy ? ['หนังสือมอบอำนาจ'] : [])];
  const complete = d => docsOf(d).every(x => d.docs.includes(x));

  async function load() {
    try { P.rows = must(await sb.from('pp1_requests').select('id,data').order('updated_at', { ascending: false }).limit(1000)).map(r => r.data); P.msg = ''; }
    catch (e) { P.rows = []; P.msg = fail(e); }
    if (U.view === 'pp1') render();
  }
  const save = async d => must(await sb.from('pp1_requests').upsert({ id: d.id, data: d, updated_at: new Date().toISOString() }));

  const field = (k, label, extra = '') => `<div><label for="pp1-${k}">${label}</label><input id="pp1-${k}" data-in="pp1f" data-f="${k}" value="${esc(P.draft[k])}" ${extra}></div>`;
  function view() {
    if (!CLOUD) return '<div class="card"><h2>ปพ.1</h2><p>ใช้ได้เมื่อเชื่อมต่อ Supabase เท่านั้น</p></div>';
    if (P.rows === null) { P.rows = []; P.msg = 'กำลังโหลด…'; load(); }
    const q = P.q.trim();
    const list = P.rows.filter(d => !q || [d.no, d.sid, d.name].join(' ').includes(q));
    return `<div class="card"><h2>รับคำร้อง ปพ.1 กรณีชำรุด / สูญหาย</h2>
      <form data-form="pp1new"><div class="grid g3">
        <div><label for="pp1-kind">กรณี</label><select id="pp1-kind" data-ch="pp1kind">${Object.keys(DOCS).map(k => `<option ${P.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
        ${field('name', 'ชื่อ-สกุลเจ้าของเอกสาร', 'required')}${field('sid', 'เลขประจำตัว (ถ้าทราบ)', 'inputmode="numeric"')}
        ${field('level', 'ระดับที่ขอ (ม.3 / ม.6)', 'required')}${field('gradYear', 'ปีการศึกษาที่จบ', 'inputmode="numeric"')}${field('phone', 'โทรศัพท์ติดต่อ', 'required')}
        ${field('proxy', 'ผู้ยื่นแทน (ถ้ามี)')}
      </div><p class="muted small">หลักฐานที่ต้องใช้ตรวจและติ๊กในตารางด้านล่าง</p>
      <button type="submit" class="btn btn-primary">บันทึกรับคำร้อง</button></form></div>
    <div class="card" style="margin-top:16px"><div class="between wrap"><h2 style="margin:0">ทะเบียนคำร้อง</h2>
      <label>ค้นหา <input data-ch="pp1q" value="${esc(P.q)}" placeholder="ชื่อ / เลขประจำตัว / เลขคำร้อง"></label></div>
      <p role="status">${esc(P.msg)}</p>
      ${list.map(d => `<div style="border-top:1px solid var(--line);padding:12px 0">
        <b>${esc(d.no)} · ${esc(d.name)}</b> · ${esc(d.kind)} · ${esc(d.level)} · <span>${esc(STEPS[d.step])}</span>
        <div class="row" style="margin:6px 0">${docsOf(d).map(x => `<label><input type="checkbox" data-ch="pp1doc" data-id="${esc(d.id)}" data-doc="${esc(x)}" ${d.docs.includes(x) ? 'checked' : ''}> ${esc(x)}</label>`).join('')}</div>
        <div class="row">${d.step < STEPS.length - 1 ? `<button type="button" class="btn btn-primary sm" data-act="pp1next" data-id="${esc(d.id)}">ต่อไป: ${STEPS[d.step + 1]}</button>` : ''}
        <button type="button" class="btn btn-blue sm" data-act="pp1print" data-id="${esc(d.id)}">พิมพ์คำร้อง</button></div></div>`).join('') || '<p class="muted">ยังไม่มีรายการ</p>'}
    </div>`;
  }
  const find = id => P.rows.find(d => d.id === id);
  async function change(d, edit) {
    const next = { ...d, docs: [...d.docs] }; edit(next);
    try { await save(next); Object.assign(d, next); } catch (e) { toast(fail(e), 'err'); }
    render();
  }
  function print(d) {
    const w = window.open('', '_blank');
    if (!w) return toast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ ให้อนุญาตป๊อปอัป', 'err');
    const line = (a, b) => `<p><b>${a}</b> ${esc(b || '....................................')}</p>`;
    w.document.write(`<!doctype html><meta charset="utf-8"><title>คำร้อง ${esc(d.no)}</title>
      <style>body{font:16px/1.8 Sarabun,sans-serif;max-width:170mm;margin:15mm auto}h2{text-align:center}.sign{text-align:right;margin-top:40px}</style>
      <h2>คำร้องขอระเบียนแสดงผลการเรียน (ปพ.1) กรณี${esc(d.kind)}</h2>
      <p style="text-align:right">เลขคำร้อง ${esc(d.no)} วันที่ ${new Date(d.at).toLocaleDateString('th-TH', { dateStyle: 'long' })}</p>
      <p>เรียน ผู้อำนวยการโรงเรียนวรราชาทินัดดามาตุวิทยา</p>
      ${line('ชื่อ-สกุล', d.name)}${line('เลขประจำตัว', d.sid)}${line('ระดับชั้น', d.level)}${line('ปีการศึกษาที่จบ', d.gradYear)}${line('โทรศัพท์', d.phone)}${d.proxy ? line('ผู้ยื่นแทน', d.proxy) : ''}
      <p>มีความประสงค์ขอ ปพ.1 เนื่องจากฉบับเดิม${esc(d.kind)} พร้อมแนบหลักฐาน ได้แก่ ${docsOf(d).map(esc).join(', ')}</p>
      <p class="sign">ลงชื่อ ........................................ ผู้ยื่นคำร้อง<br>ลงชื่อ ........................................ เจ้าหน้าที่ผู้รับคำร้อง</p>`);
    w.document.close(); w.focus(); w.print();
  }

  VIEWS.splice(VIEWS.findIndex(v => v[0] === 'grads'), 0, ['pp1', '📄 ปพ.1 ชำรุด/สูญหาย']);
  VIEW_FN.pp1 = view;
  IN.pp1f = e => { P.draft[e.dataset.f] = e.value; };
  CH.pp1kind = e => { P.kind = e.value; };
  CH.pp1q = e => { P.q = e.value; render(); };
  CH.pp1doc = e => change(find(e.dataset.id), d => { d.docs = d.docs.filter(x => x !== e.dataset.doc); if (e.checked) d.docs.push(e.dataset.doc); });
  ACT.pp1next = b => {
    const d = find(b.dataset.id);
    if (!complete(d)) return toast('หลักฐานยังไม่ครบ', 'err');
    change(d, n => { n.step++; });
  };
  ACT.pp1print = b => print(find(b.dataset.id));
  FORMS.pp1new = async () => {
    const t = Object.fromEntries(Object.entries(P.draft).map(([k, v]) => [k, String(v).trim()]));
    if (!t.name || !t.level || !t.phone) return toast('กรอกชื่อ ระดับ และโทรศัพท์', 'err');
    const now = new Date(), id = crypto.randomUUID();
    const d = { ...t, id, kind: P.kind, step: 0, docs: [], at: now.toISOString(), no: `ปพ1-${now.getFullYear() + 543}-${id.slice(0, 6).toUpperCase()}` };
    try { await save(d); P.rows.unshift(d); P.draft = {}; toast('บันทึกคำร้อง ' + d.no); } catch (e) { toast(fail(e), 'err'); }
    render();
  };
  if (location.hash === '#pp1') U.view = 'pp1';
})();
