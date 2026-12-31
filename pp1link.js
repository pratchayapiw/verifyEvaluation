/* เชื่อมงานตรวจสอบวุฒิกับคลัง ปพ.1 และทะเบียนคำร้อง (เฉพาะเจ้าหน้าที่)
 * 1) หน้าตรวจสอบวุฒิแสดงภาพ ปพ.1 ข้างเอกสารที่หน่วยงานส่งมาโดยไม่ต้องกดปุ่ม
 * 2) ตรวจคำร้องขอ ปพ.1 กับฐานข้อมูลผู้สำเร็จการศึกษา
 * 3) แจ้งว่าเคยออก ปพ.1 ฉบับแทน พร้อมครั้งที่ วันที่ และเวลาที่เจ้าหน้าที่พิมพ์ */
(() => {
  const must = r => { if (r.error) throw r.error; return r.data; };
  const lvl = v => (String(v || '').match(/[36]/) || [''])[0];
  const acYear = iso => /^\d{4}-/.test(iso || '') ? String(+iso.slice(0, 4) + 542) : '';
  const flat = s => String(s || '').replace(/\s+/g, ' ').trim();

  /* ---------- 3) ครั้งที่ออกฉบับแทน ---------- */
  /* เวลาพิมพ์ล่าสุดของคำร้อง: พิมพ์ซ้ำในคำร้องเดิมนับเป็นครั้งเดิม */
  const printedAt = d => d.printed?.at || (d.log || []).filter(l => /^พิมพ์ ปพ\.1 ฉบับแทน/.test(l.act)).pop()?.at || '';
  /* ครั้งที่ = ลำดับการยื่นของคนเดียวกันระดับเดียวกัน · วันที่และเวลา = ตอนพิมพ์ ปพ.1 (ยังไม่พิมพ์ใช้เวลาปัจจุบัน) · เจ้าหน้าที่แก้ทับได้ (d.note) */
  const samePerson = (d, sid, level, name) => d.type !== 'pp6' && (sid && d.sid ? sidKey(d.sid) === sidKey(sid) : !!name && normName(d.name) === normName(name)) && (!lvl(level) || !lvl(d.level) || lvl(d.level) === lvl(level));
  const noteOf = (rows, d) => {
    const n = rows.filter(x => samePerson(x, d.sid, d.level, d.name)).sort((a, b) => String(a.at).localeCompare(String(b.at))).findIndex(x => x.id === d.id) + 1;
    return { d, n: d.note?.n || Math.max(n, 1), at: WorkDay.next(new Date(d.note?.at || printedAt(d) || Date.now())).toISOString(), edited: !!d.note };
  };
  const issues = (rows, sid, level) => rows.filter(d => d.sid && samePerson(d, sid, level) && printedAt(d)).map(d => noteOf(rows, d)).sort((a, b) => a.n - b.n);
  /* ข้อความในแบบคำร้องและหน้าทะเบียน */
  const noteLine = x => { const t = new Date(x.at); return `ยื่นคำร้องขอ ปพ.1 แทนฉบับ${x.d.kind === 'ชำรุด' ? 'ชำรุด' : 'สูญหาย'} ครั้งที่ ${x.n} วันที่ ${t.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })} เวลา ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}น.`; };
  const noteText = x => { const t = new Date(x.at); return `ยื่นคำร้องขอระเบียนแสดงผลการเรียน (ปพ.1) แทนฉบับ${x.d.kind === 'ชำรุด' ? 'ชำรุด' : 'สูญหาย'} ครั้งที่ ${x.n} วันที่ ${t.toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })} เวลา ${t.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.`; };

  /* ---------- 2) ตรวจคำร้องกับฐานข้อมูล ---------- */
  function check(d) {
    const from = dbFromYear(), same = S.students.filter(s => d.sid && sidKey(s.sid) === sidKey(d.sid));
    const s = same.find(x => lvl(x.level) === lvl(d.level)) || same[0];
    if (!s) {
      const byName = S.students.filter(x => normName(x.fname + x.lname) === normName(d.name))[0];
      if (byName) return { ok: false, head: 'ไม่ตรงกับฐานข้อมูล', rows: [['เลขประจำตัว', d.sid || '-', byName.sid, false]], s: byName };
      return { ok: null, head: `ไม่พบในฐานข้อมูลผู้จบ${d.gradYear && +d.gradYear < from ? ` (ฐานข้อมูลเริ่มปี ${from})` : ''} ให้ตรวจกับทะเบียน ปพ.1 เล่มจริง`, rows: [] };
    }
    const f = d.printed, rows = [
      ['ชื่อ-สกุล', d.name, flat(fullName(s)), normName(d.name) === normName(s.fname + s.lname)],
      ['ระดับ', d.level, s.level, lvl(d.level) === lvl(s.level)],
      ['ปีการศึกษาที่จบ', d.gradYear || '-', acYear(s.gradDate) || '-', !!d.gradYear && thaiDigits(d.gradYear).trim() === acYear(s.gradDate)]
    ];
    if (d.cid && s.cid) rows.push(['เลขประจำตัวประชาชน', maskCid(d.cid), maskCid(s.cid), PPId.norm(d.cid) === PPId.norm(s.cid)]);
    const file = FILES.get(fkey(d.sid, d.level)) || f && { pp1_set: f.set, pp1_no: f.no };
    if (file) rows.push(['ปพ.1 ชุดที่/เลขที่', `${file.pp1_set || '-'} / ${file.pp1_no || '-'}`, `${s.pp1Set || '-'} / ${s.pp1No || '-'}`, digits(file.pp1_no) === digits(s.pp1No) && +digits(file.pp1_set) === +digits(s.pp1Set)]);
    else rows.push(['ปพ.1 ชุดที่/เลขที่', 'ยังไม่มีไฟล์ในคลัง', `${s.pp1Set || '-'} / ${s.pp1No || '-'}`, null]);
    const bad = rows.filter(r => r[3] === false).length;
    return { ok: bad ? false : rows.some(r => r[3] === null) ? null : true, head: bad ? `ไม่ตรงกับฐานข้อมูล ${bad} รายการ` : rows.some(r => r[3] === null) ? 'ข้อมูลบุคคลตรง แต่ยังเทียบเลขที่ ปพ.1 กับไฟล์ไม่ได้' : 'ข้อมูลตรงกับฐานข้อมูลครบ', rows, s };
  }
  function checkHTML(d) {
    const c = check(d), k = c.ok === true ? 'ok' : c.ok === false ? 'danger' : 'warn';
    return `<div class="small" style="margin:6px 0"><span class="badge ${k}" style="white-space:normal">${c.ok === true ? '✓' : '⚠️'} ${esc(c.head)}</span>${c.ok !== true && c.rows.length ? `<ul style="margin:4px 0 0;padding-left:20px">${c.rows.filter(r => r[3] !== true).map(r => `<li>${esc(r[0])}: คำร้อง <b>${esc(r[1])}</b> · ฐานข้อมูล <b>${esc(r[2])}</b></li>`).join('')}</ul>` : ''}</div>`;
  }
  /* ชุดที่/เลขที่จากคลังไฟล์ สำหรับคำร้องทั้งหมดในทะเบียน */
  const FILES = new Map(), fkey = (sid, level) => sidKey(sid) + '|' + lvl(level);
  async function loadFiles(rows) {
    const sids = [...new Set(rows.map(d => String(d.sid || '')).filter(Boolean))]; if (!sids.length) return;
    FILES.clear();
    for (let i = 0; i < sids.length; i += 200) must(await sb.from('pp1_files').select('sid,year,room,pp1_set,pp1_no').in('sid', sids.slice(i, i + 200))).forEach(f => FILES.set(fkey(f.sid, f.room.split('/')[0]), f));
  }

  /* ---------- 1) แสดง ปพ.1 เทียบในหน้าตรวจสอบวุฒิ ---------- */
  const cache = new Map(), KEEP = 16;
  /* แปลงไฟล์เป็นภาพครั้งเดียวแล้วเก็บไว้ชั่วคราว ล้างของเก่าที่ไม่ได้แสดงอยู่ */
  const images = (k, get, name) => {
    if (!cache.has(k)) {
      cache.set(k, (async () => {
        await PPLibs(); /* ใช้ตัวอ่าน PDF ชุดเดียวกับคลัง ปพ.1 */
        const blob = await get(), out = [];
        if (/pdf/i.test(blob.type) || /\.pdf$/i.test(name)) {
          const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise;
          for (let p = 1; p <= Math.min(doc.numPages, 12); p++) {
            const pg = await doc.getPage(p), vp = pg.getViewport({ scale: 1400 / pg.getViewport({ scale: 1 }).width }), c = document.createElement('canvas');
            c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
            out.push(URL.createObjectURL(await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88)))); c.width = c.height = 0;
          }
          doc.destroy();
        } else if (/^image\//.test(blob.type) || /\.(jpe?g|png|webp|gif)$/i.test(name)) out.push(URL.createObjectURL(blob));
        return out;
      })());
      cache.get(k).catch(() => cache.delete(k));
      for (const [old, pr] of cache) { if (cache.size <= KEEP) break; if (old === k) continue; cache.delete(old); pr.then(us => { if (!us.some(u => document.querySelector(`img[src="${u}"]`))) us.forEach(u => URL.revokeObjectURL(u)); }, () => {}); }
    }
    return cache.get(k);
  };
  const pagesHTML = (us, alt) => us.map((u, i) => `<a href="${u}" target="_blank" rel="noopener" title="เปิดภาพเต็ม"><img src="${u}" alt="${esc(alt)} หน้า ${i + 1}"></a>`).join('');
  const box = el => el.querySelector('.cmp-school .cmp-pages');
  let near = null;
  async function fill(el) {
    const { sid, level, year, r: rid } = el.dataset, r = getReq(rid); if (!r) return;
    const incoming = el.querySelector('.cmp-in .cmp-pages');
    if (incoming) (async () => {
      const all = [];
      for (const [i, a] of r.attachments.entries()) if (a.data || a.path) {
        try { const us = await images(`in|${r.id}|${a.path || i + a.name}`, () => a.path && CLOUD ? cloudDownload('attachments', a.path) : dataURLtoBlob(a.data), a.name); all.push(us.length ? pagesHTML(us, a.name) : `<p class="small muted">${esc(a.name)} แสดงเป็นภาพไม่ได้ ให้ดาวน์โหลดด้านบน</p>`); }
        catch (e) { all.push(`<p class="small muted">เปิด ${esc(a.name)} ไม่สำเร็จ</p>`); }
      }
      if (incoming.isConnected) incoming.innerHTML = all.join('') || '<p class="small muted">ไม่มีไฟล์ที่แสดงได้</p>';
    })();
    try {
      let rows = must(await sb.from('pp1_files').select('sid,year,room,path,pp1_set,pp1_no').in('sid', [...new Set([sid, sidKey(sid), sidKey(sid).padStart(5, '0')])])).filter(f => !lvl(level) || f.room.startsWith('ม.' + lvl(level)));
      rows.sort((a, b) => (b.year === year) - (a.year === year) || b.year.localeCompare(a.year));
      const f = rows[0], head = el.querySelector('.cmp-head');
      if (!f) { el.classList.add('is-empty'); box(el).innerHTML = ''; head.innerHTML = '<span class="muted">ยังไม่มีไฟล์ ปพ.1 ของคนนี้ในคลัง (นำเข้าได้ที่เมนู ปพ.1 ชำรุด/สูญหาย)</span>'; return; }
      const us = await images('pp1|' + f.path, async () => must(await sb.storage.from('pp1').download(f.path)), 'x.pdf');
      const st = getStu(el.dataset.s), warn = [];
      if (year && f.year !== year) warn.push(`ปีในคลัง ${f.year} ไม่ตรงกับปีที่จบ ${year}`);
      if (st && st.pp1No && f.pp1_no && digits(st.pp1No) !== digits(f.pp1_no)) warn.push(`เลขที่ในคลัง ${f.pp1_no} ไม่ตรงกับฐานข้อมูล ${st.pp1No}`);
      let who = '';
      if (!st) { const n = must(await sb.from('pp6_names').select('sid,name').in('sid', [f.sid]))[0]; who = `<b>${esc(n?.name || f.sid)}</b> · <span class="badge warn" style="white-space:normal">ค้นจากเลขประจำตัวในหนังสือ ตรวจชื่อให้ตรงก่อน</span> · `; }
      if (!el.isConnected) return;
      head.innerHTML = `${who}${esc(f.room.replace('/-', ''))} · ปีการศึกษา ${esc(f.year)} · ชุดที่ ${esc(f.pp1_set || '-')} เลขที่ ${esc(f.pp1_no || '-')}${warn.map(w => ` <span class="badge danger" style="white-space:normal">⚠️ ${esc(w)}</span>`).join('')}`;
      box(el).innerHTML = pagesHTML(us, 'ปพ.1 ' + f.sid);
    } catch (e) { if (el.isConnected) box(el).innerHTML = `<p class="small" role="status">เปิด ปพ.1 ไม่สำเร็จ: ${esc(e.message || e)}</p>`; }
  }
  /* หมายเหตุฉบับแทนในช่องหมายเหตุของแต่ละคน */
  async function fillNotes(els) {
    try {
      const sids = [...new Set(els.flatMap(e => [e.dataset.sid, sidKey(e.dataset.sid), sidKey(e.dataset.sid).padStart(5, '0')]))];
      const rows = must(await sb.from('pp1_requests').select('id,data').in('data->>sid', sids)).map(x => x.data);
      els.forEach(e => {
        const list = issues(rows, e.dataset.sid, e.dataset.level); if (!list.length || !e.isConnected) return;
        const r = getReq(e.dataset.r), p = r && r.persons[+e.dataset.i], last = noteText(list[list.length - 1]);
        e.innerHTML = `<div class="notice warn small" style="margin:6px 0 0;padding:8px 10px"><b>เคยออก ปพ.1 ฉบับแทน</b>${list.map(x => `<div>${esc(noteText(x))}${x.d.printed?.date ? `<br><span class="muted">วันที่ออกบนเอกสาร ${esc(x.d.printed.date)}</span>` : ''}</div>`).join('')}
          ${p && r.status !== 'replied' && !(p.note || '').includes(last) ? `<button type="button" class="btn btn-outline sm" style="margin-top:6px" data-act="pp1note" data-r="${esc(r.id)}" data-i="${esc(e.dataset.i)}" data-t="${esc(last)}">ใส่ในหมายเหตุหนังสือตอบ</button>` : ''}</div>`;
      });
    } catch (e) { els.forEach(x => { x.innerHTML = '<div class="small muted">ตรวจประวัติฉบับแทนไม่สำเร็จ</div>'; }); }
  }
  let due = 0;
  const wake = () => { if (due) return; due = setTimeout(() => {
    due = 0; near?.disconnect();
    near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); fill(e.target); } }), { rootMargin: '500px' });
    document.querySelectorAll('.pp1cmp').forEach(e => near.observe(e));
    const notes = [...document.querySelectorAll('[data-pp1again]')]; if (notes.length) fillNotes(notes);
  }, 0); };
  const target = (p, s) => ({ sid: (s && s.sid) || p.sid || '', level: (s && s.level) || p.level || '', year: s ? acYear(s.gradDate) : '' });
  function row(p, s, r) {
    const t = target(p, s); if (!CLOUD || !t.sid) return '';
    wake();
    const files = (r.attachments || []).some(a => a.data || a.path);
    return `<tr class="pp1cmp-row"><td colspan="7"><div class="pp1cmp${files ? ' two' : ''}" data-r="${esc(r.id)}" data-s="${esc(s ? s.id : '')}" data-sid="${esc(t.sid)}" data-level="${esc(t.level)}" data-year="${esc(t.year)}">
      ${files ? `<section class="cmp-in"><div class="cmp-t"><b>เอกสารที่หน่วยงานส่งมา</b></div><div class="cmp-pages" tabindex="0" aria-label="เอกสารที่หน่วยงานส่งมา"><p class="small muted">กำลังเปิดเอกสาร…</p></div></section>` : ''}
      <section class="cmp-school"><div class="cmp-t"><b>ปพ.1 ของโรงเรียน: ${esc(pName(p))}</b><div class="cmp-head small"></div></div><div class="cmp-pages" tabindex="0" aria-label="ปพ.1 ของ ${esc(pName(p))}"><p class="small muted">กำลังเปิด ปพ.1…</p></div></section></div></td></tr>`;
  }
  const slot = (p, s, r, i) => { const t = target(p, s); return CLOUD && t.sid ? `<div data-pp1again data-r="${esc(r.id)}" data-i="${i}" data-sid="${esc(t.sid)}" data-level="${esc(t.level)}"></div>` : ''; };
  ACT.pp1note = b => {
    const p = getReq(b.dataset.r)?.persons[+b.dataset.i]; if (!p) return;
    p.note = [p.note, b.dataset.t].filter(Boolean).join(' '); save(); render(); toast('ใส่หมายเหตุในหนังสือตอบแล้ว');
  };
  window.PPLink = { noteOf, noteLine, row, slot, checkHTML, check, loadFiles, issues, noteText };
})();
