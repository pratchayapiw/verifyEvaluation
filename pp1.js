/* งาน ปพ.1 กรณีชำรุด/สูญหาย (เฉพาะเจ้าหน้าที่) ต้องรัน supabase/pp1.sql ก่อนใช้ */
(() => {
  /* สถานะคำร้อง ปพ.1 (ตั้งแต่ Ver.70 มี 4 สถานะ คำร้องเก่าแบบ 7 ขั้นแปลงให้ตอนอ่าน) */
  const STEPS = ['รอดำเนินการ', 'เจ้าหน้าที่ตอบรับคำขอแล้ว', 'อยู่ระหว่างเสนอลงนาม', 'ทำเสร็จแล้ว'];
  const FLOW = 2, OLD = [0, 1, 2, 2, 2, 3, 3], DONE = STEPS.length - 1;
  const CHECKED = 1;
  const DOCS = {
    'สูญหาย': ['ใบแจ้งความ', 'รูปถ่าย', 'สำเนาบัตรประชาชน'],
    'ชำรุด': ['ปพ.1 ฉบับที่ชำรุด', 'รูปถ่าย', 'สำเนาบัตรประชาชน']
  };
  const STEPS6 = ['รับคำร้อง', 'จัดทำ ปพ.6', 'ผอ.ลงนาม', 'ประทับตรา', 'ส่งมอบแล้ว'];
  const steps = d => d.type === 'pp6' ? STEPS6 : STEPS;
  /* ข้อมูลจากผู้ใช้ภายนอกเชื่อถือไม่ได้ จัดรูปแบบก่อนแสดงผล */
  const clean = r => {
    const d = { ...r.data, id: r.id, type: r.data.type === 'pp6' ? 'pp6' : 'pp1' };
    d.kind = DOCS[d.kind] ? d.kind : 'สูญหาย';
    d.docs = Array.isArray(d.docs) ? d.docs : [];
    d.step = Math.max(parseInt(d.step, 10) || 0, 0);
    if (d.type === 'pp1' && d.flow !== FLOW) { d.step = OLD[d.step] ?? DONE; d.flow = FLOW; }
    d.step = Math.min(d.step, steps(d).length - 1);
    return d;
  };
  const E = { uid: null, rows: null, msg: '', draft: {} };
  const P = { rows: null, msg: '', kind: 'สูญหาย', q: '', draft: {}, month: '' };
  const must = r => { if (r.error) throw r.error; return r.data; };
  const fail = e => /pp1_/.test(e.message || '') ? 'ยังไม่ได้ตั้งค่าฐานข้อมูล ปพ.1 ให้รันไฟล์ supabase/pp1.sql ใน Supabase ก่อน' : 'ทำรายการไม่สำเร็จ: ' + (e.message || e);
  const docsOf = d => [...DOCS[d.kind], ...(/[^\s\-–—.]/.test(d.proxy || '') ? ['หนังสือมอบอำนาจ'] : [])];
  /* พิมพ์ฉบับแทนได้เมื่อตรวจหลักฐานครบ แล้วนำไปลงนามจริงบนกระดาษ */
  const canPrint = d => d.step >= CHECKED && complete(d);
  const complete = d => docsOf(d).every(x => d.docs.includes(x));

  async function load() {
    try { const q = () => sb.from('pp1_requests').select('id,data');
      const [own, wait, done] = await Promise.all([q().is('data->>src', null).order('updated_at', { ascending: false }).limit(1000),
        q().eq('data->>src', 'link').in('data->>step', ['0', '1', '2', '3']).order('data->>at', { ascending: true }).limit(1000),
        q().eq('data->>src', 'link').eq('data->>step', '4').order('updated_at', { ascending: false }).limit(200)]);
      P.rows = [own, wait, done].flatMap(must).map(clean); P.msg = ''; await PPLink.loadFiles(requests()); }
    catch (e) { P.rows = []; P.msg = fail(e); }
    if (U.view === 'pp1' || U.view === 'pp6') render();
  }
  const save = async d => must(await sb.from('pp1_requests').upsert({ id: d.id, data: d, updated_at: new Date().toISOString() }));

  /* ประวัติคำร้อง: เก็บวันเวลาและผู้บันทึกทุกขั้นไว้ในคำร้อง (data.log) ลำดับที่นับตามเวลามายื่นในแต่ละปี พ.ศ. */
  const stamp = act => ({ at: new Date().toISOString(), by: U.me?.email || '', act });
  const thTime = iso => new Date(iso).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' น.';
  const byTime = (a, b) => String(a.at).localeCompare(String(b.at));
  const monthOf = d => { const t = new Date(d.at); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`; };
  const requests = () => (P.rows || []).filter(d => d.type !== 'pp6').sort(byTime);
  const queue = () => { const n = {}, m = new Map(); requests().forEach(d => { const y = new Date(d.at).getFullYear() + 543; n[y] = (n[y] || 0) + 1; m.set(d.id, `${n[y]}/${y}`); }); return m; };
  const history = d => d.log?.length ? d.log : [{ at: d.at, by: '', act: 'รับคำร้อง' }];
  const HEAD = ['ลำดับที่', 'วันเวลาที่ยื่น', 'เลขคำร้อง', 'ชื่อ-สกุลเจ้าของเอกสาร', 'เลขประจำตัว', 'ระดับ/ปีที่จบ', 'กรณี', 'ผู้ยื่นแทน', 'ชุดที่/เลขที่ ปพ.1', 'วันที่ออกฉบับแทน', 'สถานะ', 'ผู้บันทึก'];
  const ledgerRows = () => { const no = queue(); return requests().filter(d => !P.month || monthOf(d) === P.month).map(d => [no.get(d.id), thTime(d.at), d.no, d.name, d.sid || '-', `${d.level} / ${d.gradYear || '-'}`, d.kind, d.proxy || '-', d.printed ? `${d.printed.set} / ${d.printed.no}` : '-', d.printed ? d.printed.date : '-', STEPS[d.step], history(d)[0].by || '-']); };
  const ledgerTitle = () => 'บัญชีคำร้องขอ ปพ.1 กรณีชำรุด/สูญหาย' + (P.month ? ' เดือน' + new Date(P.month + '-15T12:00:00').toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }) : '');
  function ledgerView() {
    const months = [...new Set(requests().map(monthOf))].reverse(), rows = ledgerRows();
    return `<details class="card" style="margin-top:16px" data-keep="ledger" ${P.month || P.book ? 'open' : ''}><summary><b>📒 ประวัติคำร้อง: ใครมายื่นวันและเวลาไหน (กดเพื่อเปิด)</b></summary>
      <div class="row" style="margin:10px 0"><label>เดือน <select data-ch="pp1month"><option value="">ทั้งหมด</option>${months.map(m => `<option value="${m}" ${P.month === m ? 'selected' : ''}>${new Date(m + '-15T12:00:00').toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}</option>`).join('')}</select></label>
      <button type="button" class="btn btn-blue sm" data-act="pp1book">พิมพ์บัญชี (PDF)</button><button type="button" class="btn sm" data-act="pp1xlsx">ดาวน์โหลด Excel</button></div>
      <div class="tablewrap"><table><thead><tr>${HEAD.map(h => `<th${h === 'สถานะ' || h === 'ผู้บันทึก' ? ' style="min-width:170px"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${HEAD.length}">ยังไม่มีคำร้อง</td></tr>`}</tbody></table></div></details>`;
  }

  const field = (k, label, extra = '') => `<div><label for="pp1-${k}">${label}</label><input id="pp1-${k}" data-in="pp1f" data-f="${k}" value="${esc(P.draft[k])}" ${extra}></div>`;
  /* หมายเหตุในแบบคำร้อง: ระบบกรอกครั้งที่ วันที่ และเวลาให้ เจ้าหน้าที่แก้ภายหลังได้ */
  const mine = d => PPLink.noteOf(requests(), d);
  const p2 = n => String(n).padStart(2, '0');
  /* วันที่และเวลาออกใบ ปพ.1: ใช้ชุดเดียวกันทั้งในหมายเหตุ แบบคำร้อง และวันที่บน ปพ.1 */
  const again = d => {
    const x = mine(d), t = new Date(x.at), id = esc(d.id), f = (k, label, type, v, w) => `<label class="small">${label} <input type="${type}" name="${k}" value="${v}" ${type === 'number' ? 'min="1" max="99"' : ''} required style="width:${w}"></label>`;
    return `<div style="border:1px solid var(--line);border-radius:var(--r);padding:8px 12px;margin:8px 0"><p style="margin:0 0 6px"><b>หมายเหตุ</b> ${esc(PPLink.noteLine(x))}${x.edited ? ' <span class="badge info">แก้ไขเอง</span>' : ''}</p>
      ${P.edit === d.id ? `<form data-form="pp1when" data-id="${id}"><div class="row">${f('n', 'ครั้งที่', 'number', x.n, '5em')}${f('date', 'วันที่', 'date', WorkDay.iso(t), '10.5em')}${f('time', 'เวลา', 'time', `${p2(t.getHours())}:${p2(t.getMinutes())}`, '9.5em')}</div>
        <div class="row" style="margin-top:8px"><button type="submit" class="btn btn-primary sm">บันทึก</button>${x.edited ? `<button type="button" class="btn btn-outline sm" data-act="pp1auto" data-id="${id}">ใช้ค่าอัตโนมัติ</button>` : ''}<button type="button" class="btn btn-outline sm" data-act="pp1edit" data-id="">ยกเลิก</button></div></form>`
      : `<button type="button" class="btn btn-outline sm" data-act="pp1edit" data-id="${id}">✏️ แก้ไขวันที่ เวลา ออกใบ ปพ.1</button>`}</div>`;
  };
  /* เลขประจำตัวประชาชนและโทรศัพท์: บังคับกรอก คำร้องเก่าที่ยังไม่มีให้เติมที่นี่ */
  const whoView = d => {
    const m = PPId.miss(d), id = esc(d.id), cid = d.cid || PPId.fromDb(d);
    if (!m.length && P.who !== d.id) return `<p class="small" style="margin:4px 0">เลขประชาชน ${esc(maskCid(d.cid))} · โทร ${esc(d.phone)} <button type="button" class="btn btn-outline sm" data-act="pp1who" data-id="${id}">แก้ไข</button></p>`;
    return `<form data-form="pp1who" data-id="${id}" style="border:1px solid var(--line);border-radius:var(--r);padding:8px 12px;margin:8px 0">${m.length ? `<p class="small" style="margin:0 0 6px;color:var(--warn-fg)"><b>ต้องกรอก:</b> ${m.join(', ')}</p>` : ''}
      <div class="row"><label class="small">เลขประจำตัวประชาชน <input name="cid" required inputmode="numeric" maxlength="17" autocomplete="off" value="${esc(PPId.show(cid))}" style="width:12.5em"></label><label class="small">โทรศัพท์ <input name="phone" type="tel" required maxlength="14" value="${esc(PPId.phoneOk(d.phone) ? d.phone : '')}" style="width:9.5em"></label>
      <button type="submit" class="btn btn-primary sm">บันทึก</button>${m.length ? '' : '<button type="button" class="btn btn-outline sm" data-act="pp1who" data-id="">ยกเลิก</button>'}</div>${!d.cid && cid ? '<p class="muted small" style="margin:6px 0 0">เลขประจำตัวประชาชนเติมจากฐานข้อมูลผู้จบ ตรวจกับบัตรก่อนบันทึก</p>' : ''}</form>`;
  };
  function view() {
    if (!CLOUD) return '<div class="card"><h2>ปพ.1</h2><p>ใช้ได้เมื่อเชื่อมต่อ Supabase เท่านั้น</p></div>';
    if (P.rows === null) { P.rows = []; P.msg = 'กำลังโหลด…'; load(); }
    const q = P.q.trim();
    const no = queue(), list = requests().filter(d => !q || [d.no, d.sid, d.name].join(' ').includes(q)), at = n => list.filter(d => d.step === n);
    /* เสร็จแล้วเรียงล่าสุดก่อน นอกนั้นเรียงผู้มายื่นก่อน */
    const last = d => history(d)[history(d).length - 1].at, done = at(DONE).sort((a, b) => String(last(b)).localeCompare(String(last(a))));
    const card = d => {
      const id = esc(d.id), miss = docsOf(d).filter(x => !d.docs.includes(x));
      return `<div class="pp1req" style="border-top:1px solid var(--line);padding:12px 0">
        <b>ลำดับที่ ${no.get(d.id)} · ${esc(d.name)}</b> · ยื่น ${thTime(d.at)}<br>${esc(d.no)} · ${esc(d.kind)} · ${esc(d.level)}${PPLink.checkHTML(d)}${whoView(d)}${again(d)}
        <div class="row" style="margin:6px 0">${docsOf(d).map(x => `<label><input type="checkbox" data-ch="pp1doc" data-id="${id}" data-doc="${esc(x)}" ${d.docs.includes(x) ? 'checked' : ''}> ${esc(x)}</label>`).join('')}</div>
        ${miss.length && d.step < DONE ? `<p class="small" style="margin:0 0 6px;color:var(--warn-fg)">หลักฐานยังขาด: ${miss.map(esc).join(', ')}</p>` : ''}
        <div class="row"><label class="small">สถานะ <select data-ch="pp1step" data-id="${id}">${STEPS.map((t, n) => `<option value="${n}" ${n === d.step ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${d.step < DONE ? `<button type="button" class="btn btn-primary sm" data-act="pp1next" data-id="${id}">${['ตอบรับคำขอ', 'เสนอลงนาม', 'ทำเสร็จแล้ว'][d.step]}</button>` : ''}
        <button type="button" class="btn btn-blue sm" data-act="pp1print" data-id="${id}">พิมพ์แบบคำร้อง (PDF)</button></div>
        ${canPrint(d) ? `<div class="row" style="margin-top:6px"><button type="button" class="btn btn-green sm" data-act="pp1reissue" data-id="${id}">🖨️ พิมพ์ ปพ.1 แทนฉบับ${esc(d.kind)}</button><span class="small muted">ลงวันที่ ${thDate(WorkDay.iso(issueAt(d)))}</span></div>` : ''}
        <details class="small" style="margin-top:6px"><summary>ประวัติของคำร้องนี้ (${history(d).length})</summary><ul style="margin:4px 0 0">${history(d).map(h => `<li>${thTime(h.at)} · ${esc(h.act)}${h.by ? ' · ' + esc(h.by) : ''}</li>`).join('')}</ul></details></div>`;
    };
    const group = (n, rows, kind) => `<section style="margin-top:14px"><h3 style="margin:0 0 4px"><span class="badge ${kind}">${STEPS[n]}</span> ${rows.length} รายการ</h3>${rows.map(card).join('') || '<p class="muted small" style="margin:4px 0">ไม่มีรายการ</p>'}</section>`;
    return `<div class="card"><h2>รับคำร้องขอระเบียนแสดงผลการเรียน (ปพ.1) กรณีชำรุด / สูญหาย</h2><p class="muted small">เฉพาะนักเรียนที่จบแล้ว ระดับ ม.3 และ ม.6</p>
      <form data-form="pp1new"><div class="grid g3">
        <div><label for="pp1-kind">กรณี</label><select id="pp1-kind" data-ch="pp1kind">${Object.keys(DOCS).map(k => `<option ${P.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
        ${field('name', 'ชื่อ-สกุลเจ้าของเอกสาร', 'required')}${field('sid', 'เลขประจำตัว (ถ้าทราบ)', 'inputmode="numeric" data-ch="pp1fill"')}
        <div><label for="pp1-level">ระดับที่จบ</label><select id="pp1-level" data-in="pp1f" data-ch="pp1fill" data-f="level" required><option value="">เลือก</option>${['ม.3', 'ม.6'].map(l => `<option ${P.draft.level === l ? 'selected' : ''}>${l}</option>`).join('')}</select></div>${field('gradYear', 'ปีการศึกษาที่จบ', 'inputmode="numeric"')}${field('cid', 'เลขประจำตัวประชาชน 13 หลัก', 'required inputmode="numeric" maxlength="17" autocomplete="off"')}${field('phone', 'โทรศัพท์ติดต่อ', 'required type="tel" maxlength="14"')}
        ${field('proxy', 'ผู้ยื่นแทน (ถ้ามี)')}
      </div><p class="muted small">ช่องที่ไม่มีข้อมูลให้เว้นว่าง ระบบใส่ "-" ให้ในเอกสาร · หลักฐานที่ต้องใช้ตรวจและติ๊กในรายการด้านล่าง</p>
      <button type="submit" class="btn btn-primary">บันทึกรับคำร้อง</button> <button type="button" class="btn btn-blue" data-act="pp1blank">พิมพ์แบบคำร้องเปล่า (PDF)</button></form></div>
    <div class="card" style="margin-top:16px"><div class="between wrap"><h2 style="margin:0">1. คำร้องที่ยังไม่ทำ (${at(0).length})</h2>
      <label>ค้นหาคำร้อง <input data-ch="pp1q" value="${esc(P.q)}" placeholder="ชื่อ / เลขประจำตัว / เลขคำร้อง"></label></div>
      <p class="muted small" style="margin:4px 0">เรียงจากเก่าสุดไปล่าสุด</p>${WorkDay.why(new Date()) ? `<p class="notice warn small" style="margin:6px 0">ขณะนี้${/^นอก/.test(WorkDay.why(new Date())) ? '' : 'เป็น'}${esc(WorkDay.why(new Date()))} ไม่ออก ปพ. วันที่ในเอกสารจะใช้วันทำการถัดไป คือ ${thDate(WorkDay.iso(WorkDay.next(new Date())))}</p>` : ''}<p role="status" style="margin:0">${esc(P.msg)}</p>
      ${at(0).map(card).join('') || `<p class="muted">${q ? 'ไม่พบคำร้องที่ตรงกับคำค้น' : 'ไม่มีคำร้องค้าง'}</p>`}</div>
    <div class="card" style="margin-top:16px"><h2 style="margin:0">2. คำร้องที่อัปเดตสถานะแล้ว (${list.length - at(0).length})</h2>
      ${group(1, at(1), 'info')}${group(2, at(2), 'warn')}
      <details data-keep="pp1done" style="margin-top:14px" ${P.doneOpen || q && done.length ? 'open' : ''}><summary><b><span class="badge ok">${STEPS[DONE]}</span> ${done.length} รายการ (กดเพื่อเปิด)</b></summary>${done.map(card).join('') || '<p class="muted small">ไม่มีรายการ</p>'}</details>
    </div>${ledgerView()}${workView()}`;
  }
  const PP6LINK = () => new URL('pp6form.html', location.href.split(/[?#]/)[0]).href;
  ACT.pp6copy = () => copyText(PP6LINK(), 'คัดลอกลิงก์แบบคำร้อง ปพ.6 แล้ว');
  ACT.pp6load = async () => { await load(); toast('โหลดคำร้องล่าสุดแล้ว'); };
  /* ปพ.6: รับคำร้องได้ไม่จำกัด แต่จัดทำได้วันละไม่เกิน MAX6 คน (นับจำนวนนักเรียน เรียงตามผู้ยื่นก่อน) */
  const MAX6 = 100;
  const kids = d => Array.isArray(d.students) && d.students.length ? d.students : [{ name: d.name, sid: d.sid, level: d.level, room: d.room }];
  const day = iso => new Date(iso).toLocaleDateString('en-CA');
  const made6 = () => (P.rows || []).filter(d => d.type === 'pp6' && d.madeAt && day(d.madeAt) === day(new Date())).reduce((n, d) => n + kids(d).length, 0);
  const needID = d => /ผู้ปกครอง|บิดา|มารดา|มอบอำนาจ/.test(d.relation || '');
  const pp6Row = d => { const L = kids(d); return `<div style="border-top:1px solid var(--line);padding:12px 0"><b>${esc(d.no)} · ${L.length > 1 ? `นักเรียน ${L.length} คน` : esc(L[0].name)}</b> · โทร ${esc(d.phone)} · <span class="badge">${STEPS6[d.step]}</span>${needID(d) ? ' <span class="badge warn">ผู้ปกครอง/ผู้แทนยื่น: ตรวจบัตรก่อนมอบ</span>' : ''}
        <p class="muted small">ยื่น ${thTime(d.at)}${d.gradYear ? ` · ปีการศึกษา ${esc(d.gradYear)}` : ''}${d.term ? ` ${d.term === 'ทั้งปี' ? '' : 'ภาคเรียนที่ '}${esc(d.term)}` : ''}${d.copies ? ` · คนละ ${esc(d.copies)} ชุด` : ''}${d.relation ? ` · ผู้ยื่น: ${esc(d.asker || d.relation)}${d.asker ? ` (${esc(d.relation)})` : ''}` : ''}<br>เหตุผล: ${esc(d.reason)}</p>
        <details class="small" ${L.length <= 5 ? 'open' : ''}><summary>รายชื่อนักเรียน (${L.length})</summary><ol style="margin:4px 0 8px;padding-left:28px">${L.map(s => `<li>${esc(s.sid || '-')} · ${esc(s.name)} · ${esc(s.level)}${s.room ? '/' + esc(s.room) : ''}${s.picks ? `<br><span class="muted">ขอ: ${PP6.picks(s).map(esc).join(' · ')}</span>` : ''}</li>`).join('')}</ol></details>
        <div class="row">${d.step < STEPS6.length - 1 ? `<button type="button" class="btn btn-primary sm" data-act="pp6next" data-id="${esc(d.id)}">ต่อไป: ${STEPS6[d.step + 1]}</button>` : ''}
        <button type="button" class="btn btn-green sm" data-act="pp6doc" data-id="${esc(d.id)}">🖨️ พิมพ์ ปพ.6 ตามคำร้อง</button><button type="button" class="btn btn-outline sm" data-act="pp6files" data-id="${esc(d.id)}">ค้นไฟล์</button><button type="button" class="btn btn-blue sm" data-act="pp6form" data-id="${esc(d.id)}">พิมพ์แบบคำร้อง (PDF)</button></div></div>`; };
  const pp6List = () => {
    if (!CLOUD) return '';
    if (P.rows === null) { P.rows = []; load(); }
    const all = P.rows.filter(d => d.type === 'pp6').sort(byTime), wait = all.filter(d => d.step < STEPS6.length - 1), done = all.filter(d => d.step === STEPS6.length - 1).reverse(), used = made6(), queue6 = wait.filter(d => !d.step).reduce((n, d) => n + kids(d).length, 0);
    return `<div class="card" style="margin-top:16px"><h2>คำร้องขอ${PP6.FULL} ออนไลน์</h2>
      <div class="notice info" style="margin:0 0 12px"><b>ลิงก์แบบคำร้องสำหรับนักเรียน ผู้ปกครอง และครู</b> (ไม่ต้องเข้าสู่ระบบ)<br><a href="${PP6LINK()}" target="_blank" rel="noopener" style="overflow-wrap:anywhere">${PP6LINK()}</a><br><button type="button" class="btn btn-primary sm" style="margin-top:8px" data-act="pp6copy">คัดลอกลิงก์</button> <button type="button" class="btn btn-outline sm" style="margin-top:8px" data-act="pp6load">โหลดคำร้องล่าสุด</button></div>
      <p><b>วันนี้จัดทำแล้ว ${used} จาก ${MAX6} คน</b> · เหลือจัดทำได้ ${Math.max(0, MAX6 - used)} คน · รอจัดทำ ${queue6} คน</p><p role="status">${esc(P.msg)}</p>
      ${wait.map(pp6Row).join('') || '<p class="muted">ไม่มีคำร้องที่รอดำเนินการ</p>'}
      ${done.length ? `<details style="margin-top:12px"><summary><b>ส่งมอบแล้ว (${done.length})</b></summary>${done.map(pp6Row).join('')}</details>` : ''}</div>`;
  };
  ACT.pp6doc = async b => {
    const d = find(b.dataset.id), r = await PP6Files.print(kids(d), Math.min(Math.max(+d.copies || 1, 1), 5), 'ปพ.6 ' + d.no);
    if (r) await change(d, () => {}, `พิมพ์ ปพ.6 ${r.n} ฉบับ`);
  };
  ACT.pp6form = b => PPForm.six(find(b.dataset.id));
  /* ใส่เลขประจำตัวและปีของคำร้องลงช่องค้นหาไฟล์ ปพ.6 ให้ */
  ACT.pp6files = b => { const d = find(b.dataset.id); IN.pp6q({ value: kids(d).map(s => s.sid).filter(Boolean).join(', ') }); const ys = [...new Set(kids(d).flatMap(s => (s.picks || []).map(p => p.year)))]; IN.pp6year({ value: d.gradYear || (ys.length === 1 ? ys[0] : '') }); CH.pp6room({ value: '' }); FORMS.pp6search(); window.scrollTo(0, 0); };

  /* ---------- ผู้ใช้ภายนอก: ยื่นคำร้อง ปพ.6 และติดตามสถานะของตนเอง (ปพ.1 เจ้าหน้าที่รับคำร้องที่งานวัดผลเท่านั้น) ---------- */
  async function loadOwn(uid) {
    try { E.rows = must(await sb.from('pp1_requests').select('id,data').eq('owner', uid).order('updated_at', { ascending: false }).limit(200)).map(clean); E.msg = ''; }
    catch (e) { E.rows = []; E.msg = 'ระบบยังไม่เปิดรับคำร้องออนไลน์ กรุณาติดต่องานวัดผล'; }
    render();
  }
  const efield = (k, label, extra = '') => `<div><label for="ex-${k}">${label}</label><input id="ex-${k}" data-in="exf" data-f="${k}" maxlength="120" value="${esc(E.draft[k])}" ${extra}></div>`;
  function external() {
    const type = 'pp6';
    if (E.uid !== U.me.id) { Object.assign(E, { uid: U.me.id, rows: null, msg: '', draft: {} }); }
    if (E.rows === null) { E.rows = []; loadOwn(E.uid); }
    return `<div class="card"><h2>ยื่นคำร้องขอ${PP6.FULL}</h2>
      <form data-form="exnew" data-type="${type}"><div class="grid g3">
        
        ${efield('name', 'ชื่อ-สกุลเจ้าของเอกสาร', 'required')}${efield('sid', 'เลขประจำตัว (ถ้าทราบ)')}${efield('level', 'ระดับชั้น', 'required')}${efield('gradYear', 'ปีการศึกษา')}${efield('phone', 'โทรศัพท์ติดต่อ', 'required')}${efield('reason', 'เหตุผลที่ขอ', 'required')}
      </div><p class="muted small">กรณีขอ ปพ.1 ฉบับออกให้แทน (ชำรุด/สูญหาย) ติดต่อยื่นคำร้องพร้อมหลักฐานที่งานวัดผลโดยตรง</p>
      <button type="submit" class="btn btn-blue">ส่งคำร้อง</button></form></div>
    <div class="card" style="margin-top:16px"><h2>สถานะคำร้องของฉัน</h2><p role="status">${esc(E.msg)}</p>
      ${E.rows.filter(d => d.type === type).map(d => `<p><b>${esc(d.no)}</b> · ${esc(d.name)} · <span class="badge">${steps(d)[d.step]}</span></p>`).join('') || '<p class="muted">ยังไม่มีคำร้อง</p>'}</div>`;
  }
  const find = id => P.rows.find(d => d.id === id);
  async function change(d, edit, act) {
    const next = { ...d, docs: [...d.docs] }; edit(next);
    if (act) next.log = [...history(d), stamp(act)];
    try { await save(next); Object.keys(d).forEach(k => { if (!(k in next)) delete d[k]; }); Object.assign(d, next); } catch (e) { toast(fail(e), 'err'); }
    render();
  }
  /* วันเวลาออก ปพ.1 ฉบับแทน: เจ้าหน้าที่แก้ไว้ใช้ค่านั้น ไม่ได้แก้ใช้เวลาที่พิมพ์ · ไม่ออกในวันหยุดหรือนอกเวลาทำการ เลื่อนเป็นวันทำการถัดไป */
  const issueAt = d => WorkDay.next(new Date(d.note?.at || Date.now()));
  const thDate = iso => new Date(iso + 'T12:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
  /* บรรทัด "วันที่ ... เดือน ... พ.ศ. ..." ใต้ลายมือชื่อผู้อำนวยการ (ครึ่งขวาล่างของหน้าสุดท้าย) */
  const dateLine = ({ items, w, h }) => {
    const yr = items.filter(i => /^25\d\d$/.test(i.s) && i.x > w * 0.6 && i.y < h * 0.35).sort((a, b) => b.y - a.y)[0];
    if (!yr) return null;
    const day = items.filter(i => Math.abs(i.y - yr.y) < 2.5 && i.x > w * 0.6 && i.x < yr.x && /^\d{1,2}$/.test(i.s)).sort((a, b) => a.x - b.x)[0];
    return day ? { x: day.x, y: yr.y, x2: yr.x + yr.w, h: yr.h } : null;
  };
  /* ข้อความเป็นภาพ (ฟอนต์ไทยของเบราว์เซอร์) ขนาดพอดีความสูงที่ต้องการ */
  const textImage = async (pdf, text, px, color, bold) => {
    const font = `${bold ? 'bold ' : ''}${px}px Sarabun, "TH Sarabun New", sans-serif`;
    try { await document.fonts.load(font, text); } catch (e) { /* ใช้ฟอนต์สำรองของเครื่อง */ }
    const c = document.createElement('canvas'), g = c.getContext('2d');
    g.font = font; c.width = Math.ceil(g.measureText(text).width) + 8; c.height = Math.ceil(px * 1.5);
    g.font = font; g.fillStyle = color; g.textBaseline = 'alphabetic'; g.fillText(text, 4, Math.round(px * 1.1));
    return { img: await pdf.embedPng(c.toDataURL('image/png')), w: c.width, h: c.height, base: Math.round(px * 1.1) };
  };

  /* พิมพ์ ปพ.1 จากคลังไฟล์: เปลี่ยนวันที่ออกเป็นวันที่ทำฉบับแทน และพิมพ์ตราแดง "ออกให้แทนฉบับ..." ในช่องหมายเหตุ (ไม่สร้างลายเซ็นหรือตราโรงเรียน) */
  async function reissue(d) {
    if (!d.sid) return toast('คำร้องนี้ไม่มีเลขประจำตัว จึงค้นไฟล์ ปพ.1 ไม่ได้', 'err');
    const w = PPPrint.open(); if (!w) return;
    let sent = false;
    try {
      let rows = must(await sb.from('pp1_files').select('year,room,path,pp1_set,pp1_no,scan').eq('sid', d.sid).order('year', { ascending: false }));
      const level = (String(d.level).match(/[36]/) || [])[0];
      if (level) rows = rows.filter(r => r.room.startsWith('ม.' + level + '/'));
      if (rows.some(r => r.year === d.gradYear)) rows = rows.filter(r => r.year === d.gradYear);
      if (!rows.length) return toast('ไม่พบไฟล์ ปพ.1 ของเลขประจำตัวและระดับชั้นนี้ ให้นำเข้าไฟล์ก่อน', 'err');
      const f = rows[0];
      if (!f.pp1_set || !f.pp1_no) return toast('ไฟล์ ปพ.1 นี้ไม่มีชุดที่/เลขที่ ใช้ไม่ได้ ให้นำเข้าฉบับที่มีเลข ปพ.1', 'err');
      await PPLibs();
      const bytes = new Uint8Array(await must(await sb.storage.from('pp1').download(f.path)).arrayBuffer());
      const pdf = await PDFLib.PDFDocument.load(bytes), pages = pdf.getPages();
      const when = thDate(WorkDay.iso(issueAt(d)));
      /* 1) วันที่ออก: ปิดวันที่เดิมด้วยพื้นขาว แล้วพิมพ์วันที่ใหม่ตรงตำแหน่งเดิม */
      const filled = f.scan ? await PPScan.fill(pdf, f.scan, textImage, when, { registrar: signers().registrar?.name, director: S.settings.director }) : false;
      const src = await pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
      if (!f.scan && !PPText.pp1Summary(await PPText.pageItems(src, pages.length))) return toast('ไฟล์ ปพ.1 นี้ด้านหลังไม่มีหน่วยกิต/เกรดเฉลี่ย/วันอนุมัติจบ พิมพ์ฉบับแทนไม่ได้ ให้ส่งออกไฟล์ใหม่จากโปรแกรมแล้วนำเข้าอีกครั้ง', 'err');
      let line = null, at = pages.length - 1;
      for (; !f.scan && at >= 0 && !line; at--) line = dateLine(await PPText.pageItems(src, at + 1));
      if (line) {
        const pg = pages[at + 1], t = await textImage(pdf, when, 96, '#000'), sc = line.h * 0.75 / 96;
        pg.drawRectangle({ x: line.x - 2, y: line.y - line.h * 0.25, width: Math.max(line.x2 - line.x, t.w * sc) + 4, height: line.h * 1.1, color: PDFLib.rgb(1, 1, 1) });
        pg.drawImage(t.img, { x: line.x - 4 * sc, y: line.y - (t.h - t.base) * sc, width: t.w * sc, height: t.h * sc });
      }
      /* 2) ตราแดง "ออกให้แทนฉบับ..." ในช่องหมายเหตุหน้าสุดท้าย (หน้า 2) ข้อความคู่ฉบับเดิมในช่องยังอยู่ */
      const last = pages[pages.length - 1], { width, height } = last.getSize();
      const note = f.scan ? null : (await PPText.pageItems(src, pages.length)).items.find(i => i.x > width * 0.6 && i.y < height * 0.3 && i.s.startsWith('หมายเห'));
      const sm = 14 / 96, cx = width * 0.8, cy = note ? note.y - 36 : height * 0.14;
      /* สองบรรทัด กึ่งกลางช่อง ไม่มีกรอบ */
      for (const [n, text] of ['ออกให้แทน', `ฉบับ${d.kind}`].entries()) {
        const t = await textImage(pdf, text, 96, '#c00000', true);
        last.drawImage(t.img, { x: cx - t.w * sm / 2, y: cy + 5 - n * 17 - (t.h - t.base) * sm, width: t.w * sm, height: t.h * sm });
      }
      /* ไฟล์สแกนไม่มีข้อความคู่ฉบับ (คำสั่ง สพฐ. 5/2556) เติมท้ายช่องหมายเหตุ */
      if (f.scan) for (const [n, text] of ['เอกสารฉบับนี้เป็นเอกสารคู่ฉบับของเอกสารต้นฉบับ', `ชุดที่ ${f.pp1_set}  เลขที่ ${f.pp1_no}`].entries()) {
        const t = await textImage(pdf, text, 96, '#000'), s8 = 8 / 96;
        last.drawImage(t.img, { x: width * 0.655, y: height * 0.05 - n * 13 - (t.h - t.base) * s8, width: t.w * s8, height: t.h * s8 });
      }
      await PPPrint.fill(w, await pdf.save(), `ปพ.1 ฉบับแทน ${d.sid}`); sent = true;
      await change(d, n => { n.printed = { set: f.pp1_set, no: f.pp1_no, date: when, at: new Date().toISOString() }; }, `พิมพ์ ปพ.1 ฉบับแทน ชุดที่ ${f.pp1_set} เลขที่ ${f.pp1_no} ลงวันที่ ${when}`);
      toast(`ปพ.1 ชุดที่ ${f.pp1_set} เลขที่ ${f.pp1_no} · วันที่ออก ${when}` + (line || filled ? '' : ' (ไม่พบบรรทัดวันที่ในไฟล์ จึงไม่ได้เปลี่ยนวันที่)'), line || filled ? 'ok' : 'err');
    } catch (e) { toast(fail(e), 'err'); }
    finally { if (!sent) w.close(); }
  }

  VIEWS.splice(VIEWS.findIndex(v => v[0] === 'grads'), 0, ['pp1', '📄 ปพ.1 ชำรุด/สูญหาย']);
  const archiveView = PPArchive('pp1', 'ปพ.1');
  VIEW_FN.pp1 = () => (CLOUD ? `<div style="min-width:0;margin-bottom:16px">${archiveView('search')}</div>` : '') + view() + (CLOUD ? `<div style="min-width:0">${archiveView('import')}${PPScan.view()}</div>` : '');
  const pp6View = VIEW_FN.pp6;
  VIEW_FN.pp6 = () => pp6View() + (CLOUD ? PP6Roster.view() : '') + pp6List();
  ACT.pp6next = async b => {
    const id = b.dataset.id; let d = find(id);
    if (d.step === 0) {
      await load(); d = find(id); /* นับยอดล่าสุดจากเจ้าหน้าที่ทุกคน */
      if (!d || d.step) return;
      const n = kids(d).length, left = MAX6 - made6();
      if (n > left) return toast(left > 0 ? `วันนี้เหลือจัดทำได้ ${left} คน แต่คำร้องนี้มี ${n} คน ให้ทำวันถัดไป` : `วันนี้จัดทำครบ ${MAX6} คนแล้ว ให้ทำวันถัดไป`, 'err');
    }
    if (d.step === STEPS6.length - 2 && needID(d) && !armed(b, 'ตรวจบัตรแล้ว กดอีกครั้งเพื่อส่งมอบ')) return;
    await change(d, n => { n.step++; if (n.step === 1) n.madeAt = new Date().toISOString(); }, STEPS6[d.step + 1] + (d.step === STEPS6.length - 2 && needID(d) ? ' (ตรวจบัตรแล้ว)' : ''));
  };
  IN.exf = e => { E.draft[e.dataset.f] = e.value; };
  FORMS.exnew = async () => {
    const type = 'pp6';
    const t = Object.fromEntries(Object.entries(E.draft).map(([k, v]) => [k, String(v).trim()]));
    if (!t.name || !t.level || !t.phone || !t.reason) return toast('กรอกชื่อ ระดับชั้น โทรศัพท์ และเหตุผล', 'err');
    const now = new Date(), id = crypto.randomUUID();
    const d = { ...t, id, type, ext: true, kind: 'สูญหาย', step: 0, docs: [], at: now.toISOString(), no: `ปพ6-${now.getFullYear() + 543}-${id.slice(0, 6).toUpperCase()}` };
    try { must(await sb.from('pp1_requests').insert({ id, data: d, owner: U.me.id })); E.rows.unshift(d); E.draft = {}; toast('ส่งคำร้อง ' + d.no); }
    catch (e) { toast('ส่งคำร้องไม่สำเร็จ ระบบอาจยังไม่เปิดรับคำร้องออนไลน์', 'err'); }
    render();
  };
  window.PP = { external };
  IN.pp1f = e => { P.draft[e.dataset.f] = e.value; };
  /* กรอกเลขประจำตัวนักเรียนและระดับแล้ว เติมเลขประจำตัวประชาชนจากฐานข้อมูลผู้จบให้ */
  CH.pp1fill = e => { P.draft[e.dataset.f] = e.value; const c = PPId.fromDb(P.draft), i = document.getElementById('pp1-cid'); if (c && i && !i.value.trim()) i.value = P.draft.cid = PPId.show(c); };
  CH.pp1kind = e => { P.kind = e.value; };
  CH.pp1q = e => { P.q = e.value; render(); };
  CH.pp1doc = e => change(find(e.dataset.id), d => { d.docs = d.docs.filter(x => x !== e.dataset.doc); if (e.checked) d.docs.push(e.dataset.doc); }, (e.checked ? 'รับหลักฐาน: ' : 'ยกเลิกการติ๊กหลักฐาน: ') + e.dataset.doc);
  /* เปลี่ยนสถานะ: เสนอลงนามและเสร็จแล้วต้องมีหลักฐานครบ ย้อนกลับได้ */
  const setStep = (d, n) => {
    if (n === d.step) return;
    if (n >= 2 && PPId.miss(d).length) { toast('กรอก' + PPId.miss(d).join(' และ') + 'ก่อน', 'err'); return render(); }
    if (n >= 2 && !complete(d)) { toast('หลักฐานยังไม่ครบ', 'err'); return render(); }
    return change(d, x => { x.step = n; x.flow = FLOW; }, (n < d.step ? 'ย้อนสถานะเป็น ' : '') + STEPS[n]).then(() => { if (d.step === n) toast(`${d.name}: ${STEPS[n]}`); });
  };
  /* จำการเปิด/ปิดรายการที่ทำเสร็จแล้วเมื่อหน้าวาดใหม่ */
  document.addEventListener('toggle', e => { if (e.target.dataset?.keep === 'pp1done') P.doneOpen = e.target.open; }, true);
  ACT.pp1next = b => { const d = find(b.dataset.id); return setStep(d, d.step + 1); };
  CH.pp1step = e => setStep(find(e.dataset.id), +e.value);
  /* จากผลค้นหา: เติมข้อมูลลงแบบรับคำร้อง */
  ACT.pp1use = b => {
    const x = b.dataset;
    Object.assign(P.draft, { name: x.name, sid: x.sid, level: x.level, gradYear: x.year }); P.draft.cid = PPId.show(PPId.fromDb(P.draft));
    render(); document.getElementById('pp1-kind')?.scrollIntoView({ block: 'center' }); toast('เติมข้อมูลลงแบบรับคำร้องแล้ว เลือกกรณีและกรอกโทรศัพท์');
  };
  ACT.pp1who = b => { P.who = b.dataset.id || ''; render(); };
  FORMS.pp1who = f => {
    const d = find(f.dataset.id), t = { ...d, cid: PPId.norm(f.elements.cid.value), phone: digits(f.elements.phone.value) };
    if (!PPId.good(t)) return toast('เลขประจำตัวประชาชนไม่ถูกต้อง ตรวจให้ครบ 13 หลัก', 'err');
    if (!PPId.phoneOk(t.phone)) return toast('กรอกโทรศัพท์ 9–10 หลัก ขึ้นต้นด้วย 0', 'err');
    P.who = ''; return change(d, x => { x.cid = t.cid; x.phone = t.phone; }, 'บันทึกเลขประจำตัวประชาชนและโทรศัพท์');
  };
  ACT.pp1print = b => { const d = find(b.dataset.id), x = mine(d); if (PPId.miss(d).length) return toast('กรอก' + PPId.miss(d).join(' และ') + 'ก่อนพิมพ์แบบคำร้อง', 'err'); PPForm.print({ ...d, again: { n: x.n, at: x.at, line: PPLink.noteLine(x) } }); };
  ACT.pp1edit = b => { P.edit = b.dataset.id || ''; render(); };
  FORMS.pp1when = f => {
    const v = k => f.elements[k].value, n = parseInt(v('n'), 10), at = new Date(`${v('date')}T${v('time')}`);
    if (!(n >= 1 && n <= 99) || isNaN(at)) return toast('กรอกครั้งที่ วันที่ และเวลาให้ถูกต้อง', 'err');
    const off = WorkDay.why(at); if (off) return toast(`${thDate(WorkDay.iso(at))} ${off} ไม่ออก ปพ. ให้เลือกวันและเวลาทำการ`, 'err');
    P.edit = ''; change(find(f.dataset.id), x => { x.note = { n, at: at.toISOString() }; }, `แก้วันเวลาออก ปพ.1 ครั้งที่ ${n} ${thTime(at.toISOString())}`);
  };
  ACT.pp1auto = b => { P.edit = ''; change(find(b.dataset.id), x => { delete x.note; }, 'วันเวลาออก ปพ.1 ใช้ค่าอัตโนมัติ'); };
  ACT.pp1reissue = b => reissue(find(b.dataset.id));
  /* วันหยุดและเวลาทำการ */
  const workView = () => { const c = WorkDay.conf(), y = new Date().getFullYear(), list = [...WorkDay.year(y)].filter(([d]) => d.startsWith(y + '-')).sort();
    return `<details class="card" style="margin-top:16px" data-keep="work"><summary><b>📅 วันหยุดและเวลาทำการ (กดเพื่อเปิด)</b></summary><form data-form="pp1work">
      <p class="muted small">ไม่ออก ปพ.1 ในวันเสาร์ อาทิตย์ วันหยุดราชการ และนอกเวลาทำการ ระบบจะใช้วันทำการถัดไป</p>
      <div class="row"><label>เวลาเปิด <input type="time" name="open" value="${esc(c.open)}"></label><label>เวลาปิด <input type="time" name="close" value="${esc(c.close)}"></label></div>
      <p style="margin-top:10px"><label>วันพระใหญ่และวันหยุดพิเศษ (บรรทัดละ 1 วัน เช่น 20/5/2570 วันวิสาขบูชา)<br><textarea name="days" rows="6">${esc(WorkDay.text())}</textarea></label><span class="muted small">วันหยุดที่ตรงวันเดิมทุกปีและวันชดเชย ระบบคำนวณให้ ถ้าวันไหนโรงเรียนทำงาน ให้ใส่ชื่อว่า "ทำงาน"</span></p>
      <button type="submit" class="btn btn-primary">บันทึก</button></form>
      <p class="small" style="margin-top:10px"><b>วันหยุดปี ${y + 543} ที่ระบบใช้:</b> ${list.map(([d, n]) => `${new Date(d + 'T12:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} ${esc(n)}`).join(' · ')}</p></details>`; };
  FORMS.pp1work = f => {
    const v = n => f.elements[n].value, x = WorkDay.parse(v('days'));
    if (x.bad.length) return toast('อ่านวันที่ไม่ได้: ' + x.bad.join(', '), 'err');
    if (!v('open') || !v('close') || v('open') >= v('close')) return toast('เวลาเปิดต้องมาก่อนเวลาปิด', 'err');
    S.settings.work = { open: v('open'), close: v('close'), days: x.days }; window.save(); render(); toast('บันทึกวันหยุดและเวลาทำการแล้ว');
  };
  CH.pp1month = e => { P.month = e.value; P.book = true; render(); };
  ACT.pp1book = () => PPForm.ledger(ledgerTitle(), HEAD, ledgerRows());
  ACT.pp1xlsx = () => {
    const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet([HEAD, ...ledgerRows()]); ws['!cols'] = HEAD.map((h, i) => ({ wch: [9, 24, 20, 28, 12, 14, 9, 20, 18, 18, 26, 26][i] }));
    XLSX.utils.book_append_sheet(wb, ws, 'คำร้อง ปพ.1');
    saveFile(new Blob([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `บัญชีคำร้อง-ปพ1${P.month ? '-' + P.month : ''}.xlsx`);
  };
  FORMS.pp1new = async () => {
    const t = Object.fromEntries(Object.entries(P.draft).map(([k, v]) => [k, String(v).trim()]));
    if (!t.name || !t.level) return toast('กรอกชื่อและระดับที่จบ', 'err');
    ['sid', 'gradYear', 'proxy'].forEach(x => { if (/^[-–—.\s]*$/.test(t[x] || '')) t[x] = ''; });
    if (!PPId.good(t)) return toast('เลขประจำตัวประชาชนไม่ถูกต้อง ตรวจให้ครบ 13 หลัก', 'err');
    if (!PPId.phoneOk(t.phone)) return toast('กรอกโทรศัพท์ 9–10 หลัก ขึ้นต้นด้วย 0', 'err');
    t.cid = PPId.norm(t.cid); t.phone = digits(t.phone);
    const now = new Date(), id = crypto.randomUUID();
    const d = { ...t, id, kind: P.kind, step: 0, flow: FLOW, docs: [], log: [stamp('รับคำร้อง')], at: now.toISOString(), no: `ปพ1-${now.getFullYear() + 543}-${id.slice(0, 6).toUpperCase()}` };
    try { await save(d); P.rows.unshift(d); await PPLink.loadFiles(requests()).catch(() => {}); P.draft = {}; toast('บันทึกคำร้อง ' + d.no); } catch (e) { toast(fail(e), 'err'); }
    render();
  };
  if (location.hash === '#pp1') U.view = 'pp1';
})();
