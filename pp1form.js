/* แบบคำร้องขอ ปพ.1 กรณีชำรุด/สูญหาย (A4 หน้าเดียว) ใช้ทั้งแบบเปล่าและแบบเติมข้อมูลจากคำร้อง
 * พิมพ์หรือบันทึกเป็น PDF จากหน้าต่างพิมพ์ของเบราว์เซอร์ */
/* เลขประจำตัวประชาชนและโทรศัพท์ของคำร้อง ปพ.1 (บังคับกรอก) · นักเรียนไม่มีสัญชาติไทยใช้เลข G + 12 หลัก */
window.PPId = {
  norm: v => { const g = thaiDigits(String(v || '')).trim().toUpperCase().startsWith('G'); return g ? 'G' + digits(v) : cidOf(v); },
  ok: v => { const c = PPId.norm(v); return cidOk(c) || /^G\d{12}$/.test(c); },
  phoneOk: v => /^0\d{8,9}$/.test(digits(v)),
  show: v => { const c = PPId.norm(v); return c.length === 13 ? [c[0], c.slice(1, 5), c.slice(5, 10), c.slice(10, 12), c[12]].join('-') : c; },
  /* เลขจากฐานข้อมูลผู้จบ เมื่อเลขประจำตัวนักเรียนและระดับตรงกัน */
  fromDb: d => { const s = d.sid && d.level && S.students.find(x => sidKey(x.sid) === sidKey(d.sid) && x.level === d.level); return s && (!d.name || normName(d.name) === normName(s.fname + s.lname)) ? s.cid || '' : ''; },
  /* ผ่านเมื่อเลขถูกหลัก หรือตรงกับฐานข้อมูล */
  good: d => !!d.cid && (PPId.ok(d.cid) || PPId.norm(d.cid) === PPId.norm(PPId.fromDb(d))),
  miss: d => [...(PPId.good(d) ? [] : ['เลขประจำตัวประชาชน']), ...(PPId.phoneOk(d.phone) ? [] : ['โทรศัพท์'])]
};
(() => {
  /* ระยะบรรทัดกำหนดเป็นมิลลิเมตรทุกส่วน เพื่อให้ทุกเบราว์เซอร์จัดหน้าเท่ากัน · ที่เหลือท้ายหน้ากระจายเป็นช่องไฟระหว่างส่วนเท่า ๆ กัน */
  const CSS = `@page{size:A4;margin:12mm 17mm}*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:#e9e7ef;font:16pt/6.7mm "THSarabunNew","TH Sarabun New",Sarabun,sans-serif;color:#000}
.sheet{width:210mm;height:297mm;margin:0 auto 12px;padding:12mm 17mm;background:#fff}
.pg{width:176mm;height:272mm;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}
.hd{display:grid;grid-template-columns:20mm 1fr 52mm;gap:4mm;align-items:center;border-bottom:.5mm solid #000;padding-bottom:2.5mm}.hd img{width:20mm;display:block}
h1{font-size:20pt;line-height:7.6mm;margin:0}.hd p{margin:.6mm 0 0;font-size:14pt;line-height:5.4mm}.no{border:.25mm solid #000;padding:1mm 2mm 1.6mm;font-size:14pt}
.f{display:flex;align-items:flex-end;gap:1.5mm;flex:1;min-width:0;white-space:nowrap}.f i{flex:1;font-style:normal;border-bottom:.3mm dotted #000;height:6.5mm;line-height:6mm;padding:0 1.5mm;overflow:hidden}
.r{display:flex;gap:4mm}.r+.r{margin-top:.6mm}.t{margin:0;text-align:center;white-space:nowrap}.w2{flex:2}
h2{font-size:16pt;margin:0 0 1mm;padding:0 2mm;background:#ececec;border-left:1.2mm solid #000;line-height:7mm}
.k{display:inline-block;width:4mm;height:4mm;border:.3mm solid #000;vertical-align:-.5mm;overflow:hidden;margin-right:1.6mm;text-align:center;font:bold 9pt/3.5mm Arial,sans-serif}
.docs{display:grid;grid-template-columns:1fr 1fr;gap:0 6mm}.sg{text-align:center;white-space:nowrap}.sg>div{height:6.5mm;line-height:6.5mm}.req{width:88mm;margin-left:auto;padding-top:13.4mm}.req>div:first-child{height:8mm;line-height:8mm}
.bx{display:grid;grid-template-columns:repeat(3,1fr);border:.3mm solid #000;font-size:14pt}.bx>div+div{border-left:.3mm solid #000}
.bx b{display:block;text-align:center;border-bottom:.25mm solid #000;line-height:6.6mm;background:#ececec}.ck{height:26mm;padding:1mm 2mm 0;line-height:6.1mm;white-space:nowrap}.ck>div{height:6.1mm}.bx .sg{padding:6mm 0 1.4mm}.bx .sg>div{height:6mm;line-height:6mm}
.nt{font-size:14pt;gap:2mm;white-space:nowrap}.bar{text-align:center;padding:10px;font:15px/1.5 sans-serif}.bar button{font:600 16px sans-serif;padding:12px 18px;border:0;border-radius:8px;background:#3d2f86;color:#fff}
@media print{html,body{background:#fff}.bar{display:none}.sheet{width:auto;height:auto;margin:0;padding:0}.pg{break-inside:avoid}}`;
  const f = (label, v, tail = '', cls = '') => `<div class="f ${cls}"><span>${label}</span><i>${esc(v || '')}</i>${tail ? `<span>${tail}</span>` : ''}</div>`;
  const k = (on, t) => `<span><span class="k">${on ? '✓' : ''}</span>${t}</span>`;
  const DATE = 'วันที่ ......../......../..........';
  const LINE = '...............................................';
  const who = n => n ? `( ${esc(n.replace(/\s+/g, ' ').trim())} )` : '( ........................................... )';
  const REQ = [['สำเนาบัตรประจำตัวประชาชน', 'สำเนาบัตรประชาชน'], ['รูปถ่าย 3 × 4 ซม. (ปพ. รุ่นเก่า 2 นิ้ว)', 'รูปถ่าย'], ['ใบแจ้งความ (กรณีสูญหาย)', 'ใบแจ้งความ'], ['ปพ.1 ฉบับเดิม (กรณีชำรุด)', 'ปพ.1 ฉบับที่ชำรุด'], ['หนังสือมอบอำนาจและสำเนาบัตรผู้ยื่นแทน', 'หนังสือมอบอำนาจ'], ['หลักฐานเปลี่ยนชื่อ–สกุล (ถ้ามี)', '']];
  /* d = คำร้อง ({} = แบบเปล่า), n = ชื่อผู้ลงนาม */
  function html(d, n, logo, fonts) {
    /* คำร้องที่บันทึกแล้ว: ช่องที่ไม่ได้กรอก ระบบใส่ "-" ให้ · แบบเปล่าเว้นว่างไว้เขียน */
    d = { ...d }; ['proxy', 'phone', 'sid', 'gradYear'].forEach(x => { if (/^[\s\-–—.]*$/.test(d[x] || '')) d[x] = ''; });
    const dash = v => v || (d.no ? '-' : '');
    const docs = d.docs || [], at = d.at ? new Date(d.at).toLocaleDateString('th-TH', { dateStyle: 'long' }) : '', lv = String(d.level || ''), at2 = d.again ? new Date(d.again.at) : null;
    const box = (title, checks, name, pos) => `<div><b>${title}</b><div class="ck">${checks.map(c => `<div>${c}</div>`).join('')}</div><div class="sg"><div>ลงชื่อ ......................................</div><div>${who(name)}</div><div>${pos}</div><div>${DATE}</div></div></div>`;
    return `<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=820"><title>แบบคำร้องขอ ปพ.1${d.no ? ' ' + esc(d.no) : ''}</title><style>${fonts}${CSS}</style></head><body>
<div class="bar"><button type="button" onclick="print()">พิมพ์ / บันทึกเป็น PDF</button></div>
<div class="sheet"><div class="pg"><div class="hd"><img src="${logo}" alt="ตราโรงเรียน"><div><h1>แบบคำร้องขอระเบียนแสดงผลการเรียน (ปพ.1)<br>กรณีชำรุด / สูญหาย</h1><p>งานวัดและประเมินผลการศึกษา กลุ่มบริหารวิชาการ<br>โรงเรียนวรราชาทินัดดามาตุวิทยา</p></div>
<div class="no">${f('เลขที่คำร้อง', d.no)}${f('วันที่', at)}</div></div>
<div><b>เรื่อง</b>&emsp;ขอระเบียนแสดงผลการเรียน (ปพ.1) ฉบับออกให้แทน กรณี${d.kind ? esc(d.kind) : 'ชำรุด / สูญหาย'}<br><b>เรียน</b>&emsp;ผู้อำนวยการโรงเรียนวรราชาทินัดดามาตุวิทยา</div>
<section><h2>1. ข้อมูลเจ้าของเอกสาร</h2>
<div class="r">${f('ชื่อ–สกุล (นาย/นาง/นางสาว)', d.name)}</div>
<div class="r">${f('เลขประจำตัวนักเรียน', dash(d.sid))}${f('เลขประจำตัวประชาชน', d.cid ? PPId.show(d.cid) : '', '', 'w2')}</div>
<div class="r"><div>สำเร็จการศึกษาระดับ&ensp;${k(/3/.test(lv), 'ม.3')}&ensp;${k(/6/.test(lv), 'ม.6')}</div>${f('ปีการศึกษา', dash(d.gradYear))}${f('โทรศัพท์', dash(d.phone))}</div>
<div class="r">${f('ผู้ยื่นแทน (ถ้ามี) ชื่อ–สกุล', dash(d.proxy), '', 'w2')}${f('เกี่ยวข้องเป็น', d.proxy ? '' : dash(''))}</div>
</section><section><h2>2. ความประสงค์</h2>
<div class="r"><div>ขอระเบียนแสดงผลการเรียน (ปพ.1) ฉบับออกให้แทน เนื่องจากฉบับเดิม&ensp;${k(d.kind === 'ชำรุด', 'ชำรุด')}&ensp;${k(d.kind === 'สูญหาย', 'สูญหาย')}</div></div>
</section><section><h2>3. หลักฐานประกอบคำร้อง</h2><div class="docs">${REQ.map(([t, key]) => k(key && docs.includes(key), t)).join('')}</div></section>
<p class="t">ข้าพเจ้าขอรับรองว่าข้อความข้างต้นเป็นความจริง และหากพบฉบับเดิมที่สูญหาย จะนำส่งคืนโรงเรียน</p>
<div class="sg req"><div>ลงชื่อ ................................................ ผู้ยื่นคำร้อง</div><div>${who(d.proxy || d.name)}</div><div>${DATE}</div></div>
<section><h2>4. ความเห็นและการพิจารณา</h2>
<div class="bx">${box('นายทะเบียน', [k(0, 'หลักฐานครบ ข้อมูลตรงกับทะเบียน'), k(0, 'ไม่ครบ/ไม่ตรง ....................'), 'ปพ.1 เดิม ชุดที่ ....................', 'เลขที่ ....................................'], n.registrar, 'นายทะเบียน')}
${box('รองผู้อำนวยการ', [k(0, 'เห็นควรอนุมัติ'), k(0, 'ไม่เห็นควร เนื่องจาก'), LINE, LINE], n.deputy, 'รองผู้อำนวยการกลุ่มบริหารวิชาการ')}
${box('ผู้อำนวยการ', [k(0, 'อนุมัติ'), k(0, 'ไม่อนุมัติ เนื่องจาก'), LINE, LINE], n.director, 'ผู้อำนวยการโรงเรียน')}</div></section>
<div><div class="r nt"><b>หมายเหตุ</b>${d.again?.line ? `<span>${esc(d.again.line)}</span></div>` : `${d.kind ? `<span>ยื่นคำร้องขอ ปพ.1 แทนฉบับ${esc(d.kind)}</span>` : `${k(0, 'ยื่นคำร้องขอ ปพ.1 แทนฉบับชำรุด')}${k(0, 'ยื่นคำร้องขอ ปพ.1 แทนฉบับสูญหาย')}<span>(เลือกอย่างใดอย่างหนึ่ง)</span></div><div class="r nt">`}${f('ครั้งที่', d.again?.n)}${f('วันที่', at2 && at2.toLocaleDateString('th-TH', { dateStyle: 'long' }), '', 'w2')}${f('เวลา', at2 && at2.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }), 'น.')}</div>`}</div>
</div></div></body></html>`;
  }
  const fontCss = () => [...document.styleSheets].flatMap(s => { try { return [...s.cssRules]; } catch (e) { return []; } }).filter(r => r instanceof CSSFontFaceRule && /THSarabunNew/.test(r.cssText)).map(r => r.cssText).join('');
  const build = d => html(d, { registrar: signers().registrar?.name, deputy: signers().deputy?.name, director: S.settings.director }, document.querySelector('.brand-logo')?.src || '', fontCss());
  /* iPhone/iPad: Safari ย่อหน้าเว็บและใส่ขอบกับ URL เองตอนพิมพ์ จึงส่ง PDF ขนาด A4 จริงให้พิมพ์แทน */
  const isApple = w => (/iP(hone|ad|od)/.test(w.navigator.userAgent) || w.navigator.platform === 'MacIntel' && w.navigator.maxTouchPoints > 1);
  /* วาดแผ่น .sheet ตามตำแหน่งที่เบราว์เซอร์จัดไว้จริง (พื้น เส้น ภาพ ข้อความบรรทัดเดียว) ลงภาพ 300 dpi */
  function draw(w) {
    const sh = w.document.querySelector('.sheet'), o = sh.getBoundingClientRect(), z = 2480 / o.width, c = w.document.createElement('canvas'), g = c.getContext('2d');
    c.width = 2480; c.height = 3508; g.fillStyle = '#fff'; g.fillRect(0, 0, 2480, 3508); g.scale(z, z); g.translate(-o.left, -o.top);
    const walk = el => {
      const q = w.getComputedStyle(el), b = el.getBoundingClientRect();
      if (el !== sh && q.backgroundColor !== 'rgba(0, 0, 0, 0)') { g.fillStyle = q.backgroundColor; g.fillRect(b.left, b.top, b.width, b.height); }
      if (el.tagName === 'IMG') g.drawImage(el, b.left, b.top, b.width, b.height);
      [['Top', 0, 0, 1, 0], ['Bottom', 0, 1, 1, 1], ['Left', 0, 0, 0, 1], ['Right', 1, 0, 1, 1]].forEach(([s, x1, y1, x2, y2]) => {
        const n = parseFloat(q[`border${s}Width`]), h = n / 2 * (s === 'Top' || s === 'Left' ? 1 : -1), v = s === 'Left' || s === 'Right'; if (!n) return;
        g.beginPath(); g.lineWidth = n; g.strokeStyle = q[`border${s}Color`]; g.setLineDash(q[`border${s}Style`] === 'dotted' ? [n, n] : []);
        g.moveTo(b.left + b.width * x1 + (v ? h : 0), b.top + b.height * y1 + (v ? 0 : h)); g.lineTo(b.left + b.width * x2 + (v ? h : 0), b.top + b.height * y2 + (v ? 0 : h)); g.stroke();
      });
      el.childNodes.forEach(t => {
        if (t.nodeType === 1) return walk(t);
        const s = t.nodeType === 3 ? t.data.replace(/[ \n\t]+/g, ' ').replace(/^ | $/g, '') : ''; if (!s) return;
        const rg = w.document.createRange(); rg.selectNodeContents(t); const p = rg.getBoundingClientRect(); if (!p.width) return;
        g.font = `${q.fontWeight} ${q.fontSize} ${q.fontFamily}`; g.fillStyle = q.color; const m = g.measureText(s), up = m.fontBoundingBoxAscent, dn = m.fontBoundingBoxDescent;
        g.fillText(s, p.left, p.top + p.height * up / (up + dn));
      });
    };
    walk(sh); return c;
  }
  /* PDF A4 หน้าเดียวจากภาพ JPEG */
  function pdfOf(jpg, W, H) {
    const te = new TextEncoder(), parts = [], off = []; let n = 0; const put = x => { const b = typeof x === 'string' ? te.encode(x) : x; parts.push(b); n += b.length; }, obj = x => { off.push(n); put(`${off.length} 0 obj\n${x}`); };
    const op = 'q 595.276 0 0 841.89 0 0 cm /I Do Q';
    put('%PDF-1.4\n'); obj('<</Type/Catalog/Pages 2 0 R>>\nendobj\n'); obj('<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n');
    obj('<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.276 841.89]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>\nendobj\n'); obj(`<</Length ${op.length}>>\nstream\n${op}\nendstream\nendobj\n`);
    obj(`<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`); put(jpg); put('\nendstream\nendobj\n');
    const x = n; put(`xref\n0 6\n0000000000 65535 f \n${off.map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  async function sharePdf(w, no) {
    const bar = w.document.querySelector('.bar'), btn = bar.querySelector('button');
    try {
      await Promise.all([...w.document.images].map(i => i.decode().catch(() => {})));
      const c = draw(w), jpg = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .95)), W = c.width, H = c.height; c.width = c.height = 0;
      const file = new w.File([pdfOf(new Uint8Array(await jpg.arrayBuffer()), W, H)], `แบบคำร้องขอ_ปพ1${no ? '_' + no : ''}.pdf`, { type: 'application/pdf' });
      const open = () => { w.location.href = w.URL.createObjectURL(file); };
      btn.removeAttribute('onclick');
      btn.onclick = () => w.navigator.canShare?.({ files: [file] }) ? w.navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') open(); }) : open();
      const p = w.document.createElement('div'); p.textContent = 'กดปุ่มด้านบน แล้วเลือก "พิมพ์" หรือ "บันทึกไปยังไฟล์" เอกสารจะเต็มหน้า A4'; bar.append(p);
    } catch (e) { w.print(); }
  }
  function print(d = {}) {
    const w = window.open('', '_blank');
    if (!w) return toast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ ให้อนุญาตป๊อปอัป', 'err');
    w.document.write(build(d)); w.document.close(); w.focus();
    w.document.fonts.ready.then(() => setTimeout(() => { if (!w.closed) isApple(w) ? sharePdf(w, d.no) : w.print(); }, 300));
  }
  ACT.pp1blank = () => print();
  /* บัญชีคำร้อง ปพ.1 เรียงตามลำดับที่มายื่น (A4 แนวนอน) */
  function ledger(title, head, rows) {
    const w = window.open('', '_blank');
    if (!w) return toast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ ให้อนุญาตป๊อปอัป', 'err');
    w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title><style>${fontCss()}@page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font:14pt/1.15 "THSarabunNew","TH Sarabun New",Sarabun,sans-serif;margin:0;color:#000}h1{font-size:18pt;margin:0;text-align:center}p{margin:0 0 3mm;text-align:center}table{width:100%;border-collapse:collapse}th,td{border:.25mm solid #000;padding:.8mm 1.4mm;text-align:left;vertical-align:top}th{background:#ececec;text-align:center}thead{display:table-header-group}tr{break-inside:avoid}.bar{text-align:center;padding:10px}.bar button{font:600 16px sans-serif;padding:10px 18px}@media print{.bar{display:none}}</style></head><body>
<div class="bar"><button type="button" onclick="print()">พิมพ์ / บันทึกเป็น PDF</button></div><h1>${esc(title)}</h1><p>งานวัดและประเมินผลการศึกษา โรงเรียนวรราชาทินัดดามาตุวิทยา</p>
<table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`);
    w.document.close(); w.focus(); w.document.fonts.ready.then(() => setTimeout(() => w.print(), 300));
  }
  const six = d => { if (!PP6.print(d, { logo: document.querySelector('.brand-logo')?.src || 'logo.png', fonts: fontCss(), names: { registrar: signers().registrar?.name, deputy: signers().deputy?.name, director: S.settings.director } })) toast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ ให้อนุญาตป๊อปอัป', 'err'); };
  window.PPForm = { six, print, build, ledger };
})();
