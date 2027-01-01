/* เมนู ปพ.6 (เฉพาะเจ้าหน้าที่): นำเข้าไฟล์รายห้อง ค้นหารายคน/หลายคน/รายห้อง ดาวน์โหลด
 * ไฟล์เก็บในถัง Supabase "pp6" แบบส่วนตัว ต้องรัน supabase/pp6.sql ก่อนใช้ */
(() => {
/* ใช้ร่วมกันสองคลังเอกสาร: k = 'pp6' หรือ 'pp1' (ตาราง k_files และถังไฟล์ k) */
function archive(k, label) {
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
  const ID = /(?:^|[^\u0E00-\u0E7FA-Za-z\d.])(\d{5})(?![\d.])/;
  const P = { q: '', room: '', year: '', rows: [], picked: new Set(), msg: '', log: '', busy: false, shown: [], sug: [], info: [] };
  const key = r => r.year + '/' + (r.term ? r.term + '/' : '') + r.sid;

  const load = src => new Promise((ok, no) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok;
    s.onerror = () => { s.remove(); no(new Error('โหลดตัวอ่าน PDF ไม่สำเร็จ ตรวจสอบอินเทอร์เน็ต')); };
    document.head.appendChild(s);
  });
  const libs = async () => {
    await load(CDN + 'pdf.js/3.11.174/pdf.min.js'); await load(CDN + 'pdf-lib/1.17.1/pdf-lib.min.js');
    pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + 'pdf.js/3.11.174/pdf.worker.min.js';
  };
  window.PPLibs = libs;
  /* พิมพ์สดจาก PDF ในหน่วยความจำ ไม่ต้องดาวน์โหลด: open() ต้องเรียกทันทีที่กดปุ่ม (กันป๊อปอัปถูกบล็อก) แล้ว fill() เมื่อไฟล์พร้อม */
  window.PPPrint = {
    open() {
      const w = window.open('', '_blank');
      if (!w) { toast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ ให้อนุญาตป๊อปอัปแล้วกดใหม่', 'err'); return null; }
      w.document.write('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>เตรียมพิมพ์</title><p style="font:18px sans-serif;text-align:center;margin-top:20vh">กำลังเตรียมเอกสารสำหรับพิมพ์…</p>'); w.document.close();
      return w;
    },
    async fill(w, bytes, title) {
      await libs();
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(bytes).slice(), isEvalSupported: false }).promise, urls = [];
      for (let p = 1; p <= doc.numPages; p++) {
        const pg = await doc.getPage(p), vp = pg.getViewport({ scale: 2480 / pg.getViewport({ scale: 1 }).width }), c = document.createElement('canvas');
        c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp, intent: 'print' }).promise;
        urls.push(URL.createObjectURL(await new Promise(ok => c.toBlob(ok, 'image/jpeg', .95)))); c.width = c.height = 0;
      }
      doc.destroy();
      if (w.closed) { urls.forEach(u => URL.revokeObjectURL(u)); throw new Error('หน้าต่างพิมพ์ถูกปิดก่อนเอกสารพร้อม'); }
      w.document.open();
      w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title><style>@page{size:A4;margin:0}body{margin:0;background:#e9e7ef;text-align:center}img{display:block;width:210mm;max-width:100%;margin:0 auto 10px;background:#fff}.bar{padding:12px;font:15px sans-serif}.bar button{font:600 17px sans-serif;padding:11px 22px;border:0;border-radius:8px;background:#3d2f86;color:#fff}@media print{body{background:#fff}.bar{display:none}img{width:210mm;max-width:none;height:296.5mm;margin:0;break-after:page}img:last-child{break-after:auto}}</style></head><body><div class="bar"><button type="button" onclick="print()">พิมพ์</button></div>${urls.map((u, i) => `<img src="${u}" alt="หน้า ${i + 1}">`).join('')}</body></html>`);
      w.document.close(); w.focus();
      await Promise.all([...w.document.images].map(i => i.decode().catch(() => {})));
      setTimeout(() => { if (!w.closed) w.print(); }, 200);
    }
  };
  /* ข้อความในหน้า PDF พร้อมตำแหน่ง (หน่วยจุดของ PDF, y นับจากล่าง) */
  const pageItems = async (doc, p) => {
    const pg = await doc.getPage(p), vp = pg.getViewport({ scale: 1 });
    const items = (await pg.getTextContent()).items.filter(i => i.str.trim()).map(i => ({ s: i.str.trim(), x: i.transform[4], y: i.transform[5], w: i.width, h: i.height }));
    return { items, w: vp.width, h: vp.height };
  };
  /* ชุดที่ (5 หลัก) และเลขที่ ปพ.1 (6-7 หลัก) อยู่บนหัวกระดาษหน้าแรกของแต่ละคน */
  const pp1Head = ({ items, h }) => {
    const top = items.filter(i => i.y > h * 0.9);
    const set = top.find(i => /^\d{5}$/.test(i.s)), no = top.find(i => /^\d{6,7}$/.test(i.s));
    return set && no ? { set: set.s, no: no.s } : null;
  };
  /* ปพ.1: สรุปหน่วยกิต/เกรดเฉลี่ยด้านหลังมีตัวเลขหรือไม่ (ไม่นับคำอธิบายเกณฑ์ท้ายหน้า) */
  const pp1Summary = ({ items, h }) => items.some(i => i.y > h * 0.3 && /\d\.\d/.test(i.s));
  window.PPText = { pageItems, pp1Head, pp1Summary };
  const fail = e => new RegExp(k + '_|bucket', 'i').test(e.message || '') ? `ยังไม่ได้ตั้งค่าฐานข้อมูล ${label} ให้รันไฟล์ supabase/${k === 'pp6' ? 'pp6_public' : 'pp1_files'}.sql ใน Supabase ก่อน` : 'ทำรายการไม่สำเร็จ: ' + (e.message || e);
  const must = r => { if (r.error) throw r.error; return r.data; };

  /* part: 'search' = ช่องค้นหา, 'import' = ช่องนำเข้า, ว่าง = ทั้งสองส่วน */
  function view(part) {
    if (!CLOUD) return `<div class="card"><h2>${label}</h2><p>ใช้ได้เมื่อเชื่อมต่อ Supabase เท่านั้น</p></div>`;
    /* ปพ.1 ออกให้เฉพาะผู้จบ ม.3 และ ม.6 */
    const rooms = (k === 'pp1' ? [3, 6] : [1, 2, 3, 4, 5, 6]).flatMap(l => [1, 2, 3, 4, 5, 6, 7, 8].map(r => `ม.${l}/${r}`));
    const search = () => `<div class="card"><h2>🔎 ค้นหาไฟล์ ${label}</h2>
      <form data-form="${k}search"><label for="${k}-q">ชื่อ นามสกุล หรือเลขประจำตัว${k === 'pp1' ? ' หรือเลขที่ ปพ.1' : ''} (หลายคนคั่นด้วยจุลภาคหรือขึ้นบรรทัดใหม่)</label>
      <textarea id="${k}-q" rows="2" data-in="${k}q" autocomplete="off"${k === 'pp1' ? ' placeholder="พิมพ์ 2 ตัวอักษรขึ้นไป รายชื่อจะขึ้นให้เลือก"' : ''}>${esc(P.q)}</textarea>${k === 'pp1' ? `<div id="pp1-sug" role="group" aria-label="รายชื่อที่ตรงกัน" aria-live="polite">${sugView()}</div>` : ''}
      <div class="row" style="margin-top:10px">
        <label>ห้อง <select data-ch="${k}room"><option value="">ทุกห้อง</option>${rooms.map(r => `<option ${P.room === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
        <label>ปีการศึกษา <input size="6" inputmode="numeric" data-in="${k}year" value="${esc(P.year)}" placeholder="ทุกปี"></label>
        <button type="submit" class="btn btn-primary">ค้นหา</button></div></form>
      <p role="status">${esc(P.msg)}</p>
      ${k === 'pp1' ? infoView() : ''}
      ${P.rows.length ? `<div class="row"><button type="button" class="btn btn-blue sm" data-act="${k}all">เลือกทั้งหมด</button>
        <button type="button" class="btn btn-green sm" data-act="${k}live" ${P.picked.size ? '' : 'disabled'}>🖨️ พิมพ์ที่เลือก (${P.picked.size})</button>
        <button type="button" class="btn btn-primary sm" data-act="${k}get" ${P.picked.size ? '' : 'disabled'}>ดาวน์โหลดที่เลือก (${P.picked.size})</button></div>
      <div class="tablewrap"><table><thead><tr><th></th><th>เลขประจำตัว</th><th>ชื่อ-สกุล</th><th>ห้อง</th><th>ปีการศึกษา</th>${k === 'pp6' ? '<th>ภาคเรียน</th>' : ''}${k === 'pp1' ? '<th>ชุดที่ / เลขที่ ปพ.1</th><th></th>' : ''}</tr></thead><tbody>
      ${P.rows.map(r => `<tr><td><input type="checkbox" aria-label="เลือก ${esc(r.sid)}" data-ch="${k}pick" data-k="${esc(key(r))}" ${P.picked.has(key(r)) ? 'checked' : ''} ${r.gone ? 'disabled' : ''}></td><td>${esc(r.sid)}</td><td>${esc(r.name || '—')}${r.gone ? `<br><span class="badge warn">${esc(r.gone)}</span><br><span class="small">พิมพ์และดาวน์โหลดไม่ได้</span>` : ''}</td><td>${esc(r.room)}</td><td>${esc(r.year)}</td>${k === 'pp6' ? `<td>${esc(r.term || '-')}</td>` : ''}${k === 'pp1' ? `<td>${esc(r.pp1_set || '-')} / ${esc(r.pp1_no || '-')}</td><td><button type="button" class="btn btn-primary sm" data-act="pp1show" data-k="${esc(key(r))}">ดูหน้า 1–2</button> <button type="button" class="btn btn-blue sm" data-act="pp1use" data-sid="${esc(r.sid)}" data-name="${esc(r.name || '')}" data-level="${esc(r.room.split('/')[0])}" data-year="${esc(r.year)}">รับคำร้อง</button></td>` : ''}</tr>`).join('')}
      </tbody></table></div>` : ''}${k === 'pp1' ? pagesView() : ''}</div>`;
    const imports = () => `<details class="card" style="margin-top:16px" ${P.busy || P.log ? 'open' : ''}><summary><b>📂 นำเข้าไฟล์และรายชื่อ (กดเพื่อเปิด)</b></summary>
      ${k === 'pp6' ? `<form data-form="pp6drive"><p><label>นำเข้าจากลิงก์โฟลเดอร์ Google Drive (หลายลิงก์ได้ บรรทัดละ 1 ลิงก์)<br><textarea name="links" rows="3" style="width:100%" placeholder="https://drive.google.com/drive/folders/…" ${P.busy ? 'disabled' : ''}>${esc(P.links || '')}</textarea></label><span class="muted small">โฟลเดอร์ต้องแชร์เป็น "ทุกคนที่มีลิงก์" เปิดหน้านี้ค้างไว้จนขึ้นว่านำเข้าแล้ว</span></p><p><button type="submit" class="btn btn-primary" ${P.busy ? 'disabled' : ''}>นำเข้าจากลิงก์</button></p></form>` : ''}
      ${k === 'pp6' ? `<p><label>หรือเลือกไฟล์จากเครื่อง: ไฟล์ ปพ.6 (ไฟล์ ZIP ที่ดาวน์โหลดทั้งโฟลเดอร์จาก Google Drive หรือ PDF หลายไฟล์)<br><input type="file" accept=".pdf,.zip" multiple data-ch="pp6files" ${P.busy ? 'disabled' : ''}></label><span class="muted small">ระบบอ่านชื่อ เลขประจำตัว ชั้น/ห้อง ปีการศึกษา และภาคเรียนจากในเอกสารเอง ไม่ต้องเปลี่ยนชื่อไฟล์ และใช้เป็นรายชื่อนักเรียนของแบบคำร้องออนไลน์ด้วย</span></p>
      <p><label>หรือเลือกทั้งโฟลเดอร์ (คอมพิวเตอร์)<br><input type="file" webkitdirectory multiple data-ch="pp6files" ${P.busy ? 'disabled' : ''}></label></p>` : `<p><label>1. ไฟล์ ${label} รายห้อง (PDF หลายไฟล์ได้ ชื่อไฟล์แบบ ${k === 'pp6' ? 'ปพ.6-ปลายภาค-2568-ม.1-ห้อง-1.pdf' : 'ปพ.1-2568-ม.6-ห้อง-1.pdf หรือไฟล์รวมหลายคน/รายคนชื่อใดก็ได้'}${k === 'pp1' ? ' · ต้องเป็นฉบับที่มีชุดที่และเลขที่ ปพ.1' : ''})<br><input type="file" accept=".pdf" multiple data-ch="${k}files" ${P.busy ? 'disabled' : ''}></label></p>`}
      <p><label>2. รายชื่อสำหรับค้นด้วยชื่อ (Excel/CSV มีคอลัมน์ เลขประจำตัว และ ชื่อ-สกุล)<br><input type="file" accept=".xlsx,.xls,.csv" data-ch="${k}names" ${P.busy ? 'disabled' : ''}></label></p>
      <p id="${k}-log" role="status">${esc(P.log)}</p></details>`;
    return part === 'search' ? search() : part === 'import' ? imports() : search() + imports();
  }
  const log = t => { P.log = t; const e = document.getElementById(k + '-log'); if (e) e.textContent = t; };

  /* ปพ.1: รายชื่อขึ้นให้เลือกขณะพิมพ์ (สูงสุด SUG รายการ) จากฐานข้อมูลผู้สำเร็จการศึกษา รายชื่อค้นหา และคลังไฟล์ */
  const SUG = 5, flat = s => String(s || '').replace(/\s+/g, ' ').trim();
  const gradYear = iso => /^\d{4}-/.test(iso || '') ? String(+iso.slice(0, 4) + 542) : '';
  const person = s => ({ sid: s.sid, name: flat(`${s.prefix || ''}${s.fname} ${s.lname}`), level: s.level, year: gradYear(s.gradDate), pp1_set: s.pp1Set, pp1_no: s.pp1No, gpa: s.gpa });
  const hit = (p, w) => /^\d+$/.test(w) ? String(p.sid).startsWith(w) || String(p.pp1_no || '').startsWith(w) : w.split(' ').every(x => p.name.includes(x));
  async function people(word, max) {
    const w = flat(word); if (w.length < 2) return [];
    const list = (S.students || []).map(person).filter(p => hit(p, w)), num = /^\d+$/.test(w);
    /* คนที่ไม่อยู่ในฐานข้อมูลผู้สำเร็จการศึกษา เช่น รุ่นเก่าที่นำเข้าจากสแกน */
    let q = sb.from('pp6_names').select('sid,name');
    if (num) q = q.ilike('sid', w + '%'); else w.split(' ').forEach(x => { q = q.ilike('name', '%' + x.replace(/[%_\\]/g, '\\$&') + '%'); });
    const names = must(await q.limit(40)), byNo = num && w.length >= 4 ? must(await sb.from('pp1_files').select('sid').ilike('pp1_no', w + '%').limit(20)) : [];
    const sids = [...new Set([...list.slice(0, 200).map(p => p.sid), ...names.map(x => x.sid), ...byNo.map(x => x.sid)])];
    const files = sids.length ? must(await sb.from('pp1_files').select('sid,year,room,path,pp1_set,pp1_no').in('sid', sids)) : [];
    const nameOf = new Map([...names.map(x => [x.sid, x.name]), ...list.map(p => [p.sid, p.name])]);
    const lost = files.filter(f => !nameOf.has(f.sid)).map(f => f.sid);
    if (lost.length) must(await sb.from('pp6_names').select('sid,name').in('sid', lost)).forEach(x => nameOf.set(x.sid, x.name));
    const out = files.map(f => ({ ...f, name: list.find(p => p.sid === f.sid && f.room.startsWith(p.level))?.name || nameOf.get(f.sid) || f.sid, level: f.room.split('/')[0], file: true }));
    list.filter(p => !files.some(f => f.sid === p.sid && f.room.startsWith(p.level))).forEach(p => out.push(p));
    const rank = p => (p.file ? 0 : 4) + (num || p.name.replace(/^(นางสาว|นาย|นาง|เด็กหญิง|เด็กชาย)/, '').startsWith(w.split(' ')[0]) ? 0 : 2) + (p.level === 'ม.6' ? 0 : 1);
    return out.filter(p => /^ม\.[36]$/.test(p.level)).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'th')).slice(0, max);
  }
  const lastWord = () => P.q.split(/[,\n]/).pop();
  const label1 = p => `<b>${esc(p.name)}</b><br><span class="small">${esc(p.sid)} · ${esc(p.room || p.level)} · ปี ${esc(p.year || '-')} · ${p.file ? '✅ มีไฟล์ ปพ.1' : '⚠️ ยังไม่มีไฟล์ ปพ.1'}</span>`;
  const sugView = () => P.sug.map((p, i) => `<button type="button" data-act="pp1pick" data-i="${i}" style="display:block;width:100%;text-align:left;padding:10px 14px;border:1px solid var(--line);border-top:${i ? 0 : '1px solid var(--line)'};background:var(--surface);color:inherit;font:inherit;cursor:pointer">${label1(p)}</button>`).join('');
  const drawSug = () => { const e = document.getElementById('pp1-sug'); if (e) e.innerHTML = sugView(); };
  let timer, turn = 0;
  const suggest = () => {
    clearTimeout(timer); const me = ++turn, w = lastWord();
    if (flat(w).length < 2) { P.sug = []; return drawSug(); }
    timer = setTimeout(async () => {
      try { const r = await people(w, SUG); if (me === turn) { P.sug = r; drawSug(); } } catch (e) { if (me === turn) { P.sug = []; drawSug(); P.msg = fail(e); } }
    }, 250);
  };
  const stopSug = () => { clearTimeout(timer); turn++; P.sug = []; };
  /* พบตัวบุคคลแต่ยังไม่มีไฟล์: แสดงข้อมูลจากฐานข้อมูลผู้สำเร็จการศึกษาแทน */
  const infoView = () => P.info.map(p => `<div style="border:1px solid var(--line);border-radius:var(--r);padding:12px 14px;margin:8px 0">${label1(p)}
      <p class="small" style="margin:6px 0">ชุดที่ ${esc(p.pp1_set || '-')} เลขที่ ${esc(p.pp1_no || '-')} · เกรดเฉลี่ย ${esc(p.gpa || '-')}</p>
      <button type="button" class="btn btn-blue sm" data-act="pp1use" data-sid="${esc(p.sid)}" data-name="${esc(p.name)}" data-level="${esc(p.level)}" data-year="${esc(p.year)}">รับคำร้อง</button></div>`).join('');
  async function pick(p) {
    stopSug(); [...P.shown].forEach(hide); P.picked.clear();
    P.q = p.name; P.room = ''; P.year = ''; P.info = p.file ? [] : [p]; P.rows = p.file ? [p] : [];
    P.msg = p.file ? 'พบ 1 รายการ' : 'พบข้อมูลในฐานข้อมูล แต่ยังไม่ได้นำเข้าไฟล์ ปพ.1 จึงยังไม่มีภาพหน้า 1–2';
    if (p.file) P.picked.add(key(p));
    render(); if (p.file) await show(p);
  }

  /* ปพ.1: แสดงภาพหน้า 1 และหน้า 2 ใต้ผลค้นหา (แสดงเองเมื่อพบไม่เกิน AUTO คน นอกนั้นกดปุ่ม "ดู") */
  const AUTO = 3;
  const hide = x => { x.imgs.forEach(u => URL.revokeObjectURL(u)); P.shown = P.shown.filter(y => y !== x); };
  const pagesView = () => P.shown.map(x => `<section style="margin-top:16px;border-top:1px solid var(--line);padding-top:12px" aria-label="ปพ.1 ${esc(x.r.sid)}">
      <div class="row"><b>${esc(x.r.name || x.r.sid)} · ${esc(x.r.room)} · ปี ${esc(x.r.year)} · ชุดที่ ${esc(x.r.pp1_set || '-')} เลขที่ ${esc(x.r.pp1_no || '-')}</b>
      <button type="button" class="btn sm" data-act="pp1hide" data-k="${esc(key(x.r))}">ปิด</button></div>
      ${x.msg ? `<p role="status">${esc(x.msg)}</p>` : ''}
      <div class="row" style="align-items:flex-start">${x.imgs.map((u, i) => `<figure style="margin:0;flex:1 1 320px;min-width:0"><figcaption class="small">หน้า ${i + 1} · <a href="${u}" target="_blank" rel="noopener">เปิดภาพเต็ม</a></figcaption><img src="${u}" alt="ปพ.1 หน้า ${i + 1} ของ ${esc(x.r.name || x.r.sid)}" style="display:block;width:100%;border:1px solid var(--line);background:#fff"></figure>`).join('')}</div></section>`).join('');
  async function show(r) {
    if (P.shown.some(x => key(x.r) === key(r))) return;
    const x = { r, imgs: [], msg: 'กำลังเปิด ปพ.1…' }; P.shown.push(x); render();
    try {
      await libs();
      const blob = must(await sb.storage.from(k).download(r.path));
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise, imgs = [];
      for (let p = 1; p <= doc.numPages; p++) {
        const pg = await doc.getPage(p), vp = pg.getViewport({ scale: 1500 / pg.getViewport({ scale: 1 }).width }), c = document.createElement('canvas');
        c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        imgs.push(URL.createObjectURL(await new Promise(ok => c.toBlob(ok, 'image/jpeg', .9)))); c.width = c.height = 0;
      }
      doc.destroy();
      if (!P.shown.includes(x)) { imgs.forEach(u => URL.revokeObjectURL(u)); return; }
      x.imgs = imgs; x.msg = '';
    } catch (e) { x.msg = 'เปิดไฟล์ไม่สำเร็จ: ' + (e.message || e); }
    render();
  }

  /* ปพ.6: ผู้ที่ย้ายหรือสำเร็จการศึกษาแล้ว พิมพ์และดาวน์โหลดไม่ได้ */
  const gone = async sids => k === 'pp6' && sids.length ? must(await sb.rpc('pp6_states', { p_sids: [...new Set(sids)] })) || {} : {};
  const goneText = g => g.left + (g.date ? ' ณ วันที่ ' + new Date(g.date + 'T12:00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  async function search() {
    [...P.shown].forEach(hide); if (k === 'pp1') stopSug(); P.info = [];
    const words = P.q.split(/[,\n]+/).map(w => w.trim()).filter(Boolean);
    const year = P.year.trim();
    if (!words.length && !P.room) { P.msg = 'พิมพ์ชื่อหรือเลขประจำตัว หรือเลือกห้อง'; P.rows = []; return render(); }
    P.msg = 'กำลังค้นหา…'; P.rows = []; P.picked.clear(); render();
    try {
      let sids = null, named = 0; const missing = [];
      if (words.length) {
        sids = new Set();
        for (const w of words) {
          /* ปพ.1 ค้นด้วยเลขที่ ปพ.1 (6-7 หลัก) ได้ */
          if (k === 'pp1' && /^\d{6,7}$/.test(w)) {
            const hit = must(await sb.from('pp1_files').select('sid').eq('pp1_no', w));
            if (hit.length) { hit.forEach(x => sids.add(x.sid)); continue; }
          }
          if (/^\d+$/.test(w)) { sids.add(w); continue; }
          let q = sb.from('pp6_names').select('sid');
          w.split(/\s+/).forEach(part => { q = q.ilike('name', '%' + part.replace(/[%_\\]/g, '\\$&') + '%'); });
          const found = must(await q.limit(100));
          found.forEach(x => sids.add(x.sid)); named += found.length; if (!found.length) missing.push(w);
        }
      }
      let rows = [];
      if (!sids || sids.size) {
        let q = sb.from(k + '_files').select(k === 'pp1' ? 'sid,year,room,path,pp1_set,pp1_no' : 'sid,year,term,room,path,pages');
        if (sids) q = q.in('sid', [...sids].slice(0, 300));
        if (P.room) q = q.eq('room', P.room);
        if (year) q = q.eq('year', year);
        rows = must(await q.order('year', { ascending: false }).order(k === 'pp6' ? 'term' : 'year', { ascending: false }).order('room').order('sid').limit(500));
        if (k === 'pp1') rows = rows.filter(r => /^ม\.[36]\//.test(r.room));
      }
      if (rows.length) {
        const names = new Map(must(await sb.from('pp6_names').select('sid,name').in('sid', [...new Set(rows.map(r => r.sid))])).map(x => [x.sid, x.name]));
        const left = await gone(rows.map(r => r.sid));
        rows.forEach(r => { r.name = names.get(r.sid); if (left[r.sid]) r.gone = goneText(left[r.sid]); });
      }
      words.filter(w => /^\d+$/.test(w) && !rows.some(r => r.sid === w || r.pp1_no === w)).forEach(w => missing.push(w));
      P.rows = rows;
      if (words.length) rows.forEach(r => r.gone || P.picked.add(key(r)));
      P.msg = `พบ ${rows.length} รายการ` + (rows.length === 500 ? ' (แสดงสูงสุด 500)' : '') + (missing.length ? ' · ไม่พบ: ' + missing.join(', ') : '') + (!rows.length && named ? ` · มีชื่อในระบบแล้ว แต่ยังไม่ได้นำเข้าไฟล์ ${label}` : '');
      if (k === 'pp1' && !rows.length && words.length) {
        for (const w of words.slice(0, SUG)) P.info.push(...await people(w, SUG));
        P.info = P.info.filter(p => (!year || p.year === year) && (!P.room || P.room.startsWith(p.level)) || p.file).slice(0, SUG);
        if (P.info.some(p => p.file)) P.msg = 'ไม่พบไฟล์ในห้อง/ปีที่เลือก แต่พบในห้องหรือปีอื่น ลองเลือก "ทุกห้อง" และเว้นปีว่าง';
        else if (P.info.length) P.msg = `พบ ${P.info.length} คนในฐานข้อมูล แต่ยังไม่ได้นำเข้าไฟล์ ปพ.1 จึงยังไม่มีภาพหน้า 1–2`;
      }
    } catch (e) { P.msg = fail(e); }
    render();
    if (k === 'pp1' && P.rows.length <= AUTO) for (const r of [...P.rows]) await show(r);
  }

  /* ปพ.6 เก็บเป็นไฟล์รายห้อง แต่ละคนชี้ไปที่หน้าของตนเอง (pages) */
  async function addRows(out, rows) {
    const open = new Map();
    for (const r of rows) {
      if (!open.has(r.path)) open.set(r.path, await PDFLib.PDFDocument.load(await must(await sb.storage.from(k).download(r.path)).arrayBuffer()));
      const src = open.get(r.path);
      (await out.copyPages(src, r.pages?.length ? r.pages : src.getPageIndices())).forEach(p => out.addPage(p));
    }
  }
  /* พิมพ์ ปพ.6 ตามคำร้อง: list = [{sid, picks: [{year, term}]}] */
  async function printRequest(list, copies, title) {
    const w = PPPrint.open(); if (!w) return null;
    try {
      const left = await gone(list.map(s => s.sid)), out0 = list.filter(s => left[s.sid]).map(s => `${s.sid} ${goneText(left[s.sid])}`);
      list = list.filter(s => !left[s.sid]);
      if (!list.length) throw new Error('พิมพ์ ปพ.6 ไม่ได้: ' + out0.join(', '));
      const files = must(await sb.from('pp6_files').select('sid,year,term,room,path,pages').in('sid', [...new Set(list.map(s => s.sid))])), want = [], miss = [];
      list.forEach(s => (s.picks || []).forEach(p => { const f = files.find(x => x.sid === s.sid && x.year === p.year && x.term === p.term); f ? want.push(f) : miss.push(`${s.sid} ${p.term}/${p.year}`); }));
      if (!want.length) throw new Error('ไม่พบไฟล์ ปพ.6 ตามคำร้องนี้ในคลัง');
      await libs(); const out = await PDFLib.PDFDocument.create();
      await addRows(out, want.flatMap(f => Array(copies).fill(f)));
      await PPPrint.fill(w, await out.save(), title);
      if (miss.length || out0.length) toast([miss.length ? `ไม่มีไฟล์ในคลัง: ${miss.join(', ')}` : '', out0.length ? `ไม่ได้พิมพ์: ${out0.join(', ')}` : ''].filter(Boolean).join(' · '), 'err');
      return { n: want.length, miss };
    } catch (e) { w.close(); toast(fail(e), 'err'); return null; }
  }
  if (k === 'pp6') window.PP6Files = { print: printRequest };

  async function download(live) {
    const w = live === true ? PPPrint.open() : null; if (live === true && !w) return;
    try {
      await libs();
      const out = await PDFLib.PDFDocument.create();
      const now = await gone(P.rows.map(r => r.sid)), chosen = P.rows.filter(r => P.picked.has(key(r)) && !now[r.sid]);
      if (!chosen.length) throw new Error('ผู้ที่เลือกพ้นสถานภาพนักเรียนแล้ว พิมพ์และดาวน์โหลดไม่ได้');
      await addRows(out, chosen);
      if (w) return await PPPrint.fill(w, await out.save(), `${label} ${chosen.length} คน`);
      await saveFile(new Blob([await out.save()], { type: 'application/pdf' }), chosen.length === 1 ? `${k}-${chosen[0].sid}-${chosen[0].year}.pdf` : `${k}-${chosen.length}.pdf`);
    } catch (e) { if (w) w.close(); toast(fail(e), 'err'); }
  }

  /* ปพ.1: ไฟล์รวมที่มีสารบัญรายคนฝังในช่อง Keywords (WNM-PP1:[...]) ใช้กับหน้าสแกนที่ระบบอ่านตัวอักษรไม่ได้
   * คืนจำนวนคนที่อยู่ในสารบัญ (0 = ไม่มีสารบัญ) */
  async function importManifest(file, src, problems, step) {
    const kw = src.getKeywords() || ''; if (!kw.startsWith('WNM-PP1:')) return 0;
    const list = JSON.parse(kw.slice(8)), total = src.getPageCount();
    for (const e of list) {
      if (!/^\d{4,6}$/.test(e.sid) || !/^25\d\d$/.test(e.year) || !/^ม\.[36]\/(\d{1,2}|-)$/.test(e.room) || !/^\d{5}$/.test(e.set) || !/^\d{6,7}$/.test(e.no) || !e.name || !e.pages.length || e.pages.some(p => !(p >= 0 && p < total))) { problems.push(`${file.name} ${e.sid} (ข้อมูลในสารบัญไม่ถูกต้อง ไม่ได้นำเข้า)`); continue; }
      const known = must(await sb.from('pp6_names').select('name').eq('sid', e.sid))[0];
      if (known && known.name.replace(/\s+/g, '') !== e.name.replace(/\s+/g, '')) { problems.push(`${e.sid} (ในระบบเป็นชื่อ ${known.name} ไม่ได้นำเข้า)`); continue; }
      const one = await PDFLib.PDFDocument.create(), path = `${e.year}/${e.sid}.pdf`;
      (await one.copyPages(src, e.pages)).forEach(p => one.addPage(p));
      must(await sb.storage.from(k).upload(path, new Blob([await one.save()], { type: 'application/pdf' }), { upsert: true, contentType: 'application/pdf' }));
      must(await sb.from('pp1_files').upsert({ sid: e.sid, year: e.year, room: e.room, path, pp1_set: e.set, pp1_no: e.no, scan: e.scan ? { blank: true } : null, updated_at: new Date().toISOString() }));
      if (!known) must(await sb.from('pp6_names').insert({ sid: e.sid, name: e.name }));
      step();
    }
    return list.length;
  }

  /* ปพ.6: อ่านทุกหน้าจากเอกสาร จัดกลุ่มตาม ปี-ภาคเรียน-ห้อง แล้วเก็บห้องละ 1 ไฟล์ */
  async function importPp6(files) {
    P.busy = true; render();
    const rooms = new Map(), check = [], skip = []; let read = 0, saved = 0;
    try {
      await libs();
      const src = [];
      for (const f of files) {
        if (/\.zip$/i.test(f.name)) {
          log(`กำลังเปิด ${f.name}`); await load(CDN + 'jszip/3.10.1/jszip.min.js');
          const z = await JSZip.loadAsync(await f.arrayBuffer());
          Object.values(z.files).filter(e => !e.dir && /\.pdf$/i.test(e.name) && !/__MACOSX/.test(e.name)).forEach(e => src.push({ name: e.name.split('/').pop(), get: () => e.async('uint8array') }));
        } else if (/\.pdf$/i.test(f.name)) src.push({ name: f.name, get: async () => new Uint8Array(await f.arrayBuffer()) });
      }
      if (!src.length) throw new Error('ไม่พบไฟล์ PDF');
      for (const [i, f] of src.entries()) {
        log(`กำลังอ่าน ${i + 1}/${src.length} · ${f.name} · พบ ${read} คน`);
        let bytes, pages; try { bytes = await f.get(); pages = await PP6Read.pages(bytes); } catch (e) { skip.push(`${f.name} (เปิดไม่ได้)`); continue; }
        for (const p of pages) {
          if (!p.ok) { skip.push(`${f.name} หน้า ${p.page + 1} (ไม่ใช่ ปพ.6 หรืออ่านหัวเอกสารไม่ได้)`); continue; }
          if (p.bad) check.push(`${p.sid} ${p.name}`);
          const g = `${p.year}|${p.term}|${p.room}`; if (!rooms.has(g)) rooms.set(g, new Map());
          const m = rooms.get(g), old = m.get(p.sid); read++;
          if (old && old.bytes === bytes) old.pages.push(p.page); else m.set(p.sid, { ...p, bytes, pages: [p.page] });
        }
      }
      const at = new Date().toISOString();
      for (const [i, [g, m]] of [...rooms].sort((a, b) => a[0].localeCompare(b[0], 'th', { numeric: true })).entries()) {
        const [year, term, room] = g.split('|'), kids = [...m.values()].sort((a, b) => a.no - b.no), one = kids.every(s => s.bytes === kids[0].bytes);
        log(`กำลังบันทึก ${i + 1}/${rooms.size} · ${room} ภาคเรียนที่ ${term}/${year}`);
        let bytes = kids[0].bytes;
        if (!one) {
          const out = await PDFLib.PDFDocument.create(), open = new Map();
          for (const s of kids) { if (!open.has(s.bytes)) open.set(s.bytes, await PDFLib.PDFDocument.load(s.bytes)); const n = out.getPageCount(); (await out.copyPages(open.get(s.bytes), s.pages)).forEach(p => out.addPage(p)); s.pages = s.pages.map((_, j) => n + j); }
          bytes = await out.save();
        }
        const path = `${year}-${term}/m${room.replace(/\D+/, '').replace('/', '-')}.pdf`;
        must(await sb.storage.from('pp6').upload(path, new Blob([bytes], { type: 'application/pdf' }), { upsert: true, contentType: 'application/pdf' }));
        must(await sb.from('pp6_files').upsert(kids.map(s => ({ sid: s.sid, year, term, room, path, pages: s.pages, updated_at: at }))));
        /* นำเข้าห้องเดิมซ้ำ: คนที่ไม่อยู่ในไฟล์ใหม่ไม่ค้างอยู่ในคลัง */
        must(await sb.from('pp6_files').delete().eq('year', year).eq('term', term).eq('room', room).lt('updated_at', at));
        must(await sb.from('pp6_names').upsert(kids.map(s => ({ sid: s.sid, name: s.name })), { onConflict: 'sid', ignoreDuplicates: true }));
        /* รายชื่อนักเรียนรายปีใช้ภาคเรียนล่าสุดของปีนั้น */
        const later = term === '1' ? new Set(must(await sb.from('pp6_files').select('sid').eq('year', year).eq('term', '2').in('sid', kids.map(s => s.sid))).map(x => x.sid)) : new Set();
        const rows = kids.filter(s => !later.has(s.sid)).map(s => ({ sid: s.sid, year, room, name: s.name, updated_at: at }));
        if (rows.length) must(await sb.from('pp6_roster').upsert(rows));
        if (!later.size) must(await sb.from('pp6_roster').delete().eq('year', year).eq('room', room).is('left_at', null).lt('updated_at', at));
        saved += kids.length;
      }
      log(`นำเข้าแล้ว ${saved.toLocaleString('th-TH')} คน ${rooms.size} ห้อง (${[...new Set([...rooms.keys()].map(g => { const [y, t] = g.split('|'); return `${t}/${y}`; }))].join(', ')})` + (check.length ? ` · ตรวจชื่อ ${check.length} คน: ${check.slice(0, 10).join(', ')}` : '') + (skip.length ? ` · ไม่ได้นำเข้า ${skip.length}: ${skip.slice(0, 5).join(', ')}` : ''));
    } catch (e) { log(`บันทึกได้ ${saved} คนแล้วหยุด · ${fail(e)}`); }
    P.busy = false; window.PP6Roster?.refresh(); render(); toast(P.log, /แล้วหยุด/.test(P.log) || !saved ? 'err' : 'ok');
  }

  /* ปพ.6: นำเข้าจากโฟลเดอร์ Google Drive ที่แชร์ด้วยลิงก์ ผ่าน Edge Function drive-import (เฉพาะเจ้าหน้าที่) */
  async function drive(body) {
    for (let n = 0; ; n++) {
      const { data, error } = await sb.functions.invoke('drive-import', { body });
      if (!error) return data;
      const why = await error.context?.json?.().then(j => j.error).catch(() => '');
      if (n >= 2 || /เฉพาะเจ้าหน้าที่|ไม่ใช่ไฟล์|ลิงก์ไม่ถูกต้อง/.test(why || '')) throw new Error(why || error.message);
      await new Promise(ok => setTimeout(ok, 1500 * (n + 1)));
    }
  }
  async function importDrive(text) {
    const ids = [...new Set([...text.matchAll(/folders\/([\w-]{15,80})/g)].map(m => m[1]))];
    if (!ids.length) return toast('ไม่พบลิงก์โฟลเดอร์ Google Drive', 'err');
    P.busy = true; P.links = text; render(); const list = [], seen = new Set(), todo = [...ids], empty = [];
    try {
      while (todo.length) {
        const id = todo.shift(); if (seen.has(id)) continue; seen.add(id);
        log(`กำลังอ่านรายชื่อไฟล์จาก Google Drive · พบ ${list.length} ไฟล์`);
        const r = await drive({ folder: id }); if (!r.items.length) empty.push(r.title || id);
        r.items.forEach(x => x.folder ? todo.push(x.id) : /\.pdf$/i.test(x.name) && !seen.has(x.id) && (seen.add(x.id), list.push(x)));
      }
      if (!list.length) throw new Error('ไม่พบไฟล์ PDF ในโฟลเดอร์ ตรวจว่าแชร์เป็น "ทุกคนที่มีลิงก์"');
    } catch (e) { P.busy = false; log('นำเข้าจากลิงก์ไม่สำเร็จ: ' + (e.message || e)); render(); return toast(P.log, 'err'); }
    /* ดาวน์โหลดล่วงหน้าครั้งละ 5 ไฟล์ */
    const got = new Map(), ask = i => { if (list[i] && !got.has(i)) { const p = drive({ file: list[i].id }).then(b => b.arrayBuffer()); p.catch(() => {}); got.set(i, p); } return got.get(i); };
    await importPp6(list.map((x, i) => ({ name: x.name, arrayBuffer: async () => { for (let j = i; j < i + 5; j++) ask(j); try { return await ask(i); } finally { got.delete(i - 1); } } })));
    if (empty.length) { log(`${P.log} · โฟลเดอร์ว่าง: ${empty.join(', ')}`); render(); }
  }
  if (k === 'pp6') FORMS.pp6drive = f => importDrive(f.elements.links.value);

  async function importPdfs(files) {
    if (k === 'pp6') return importPp6(files);
    P.busy = true; render();
    let done = 0; const problems = [];
    try {
      await libs();
      for (const file of files) {
        const m = file.name.match(/(25\d\d)-?ม\.?\s*(\d)-ห้อง-?\s*(\d+)/);
        /* ปพ.1 รายคน: ปพ.1-2568-09502.pdf ห้องอ่านจากหัวกระดาษ เช่น 17:6/5 */
        const one1 = k === 'pp1' && !m && file.name.match(/(25\d\d)-(\d{4,6})(?:[ _]*\(?\d{1,2}\)?)?\.pdf$/i);
        if (!m && k !== 'pp1') { problems.push(file.name + ' (ชื่อไฟล์ไม่ตรงรูปแบบ)'); continue; }
        const bytes = new Uint8Array(await file.arrayBuffer());
        const doc = await pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
        const src = await PDFLib.PDFDocument.load(bytes);
        if (k === 'pp1') { const n = await importManifest(file, src, problems, () => log(`กำลังนำเข้า ${file.name} · ${++done}`)); if (n) continue; }
        /* ปี/ห้องจากชื่อไฟล์ ถ้าชื่อไม่บอก (เช่น ไฟล์รวมหลายคน) ใช้ที่อ่านจากหน้าแรกของแต่ละคน */
        const info = new Map();
        if (k === 'pp1' && !(await pageItems(doc, 1)).items.length) { problems.push(`${file.name} (เป็นไฟล์สแกน ให้ใช้ช่อง "นำเข้า ปพ.1 แบบสแกน" ด้านล่าง)`); continue; }
        const pages = new Map(), heads = new Map(), lasts = new Map();
        let current;
        for (let p = 1; p <= doc.numPages; p++) {
          const pg = await pageItems(doc, p), items = pg.items.map(i => i.s);
          let sid;
          if (k === 'pp6') sid = (items.join(' ').match(ID) || [])[1];
          else {
            /* ปพ.1: หน้าแรกของแต่ละคนมีป้าย "เลขประจำตัว..." ตามด้วยเลข หน้าถัดไปเป็นของคนเดิม */
            const j = items.findIndex((t, n) => t.startsWith('เลขประจ') && /^\d{4,6}$/.test(items[n + 1] || ''));
            if (j >= 0) { current = items[j + 1]; if (!heads.has(current)) {
              heads.set(current, pp1Head(pg));
              const c = items.map(t => t.match(/^\d{1,2}:([1-6])\/(\d{1,2})$/)).find(Boolean);
              const ys = [...items.join(' ').matchAll(/(25\d\d)\s*ภาค/g)].map(y => +y[1]);
              info.set(current, { level: c && c[1], room: c && c[2], year: ys.length ? String(Math.max(...ys)) : '' });
            } }
            sid = current;
          }
          if (sid) lasts.set(sid, pg);
          if (!sid) { problems.push(`${file.name} หน้า ${p} (ไม่พบเลขประจำตัว)`); continue; }
          pages.set(sid, [...(pages.get(sid) || []), p - 1]);
        }
        /* ปพ.1: ถ้าจำนวนหน้าของใครต่างจากคนส่วนใหญ่ ไม่นำเข้า เพื่อกันหน้าของคนอื่นปนกัน */
        const sizes = [...pages.values()].map(v => v.length);
        const usual = sizes.slice().sort((a, b) => sizes.filter(x => x === b).length - sizes.filter(x => x === a).length)[0];
        /* ปพ.1 ต้องมีชุดที่และเลขที่ ไฟล์ที่ไม่มีเลข (ยังไม่ได้ออกเลข) ใช้ไม่ได้ */
        if (k === 'pp1' && pages.size && ![...heads.values()].some(Boolean)) { problems.push(`${file.name} (ไม่มีชุดที่/เลขที่ ปพ.1 ใช้ไม่ได้ ไม่ได้นำเข้า)`); continue; }
        if (one1 && (pages.size !== 1 || !pages.has(one1[2]))) { problems.push(`${file.name} (เลขประจำตัวในไฟล์ไม่ตรงกับชื่อไฟล์ ไม่ได้นำเข้า)`); continue; }
        for (const [sid, idx] of pages) {
          if (k === 'pp1' && idx.length !== usual) { problems.push(`${file.name} เลขประจำตัว ${sid} (จำนวนหน้าผิดปกติ ไม่ได้นำเข้า)`); continue; }
          const head = heads.get(sid);
          if (k === 'pp1' && !head) { problems.push(`${file.name} เลขประจำตัว ${sid} (ไม่มีชุดที่/เลขที่ ปพ.1 ไม่ได้นำเข้า)`); continue; }
          const at = info.get(sid) || {}, year = m ? m[1] : one1 ? one1[1] : at.year, level = m ? m[2] : at.level, room = m ? m[3] : at.room;
          if (!year || !level) { problems.push(`${file.name} เลขประจำตัว ${sid} (อ่านปีการศึกษาหรือห้องจากเอกสารไม่ได้ ไม่ได้นำเข้า)`); continue; }
          if (k === 'pp1' && !/^[36]$/.test(level)) { problems.push(`${file.name} เลขประจำตัว ${sid} (เป็น ม.${level} งาน ปพ.1 รับเฉพาะผู้จบ ม.3 และ ม.6 ไม่ได้นำเข้า)`); continue; }
          log(`กำลังนำเข้า ${file.name} · ${done + 1}`);
          const one = await PDFLib.PDFDocument.create();
          (await one.copyPages(src, idx)).forEach(p => one.addPage(p));
          const path = `${year}/${sid}.pdf`;
          must(await sb.storage.from(k).upload(path, new Blob([await one.save()], { type: 'application/pdf' }), { upsert: true, contentType: 'application/pdf' }));
          must(await sb.from(k + '_files').upsert({ sid, year, room: `ม.${level}/${room}`, path, updated_at: new Date().toISOString(), ...(k === 'pp1' ? { pp1_set: head.set, pp1_no: head.no, scan: null } : {}) }));
          if (k === 'pp1') {
            /* ใช้ชื่อจากฐานข้อมูลผู้สำเร็จการศึกษา ถ้ายังไม่มีในรายชื่อค้นหา */
            const st = (S.students || []).find(x => x.sid === sid && String(x.level).includes(level));
            if (st) must(await sb.from('pp6_names').upsert({ sid, name: `${st.prefix || ''}${st.fname} ${st.lname}`.trim() }, { onConflict: 'sid', ignoreDuplicates: true }));
            if (st && st.pp1No && st.pp1No !== head.no) problems.push(`${sid} (เลขที่ ปพ.1 ในไฟล์ ${head.no} ไม่ตรงกับฐานข้อมูล ${st.pp1No})`);
            if (!pp1Summary(lasts.get(sid))) problems.push(`${sid} (ด้านหลังไม่มีหน่วยกิต/เกรดเฉลี่ย ค้นหาได้ แต่พิมพ์ฉบับแทนไม่ได้)`);
          }
          done++;
        }
      }
      log(`นำเข้าแล้ว ${done} คน` + (problems.length ? ' · ตรวจสอบ: ' + problems.join(', ') : ''));
    } catch (e) { log(`นำเข้าได้ ${done} คนแล้วหยุด · ${fail(e)}`); }
    P.busy = false; render(); toast(P.log, /แล้วหยุด|ตรวจสอบ:/.test(P.log) || !done ? 'err' : 'ok');
  }

  async function importNames(file) {
    P.busy = true; render();
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', codepage: 65001 });
      const out = new Map();
      wb.SheetNames.forEach(n => {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' });
        const h = rows.findIndex(r => r.some(c => /เลขประจำตัว(?!ประชาชน)|รหัสนักเรียน|เลขนักเรียน/.test(c)));
        if (h < 0) return;
        const head = rows[h].map(c => String(c).trim());
        const col = re => head.findIndex(c => re.test(c));
        const iSid = col(/เลขประจำตัว(?!ประชาชน)|รหัสนักเรียน|เลขนักเรียน/), iFull = col(/ชื่อ.*สกุล/),
          iPre = col(/คำนำหน้า/), iF = col(/^ชื่อ$/), iL = col(/^(นาม)?สกุล$/);
        rows.slice(h + 1).forEach(r => {
          const sid = String(r[iSid]).trim();
          const name = (iFull >= 0 ? String(r[iFull]) : [iPre, iF, iL].map(i => i >= 0 ? r[i] : '').join(' ')).replace(/\s+/g, ' ').trim();
          if (/^\d+$/.test(sid) && name) out.set(sid, name);
        });
      });
      if (!out.size) throw new Error('ไม่พบคอลัมน์เลขประจำตัวและชื่อในไฟล์');
      const list = [...out].map(([sid, name]) => ({ sid, name }));
      for (let i = 0; i < list.length; i += 500) must(await sb.from('pp6_names').upsert(list.slice(i, i + 500)));
      log(`นำเข้ารายชื่อแล้ว ${list.length} คน`);
    } catch (e) { log(fail(e)); }
    P.busy = false; render();
  }

  IN[k + 'q'] = e => { P.q = e.value; if (k === 'pp1') suggest(); };
  IN[k + 'year'] = e => { P.year = e.value; };
  CH[k + 'room'] = e => { P.room = e.value; };
  CH[k + 'pick'] = e => { e.checked ? P.picked.add(e.dataset.k) : P.picked.delete(e.dataset.k); render(); };
  CH[k + 'files'] = e => { if (e.files.length) importPdfs([...e.files]); };
  CH[k + 'names'] = e => { if (e.files[0]) importNames(e.files[0]); };
  FORMS[k + 'search'] = search;
  ACT[k + 'all'] = () => { P.rows.forEach(r => r.gone || P.picked.add(key(r))); render(); };
  ACT[k + 'get'] = () => download();
  ACT[k + 'live'] = () => download(true);
  if (k === 'pp1') {
    ACT.pp1pick = b => { const p = P.sug[+b.dataset.i]; if (p) pick(p); };
    ACT.pp1show = b => { const r = P.rows.find(x => key(x) === b.dataset.k); if (r) show(r); };
    ACT.pp1hide = b => { const x = P.shown.find(y => key(y.r) === b.dataset.k); if (x) { hide(x); render(); } };
  }
  return view;
}
  window.PPArchive = archive;
  const view = archive('pp6', 'ปพ.6');
  VIEWS.splice(VIEWS.findIndex(v => v[0] === 'grads'), 0, ['pp6', '📄 ปพ.6']);
  VIEW_FN.pp6 = view;
  if (location.hash === '#pp6') U.view = 'pp6';
})();
