/* นำเข้า ปพ.1 แบบสแกน (รุ่นเก่าที่ไม่มีไฟล์จากโปรแกรม) เฉพาะเจ้าหน้าที่ ต้องรัน supabase/pp1_files.sql ก่อนใช้
 * จับคู่ด้านหน้า-ด้านหลัง กรอกข้อมูลค้นหา วางตำแหน่งช่องลงนาม แล้วเก็บเป็น PDF 2 หน้าในคลัง ปพ.1 */
(() => {
  /* ตำแหน่งกลางช่อง เป็นสัดส่วนของหน้า (0-1 นับจากมุมซ้ายบน) ตามแบบพิมพ์ ปพ.1 : พ */
  const POS = { regF: { x: .815, y: .940 }, regB: { x: .799, y: .603 }, dir: { x: .795, y: .678 }, date: { x: .803, y: .720 } };
  const DAY = -.094, YEAR = .107;
  const LABEL = { regF: 'ชื่อนายทะเบียน', regB: 'ชื่อนายทะเบียน', dir: 'ชื่อ ผอ.', date: 'วันที่ออก' };
  const W = 2480, H = 3508, A4 = [595.28, 841.89];
  const Q = { items: [], fronts: [], backs: [], msg: '', busy: false };
  const must = r => { if (r.error) throw r.error; return r.data; };
  const newPos = () => JSON.parse(JSON.stringify(POS));

  /* วางภาพเต็มหน้า A4 (rot = หมุน 180 องศา) แล้วเก็บเป็น JPEG */
  const sheet = async (src, w, h, rot) => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = W; c.height = H; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
    if (rot) { g.translate(W, H); g.rotate(Math.PI); }
    const s = Math.min(W / w, H / h); g.drawImage(src, (W - w * s) / 2, (H - h * s) / 2, w * s, h * s);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88)); c.width = c.height = 0;
    return { blob, url: URL.createObjectURL(blob) };
  };
  async function readPages(files) {
    const out = [];
    for (const f of files) {
      if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
        await PPLibs();
        const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise;
        for (let p = 1; p <= doc.numPages; p++) {
          const pg = await doc.getPage(p), vp = pg.getViewport({ scale: W / pg.getViewport({ scale: 1 }).width }), c = document.createElement('canvas');
          c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
          out.push(await sheet(c, c.width, c.height)); c.width = c.height = 0;
        }
      } else { const b = await createImageBitmap(f); out.push(await sheet(b, b.width, b.height)); b.close(); }
    }
    return out;
  }
  async function flip(im) { const b = await createImageBitmap(im.blob), n = await sheet(b, b.width, b.height, true); b.close(); URL.revokeObjectURL(im.url); return n; }

  async function pair() {
    if (Q.busy) return;
    if (!Q.fronts.length) return toast('เลือกไฟล์ด้านหน้าก่อน', 'err');
    Q.busy = true; Q.msg = 'กำลังอ่านไฟล์สแกน…'; render();
    try {
      const f = await readPages(Q.fronts), b = await readPages(Q.backs), pairs = [];
      if (b.length) {
        if (f.length !== b.length) throw new Error(`ด้านหน้า ${f.length} หน้า แต่ด้านหลัง ${b.length} หน้า ต้องเท่ากัน`);
        for (let i = 0; i < f.length; i++) pairs.push([f[i], await flip(b[i])]);
      } else {
        if (f.length % 2) throw new Error('ไฟล์ที่รวมหน้า–หลังไว้ด้วยกันต้องมีจำนวนหน้าเป็นเลขคู่');
        for (let i = 0; i < f.length; i += 2) pairs.push([f[i], f[i + 1]]);
      }
      pairs.forEach(([x, y]) => Q.items.push({ id: crypto.randomUUID(), front: x, back: y, d: { level: '6', year: '' }, blank: true, ok: false, pos: newPos() }));
      Q.fronts = []; Q.backs = []; Q.msg = `อ่านแล้ว ${pairs.length} คน ตรวจว่าเลขที่ด้านหน้ากับด้านหลังตรงกัน แล้วกรอกข้อมูล`;
    } catch (e) { Q.msg = 'อ่านไฟล์ไม่สำเร็จ: ' + (e.message || e); }
    Q.busy = false; render();
  }

  const F = [['sid', 'เลขประจำตัวนักเรียน', 'inputmode="numeric"'], ['name', 'ชื่อ–สกุล', ''], ['year', 'ปีการศึกษาที่จบ', 'inputmode="numeric" maxlength="4"'], ['room', 'ห้อง (ถ้าทราบ)', 'inputmode="numeric" maxlength="2"'], ['set', 'ชุดที่ (5 หลัก)', 'inputmode="numeric" maxlength="5"'], ['no', 'เลขที่ ปพ.1', 'inputmode="numeric" maxlength="7"']];
  const tag = (it, k) => `<span data-scandrag="${it.id}" data-k="${k}" style="position:absolute;left:${it.pos[k].x * 100}%;top:${it.pos[k].y * 100}%;transform:translate(-50%,-100%);background:rgba(255,231,150,.9);color:#3d2f86;border-bottom:2px solid #b45095;font-size:11px;line-height:1.3;padding:0 6px;cursor:move;touch-action:none;user-select:none;white-space:nowrap">${LABEL[k]}</span>`;
  const pic = (it, side, keys) => `<figure style="margin:0;flex:1 1 300px;max-width:460px"><figcaption class="small">${side === 'front' ? 'ด้านหน้า' : 'ด้านหลัง'} <button type="button" class="btn sm" data-act="scanflip" data-id="${it.id}" data-side="${side}">หมุน 180°</button></figcaption>
    <div style="position:relative;border:1px solid var(--line)"><img src="${it[side].url}" alt="ปพ.1 ${side === 'front' ? 'ด้านหน้า' : 'ด้านหลัง'}" draggable="false" style="display:block;width:100%">${it.blank ? keys.map(k => tag(it, k)).join('') : ''}</div></figure>`;
  function view() {
    return `<details class="card" style="margin-top:16px" ${Q.items.length || Q.msg ? 'open' : ''}><summary><b>🖨️ นำเข้า ปพ.1 แบบสแกน (รุ่นเก่า) (กดเพื่อเปิด)</b></summary>
      <div class="grid g3"><div><label for="scan-f">1. ด้านหน้า (JPG/PNG/PDF เลือกได้หลายไฟล์)</label><input id="scan-f" type="file" accept="image/*,.pdf" multiple data-ch="scanf" ${Q.busy ? 'disabled' : ''}><span class="small">${Q.fronts.length ? esc(Q.fronts.map(f => f.name).join(', ')) : ''}</span></div>
      <div><label for="scan-b">2. ด้านหลัง เรียงลำดับเดียวกัน (ระบบหมุน 180° ให้)</label><input id="scan-b" type="file" accept="image/*,.pdf" multiple data-ch="scanb" ${Q.busy ? 'disabled' : ''}><span class="small">${Q.backs.length ? esc(Q.backs.map(f => f.name).join(', ')) : ''}</span></div></div>
      <p class="muted small">ถ้าไฟล์เดียวมีหน้าสลับหลังอยู่แล้ว ใส่ช่อง 1 ช่องเดียว</p>
      <button type="button" class="btn btn-primary" data-act="scanpair" ${Q.busy ? 'disabled' : ''}>จับคู่หน้า–หลัง</button>
      <p role="status">${esc(Q.msg)}</p>
      ${Q.items.map((it, n) => `<div style="border-top:1px solid var(--line);padding:12px 0"><b>คนที่ ${n + 1}</b>
        <div class="grid g3">${F.map(([k, l, x]) => `<div><label for="scan-${k}-${it.id}">${l}</label><input id="scan-${k}-${it.id}" data-in="scanin" data-id="${it.id}" data-f="${k}" value="${esc(it.d[k])}" ${x}></div>`).join('')}
        <div><label for="scan-l-${it.id}">ระดับ</label><select id="scan-l-${it.id}" data-ch="scanlevel" data-id="${it.id}"><option value="6" ${it.d.level === '6' ? 'selected' : ''}>ม.6</option><option value="3" ${it.d.level === '3' ? 'selected' : ''}>ม.3</option></select></div></div>
        <p><label><input type="checkbox" data-ch="scanblank" data-id="${it.id}" ${it.blank ? 'checked' : ''}> ช่องลงนามในสแกนว่างอยู่ ให้ระบบพิมพ์ชื่อและวันที่ตอนออกฉบับแทน (ลากป้ายสีเหลืองให้ตรงเส้นประได้)</label></p>
        <p><label><input type="checkbox" data-ch="scanok" data-id="${it.id}" ${it.ok ? 'checked' : ''}> ตรวจแล้ว เลขที่ด้านหน้าและด้านหลังเป็นของคนเดียวกัน</label></p>
        <div class="row" style="align-items:flex-start">${pic(it, 'front', ['regF'])}${pic(it, 'back', ['regB', 'dir', 'date'])}</div>
        <div class="row" style="margin-top:8px"><button type="button" class="btn btn-green" data-act="scansave" data-id="${it.id}" ${Q.busy ? 'disabled' : ''}>บันทึกเข้าคลัง ปพ.1</button><button type="button" class="btn" data-act="scandrop" data-id="${it.id}">เอาออก</button></div></div>`).join('')}</details>`;
  }
  const get = id => Q.items.find(i => i.id === id);
  const drop = it => { URL.revokeObjectURL(it.front.url); URL.revokeObjectURL(it.back.url); Q.items = Q.items.filter(i => i !== it); };

  async function save(it) {
    if (Q.busy) return;
    const d = Object.fromEntries(Object.entries(it.d).map(([k, v]) => [k, String(v || '').replace(/\s+/g, ' ').trim()]));
    if (!/^\d{4,6}$/.test(d.sid || '') || !d.name || !/^25\d\d$/.test(d.year)) return toast('กรอกเลขประจำตัว ชื่อ–สกุล และปีการศึกษา (25xx) ให้ครบ', 'err');
    if (!/^\d{5}$/.test(d.set || '') || !/^\d{6,7}$/.test(d.no || '')) return toast('ชุดที่ต้องเป็นเลข 5 หลัก และเลขที่ 6–7 หลัก', 'err');
    if (!it.ok) return toast('ติ๊กยืนยันว่าตรวจเลขที่ด้านหน้าและด้านหลังแล้ว', 'err');
    Q.busy = true; render();
    try {
      const used = must(await sb.from('pp1_files').select('sid,year').eq('pp1_set', d.set).eq('pp1_no', d.no)).find(r => r.sid !== d.sid || r.year !== d.year);
      if (used) throw new Error(`ชุดที่/เลขที่นี้เป็นของเลขประจำตัว ${used.sid} ปี ${used.year} อยู่แล้ว`);
      const known = must(await sb.from('pp6_names').select('name').eq('sid', d.sid))[0];
      if (known && known.name.replace(/\s+/g, '') !== d.name.replace(/\s+/g, '')) throw new Error(`เลขประจำตัว ${d.sid} ในระบบเป็นชื่อ "${known.name}" ตรวจสอบก่อนบันทึก`);
      const old = must(await sb.from('pp1_files').select('sid').eq('sid', d.sid).eq('year', d.year));
      if (old.length && !confirm(`มีไฟล์ ปพ.1 ของ ${d.sid} ปี ${d.year} อยู่แล้ว ต้องการแทนที่หรือไม่`)) { Q.busy = false; return render(); }
      await PPLibs();
      const pdf = await PDFLib.PDFDocument.create();
      for (const im of [it.front, it.back]) pdf.addPage(A4).drawImage(await pdf.embedJpg(await im.blob.arrayBuffer()), { x: 0, y: 0, width: A4[0], height: A4[1] });
      const path = `${d.year}/${d.sid}.pdf`;
      must(await sb.storage.from('pp1').upload(path, new Blob([await pdf.save()], { type: 'application/pdf' }), { upsert: true, contentType: 'application/pdf' }));
      must(await sb.from('pp1_files').upsert({ sid: d.sid, year: d.year, room: `ม.${d.level}/${d.room || '-'}`, path, pp1_set: d.set, pp1_no: d.no, scan: { blank: it.blank, pos: it.pos }, updated_at: new Date().toISOString() }));
      if (!known) must(await sb.from('pp6_names').insert({ sid: d.sid, name: d.name }));
      drop(it); Q.msg = `บันทึก ${d.name} แล้ว ค้นหาได้ในช่องค้นหาไฟล์ ปพ.1`; toast(Q.msg);
    } catch (e) { toast('บันทึกไม่สำเร็จ: ' + (e.message || e), 'err'); }
    Q.busy = false; render();
  }

  /* พิมพ์ชื่อและวันที่ลงช่องว่างของสแกน (ไม่พิมพ์ลายเซ็น ลงนามจริงบนกระดาษ) */
  async function fill(pdf, scan, textImage, when, names) {
    if (!scan.blank) return false;
    const pages = pdf.getPages(), pos = { ...newPos(), ...(scan.pos || {}) };
    const put = async (p, text, x, y) => {
      if (!text) return;
      const { width, height } = p.getSize(), t = await textImage(pdf, text, 96, '#000'), s = 10.5 / 96;
      p.drawImage(t.img, { x: x * width - t.w * s / 2, y: height * (1 - y) + 1 - (t.h - t.base) * s, width: t.w * s, height: t.h * s });
    };
    const [day, month, year] = when.replace('พ.ศ.', '').trim().split(/\s+/), back = pages[1];
    await put(pages[0], names.registrar, pos.regF.x, pos.regF.y);
    await put(back, names.registrar, pos.regB.x, pos.regB.y);
    await put(back, names.director, pos.dir.x, pos.dir.y);
    await put(back, day, pos.date.x + DAY, pos.date.y); await put(back, month, pos.date.x, pos.date.y); await put(back, year, pos.date.x + YEAR, pos.date.y);
    return true;
  }

  let drag = null;
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest && e.target.closest('[data-scandrag]'); if (!el) return;
    e.preventDefault(); drag = { el, it: get(el.dataset.scandrag), k: el.dataset.k, r: el.parentElement.getBoundingClientRect(), x: e.clientX, y: e.clientY };
    drag.from = { ...drag.it.pos[drag.k] };
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return;
    const c = v => Math.min(.99, Math.max(.01, v)), p = drag.it.pos[drag.k];
    p.x = c(drag.from.x + (e.clientX - drag.x) / drag.r.width); p.y = c(drag.from.y + (e.clientY - drag.y) / drag.r.height);
    drag.el.style.left = p.x * 100 + '%'; drag.el.style.top = p.y * 100 + '%';
  });
  ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => { drag = null; }));

  CH.scanf = e => { Q.fronts = [...e.files]; };
  CH.scanb = e => { Q.backs = [...e.files]; };
  IN.scanin = e => { get(e.dataset.id).d[e.dataset.f] = e.value; };
  CH.scanlevel = e => { get(e.dataset.id).d.level = e.value; };
  CH.scanblank = e => { get(e.dataset.id).blank = e.checked; render(); };
  CH.scanok = e => { get(e.dataset.id).ok = e.checked; };
  ACT.scanpair = pair;
  ACT.scanflip = async b => { const it = get(b.dataset.id); it[b.dataset.side] = await flip(it[b.dataset.side]); render(); };
  ACT.scandrop = b => { drop(get(b.dataset.id)); render(); };
  ACT.scansave = b => save(get(b.dataset.id));
  window.PPScan = { view, fill };
})();
