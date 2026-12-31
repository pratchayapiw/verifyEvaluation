/* งาน ปพ.1 กรณีชำรุด/สูญหาย (เฉพาะเจ้าหน้าที่) ต้องรัน supabase/pp1.sql ก่อนใช้ */
(() => {
  const STEPS = ['รับคำร้อง', 'ตรวจหลักฐานครบ', 'นายทะเบียนลงนาม', 'รองผู้อำนวยการลงนาม', 'ผู้อำนวยการอนุมัติ', 'ออก ปพ.1 แทนฉบับเดิมและประทับตรา', 'ส่งมอบแล้ว'];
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
    d.step = Math.min(Math.max(parseInt(d.step, 10) || 0, 0), steps(d).length - 1);
    return d;
  };
  const E = { uid: null, rows: null, msg: '', draft: {} };
  const P = { rows: null, msg: '', kind: 'สูญหาย', q: '', draft: {} };
  const must = r => { if (r.error) throw r.error; return r.data; };
  const fail = e => /pp1_/.test(e.message || '') ? 'ยังไม่ได้ตั้งค่าฐานข้อมูล ปพ.1 ให้รันไฟล์ supabase/pp1.sql ใน Supabase ก่อน' : 'ทำรายการไม่สำเร็จ: ' + (e.message || e);
  const docsOf = d => [...DOCS[d.kind], ...(d.proxy ? ['หนังสือมอบอำนาจ'] : [])];
  /* พิมพ์ฉบับแทนได้เมื่อตรวจหลักฐานครบ แล้วนำไปลงนามจริงบนกระดาษ */
  const canPrint = d => d.step >= CHECKED && complete(d);
  const complete = d => docsOf(d).every(x => d.docs.includes(x));

  async function load() {
    try { P.rows = must(await sb.from('pp1_requests').select('id,data').order('updated_at', { ascending: false }).limit(1000)).map(clean); P.msg = ''; }
    catch (e) { P.rows = []; P.msg = fail(e); }
    if (U.view === 'pp1' || U.view === 'pp6') render();
  }
  const save = async d => must(await sb.from('pp1_requests').upsert({ id: d.id, data: d, updated_at: new Date().toISOString() }));

  const field = (k, label, extra = '') => `<div><label for="pp1-${k}">${label}</label><input id="pp1-${k}" data-in="pp1f" data-f="${k}" value="${esc(P.draft[k])}" ${extra}></div>`;
  function view() {
    if (!CLOUD) return '<div class="card"><h2>ปพ.1</h2><p>ใช้ได้เมื่อเชื่อมต่อ Supabase เท่านั้น</p></div>';
    if (P.rows === null) { P.rows = []; P.msg = 'กำลังโหลด…'; load(); }
    const q = P.q.trim();
    const list = P.rows.filter(d => d.type !== 'pp6').filter(d => !q || [d.no, d.sid, d.name].join(' ').includes(q));
    return `<div class="card"><h2>รับคำร้อง ปพ.1 กรณีชำรุด / สูญหาย</h2>
      <form data-form="pp1new"><div class="grid g3">
        <div><label for="pp1-kind">กรณี</label><select id="pp1-kind" data-ch="pp1kind">${Object.keys(DOCS).map(k => `<option ${P.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
        ${field('name', 'ชื่อ-สกุลเจ้าของเอกสาร', 'required')}${field('sid', 'เลขประจำตัว (ถ้าทราบ)', 'inputmode="numeric"')}
        ${field('level', 'ระดับที่ขอ (ม.3 / ม.6)', 'required')}${field('gradYear', 'ปีการศึกษาที่จบ', 'inputmode="numeric"')}${field('phone', 'โทรศัพท์ติดต่อ', 'required')}
        ${field('proxy', 'ผู้ยื่นแทน (ถ้ามี)')}
      </div><p class="muted small">หลักฐานที่ต้องใช้ตรวจและติ๊กในตารางด้านล่าง</p>
      <button type="submit" class="btn btn-primary">บันทึกรับคำร้อง</button></form></div>
    <div class="card" style="margin-top:16px"><div class="between wrap"><h2 style="margin:0">ทะเบียนคำร้อง</h2>
      <label>ค้นหาคำร้อง <input data-ch="pp1q" value="${esc(P.q)}" placeholder="ชื่อ / เลขประจำตัว / เลขคำร้อง"></label></div>
      <p role="status">${esc(P.msg)}</p>
      ${list.map(d => `<div style="border-top:1px solid var(--line);padding:12px 0">
        <b>${esc(d.no)} · ${esc(d.name)}</b> · ${esc(d.kind)} · ${esc(d.level)}${d.ext ? ' · ยื่นออนไลน์ โทร ' + esc(d.phone) : ''} · <span>${esc(STEPS[d.step])}</span>
        <div class="row" style="margin:6px 0">${docsOf(d).map(x => `<label><input type="checkbox" data-ch="pp1doc" data-id="${esc(d.id)}" data-doc="${esc(x)}" ${d.docs.includes(x) ? 'checked' : ''}> ${esc(x)}</label>`).join('')}</div>
        <div class="row">${d.step < STEPS.length - 1 ? `<button type="button" class="btn btn-primary sm" data-act="pp1next" data-id="${esc(d.id)}">ต่อไป: ${STEPS[d.step + 1]}</button>` : ''}
        <button type="button" class="btn btn-blue sm" data-act="pp1print" data-id="${esc(d.id)}">พิมพ์แบบคำร้อง</button>${canPrint(d) ? `<label class="small">วันที่ออก ปพ.1 ฉบับแทน <input type="date" data-ch="pp1date" data-id="${esc(d.id)}" value="${esc(issueDate(d))}"></label><button type="button" class="btn btn-green sm" data-act="pp1reissue" data-id="${esc(d.id)}">พิมพ์ ปพ.1 แทนฉบับ${esc(d.kind)}</button>` : ''}</div></div>`).join('') || '<p class="muted">ยังไม่มีรายการ</p>'}
    </div>`;
  }
  const pp6List = () => {
    if (!CLOUD) return '';
    if (P.rows === null) { P.rows = []; load(); }
    return `<div class="card" style="margin-top:16px"><h2>คำร้อง ปพ.6 จากผู้ใช้ภายนอก</h2><p role="status">${esc(P.msg)}</p>
      ${P.rows.filter(d => d.type === 'pp6').map(d => `<div style="border-top:1px solid var(--line);padding:12px 0"><b>${esc(d.no)} · ${esc(d.name)}</b> · เลขประจำตัว ${esc(d.sid || '-')} · ${esc(d.level)} · โทร ${esc(d.phone)} · ${STEPS6[d.step]}
        <p class="muted small">${esc(d.reason)}</p>${d.step < STEPS6.length - 1 ? `<button type="button" class="btn btn-primary sm" data-act="pp6next" data-id="${esc(d.id)}">ต่อไป: ${STEPS6[d.step + 1]}</button>` : ''}</div>`).join('') || '<p class="muted">ยังไม่มีคำร้อง</p>'}</div>`;
  };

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
    return `<div class="card"><h2>ยื่นคำร้องขอ ปพ.6</h2>
      <form data-form="exnew" data-type="${type}"><div class="grid g3">
        
        ${efield('name', 'ชื่อ-สกุลเจ้าของเอกสาร', 'required')}${efield('sid', 'เลขประจำตัว (ถ้าทราบ)')}${efield('level', 'ระดับชั้น', 'required')}${efield('gradYear', 'ปีการศึกษา')}${efield('phone', 'โทรศัพท์ติดต่อ', 'required')}${efield('reason', 'เหตุผลที่ขอ', 'required')}
      </div><p class="muted small">กรณีขอ ปพ.1 ฉบับออกให้แทน (ชำรุด/สูญหาย) ติดต่อยื่นคำร้องพร้อมหลักฐานที่งานวัดผลโดยตรง</p>
      <button type="submit" class="btn btn-blue">ส่งคำร้อง</button></form></div>
    <div class="card" style="margin-top:16px"><h2>สถานะคำร้องของฉัน</h2><p role="status">${esc(E.msg)}</p>
      ${E.rows.filter(d => d.type === type).map(d => `<p><b>${esc(d.no)}</b> · ${esc(d.name)} · <span class="badge">${steps(d)[d.step]}</span></p>`).join('') || '<p class="muted">ยังไม่มีคำร้อง</p>'}</div>`;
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
    const dots = '..........................................';
    const line = (a, b) => `<p><b>${a}</b> ${esc(b || dots)}</p>`;
    const sg = signers();
    const sign = (role, name, choices) => `<div class="box"><b>ความเห็น${role}</b><p>${choices}</p><p class="c">ลงชื่อ ${dots}<br>( ${esc(name || dots)} )<br>${role}<br>วันที่ ........./........./.........</p></div>`;
    w.document.write(`<!doctype html><meta charset="utf-8"><title>คำร้อง ${esc(d.no)}</title>
      <style>@page{size:A4;margin:14mm}body{font:14px/1.6 Sarabun,sans-serif;max-width:180mm;margin:auto}h2{text-align:center;font-size:17px;margin:0 0 6px}p{margin:3px 0}.c{text-align:center}.r{text-align:right}.signs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:10px;font-size:12px}.box{border:1px solid #000;padding:6px;break-inside:avoid}</style>
      <h2>แบบคำร้องขอระเบียนแสดงผลการเรียน (ปพ.1) กรณี${esc(d.kind)}</h2>
      <p class="r">เลขคำร้อง ${esc(d.no)} วันที่ ${new Date(d.at).toLocaleDateString('th-TH', { dateStyle: 'long' })}</p>
      <p>เรียน ผู้อำนวยการโรงเรียนวรราชาทินัดดามาตุวิทยา</p>
      ${line('ชื่อ-สกุล', d.name)}${line('เลขประจำตัว', d.sid)}${line('ระดับชั้น', d.level)}${line('ปีการศึกษาที่จบ', d.gradYear)}${line('โทรศัพท์', d.phone)}${d.proxy ? line('ผู้ยื่นแทน', d.proxy) : ''}${d.reason ? line('เหตุผล', d.reason) : ''}
      <p>มีความประสงค์ขอ ปพ.1 ฉบับออกให้แทน เนื่องจากฉบับเดิม${esc(d.kind)}</p>
      <p><b>เอกสารหลักฐานประกอบ</b></p>${docsOf(d).map(x => `<p>${d.docs.includes(x) ? '☑' : '☐'} ${esc(x)}</p>`).join('')}
      <p class="r">ลงชื่อ ${dots} ผู้ยื่นคำร้อง<br>ลงชื่อ ${dots} เจ้าหน้าที่ผู้รับคำร้อง</p>
      <div class="signs">${sign('นายทะเบียน', sg.registrar?.name, '☐ หลักฐานครบถ้วน เห็นควรออกให้<br>☐ อื่น ๆ ....................')}
      ${sign('รองผู้อำนวยการ', sg.deputy?.name, '☐ เห็นควรอนุมัติ<br>☐ อื่น ๆ ....................')}
      ${sign('ผู้อำนวยการ', S.settings.director, '☐ อนุมัติ<br>☐ ไม่อนุมัติ')}</div>`);
    w.document.close(); w.focus(); w.print();
  }

  /* วันที่ออก ปพ.1 ฉบับแทน: ค่าเริ่มต้นคือวันที่ทำรายการ (วันนี้) เจ้าหน้าที่เปลี่ยนได้ */
  const today = () => { const t = new Date(); return new Date(t - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const issueDate = d => /^\d{4}-\d\d-\d\d$/.test(d.issueDate || '') ? d.issueDate : today();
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

  /* พิมพ์ ปพ.1 จากคลังไฟล์: เปลี่ยนวันที่ออกเป็นวันที่ทำฉบับแทน และพิมพ์ "ออกให้แทนฉบับ..." (ไม่สร้างลายเซ็นหรือตราประทับ) */
  async function reissue(d) {
    if (!d.sid) return toast('คำร้องนี้ไม่มีเลขประจำตัว จึงค้นไฟล์ ปพ.1 ไม่ได้', 'err');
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
      const when = thDate(issueDate(d));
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
      /* 2) ข้อความกำกับฉบับแทนที่ขอบบนทุกหน้า */
      const mark = await textImage(pdf, `ออกให้แทนฉบับ${d.kind} วันที่ ${when}`, 54, '#c00000', true);
      /* วางในขอบบนเหนือชื่อเอกสาร ไม่ทับข้อความเดิม */
      pages.forEach(p => { const { width, height } = p.getSize(), ht = 13, wd = ht * mark.w / mark.h; p.drawImage(mark.img, { x: (width - wd) / 2, y: height - ht - 1, width: wd, height: ht }); });
      await saveFile(new Blob([await pdf.save()], { type: 'application/pdf' }), `pp1-แทน-${d.sid}.pdf`);
      toast(`ปพ.1 ชุดที่ ${f.pp1_set} เลขที่ ${f.pp1_no} · วันที่ออก ${when}` + (line || filled ? '' : ' (ไม่พบบรรทัดวันที่ในไฟล์ จึงไม่ได้เปลี่ยนวันที่)'), line || filled ? 'ok' : 'err');
    } catch (e) { toast(fail(e), 'err'); }
  }

  VIEWS.splice(VIEWS.findIndex(v => v[0] === 'grads'), 0, ['pp1', '📄 ปพ.1 ชำรุด/สูญหาย']);
  const archiveView = PPArchive('pp1', 'ปพ.1');
  VIEW_FN.pp1 = () => view() + (CLOUD ? `<div style="margin-top:16px;min-width:0">${archiveView()}${PPScan.view()}</div>` : '');
  const pp6View = VIEW_FN.pp6;
  VIEW_FN.pp6 = () => pp6View() + pp6List();
  ACT.pp6next = b => change(find(b.dataset.id), n => { n.step++; });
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
  CH.pp1kind = e => { P.kind = e.value; };
  CH.pp1q = e => { P.q = e.value; render(); };
  CH.pp1doc = e => change(find(e.dataset.id), d => { d.docs = d.docs.filter(x => x !== e.dataset.doc); if (e.checked) d.docs.push(e.dataset.doc); });
  ACT.pp1next = b => {
    const d = find(b.dataset.id);
    if (!complete(d)) return toast('หลักฐานยังไม่ครบ', 'err');
    change(d, n => { n.step++; });
  };
  /* จากผลค้นหา: เติมข้อมูลลงแบบรับคำร้อง */
  ACT.pp1use = b => {
    const x = b.dataset;
    Object.assign(P.draft, { name: x.name, sid: x.sid, level: x.level, gradYear: x.year });
    render(); document.getElementById('pp1-kind')?.scrollIntoView({ block: 'center' }); toast('เติมข้อมูลลงแบบรับคำร้องแล้ว เลือกกรณีและกรอกโทรศัพท์');
  };
  ACT.pp1print = b => print(find(b.dataset.id));
  ACT.pp1reissue = b => reissue(find(b.dataset.id));
  CH.pp1date = e => { if (/^\d{4}-\d\d-\d\d$/.test(e.value)) change(find(e.dataset.id), d => { d.issueDate = e.value; }); };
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
