/* แบบคำร้องขอ ปพ.1 กรณีชำรุด/สูญหาย (A4 หน้าเดียว) ใช้ทั้งแบบเปล่าและแบบเติมข้อมูลจากคำร้อง
 * พิมพ์หรือบันทึกเป็น PDF จากหน้าต่างพิมพ์ของเบราว์เซอร์ */
(() => {
  const CSS = `@page{size:A4;margin:9mm 14mm 9mm 17mm}*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:#e9e7ef;font:16pt/1.15 "THSarabunNew","TH Sarabun New",Sarabun,sans-serif;color:#000}
/* แผ่นกระดาษบนจอ = A4 และขอบเท่ากับ @page · เนื้อหา .pg ใช้ขนาดเดียวกันทั้งบนจอและตอนพิมพ์ ตัวอย่างจึงตรงกับเอกสารจริง */
.sheet{width:210mm;height:297mm;margin:0 auto 12px;padding:9mm 14mm 9mm 17mm;background:#fff}
.pg{width:179mm;height:263mm;display:flex;flex-direction:column;gap:1mm;line-height:1.1;overflow:hidden}
.hd{display:grid;grid-template-columns:19mm 1fr 52mm;gap:4mm;align-items:center;border-bottom:.5mm solid #000;padding-bottom:2mm}.hd img{width:17mm;display:block}
h1{font-size:20pt;line-height:1.05;margin:0}.hd p{margin:.6mm 0 0;font-size:14pt;line-height:1.05}.no{border:.25mm solid #000;padding:1.2mm 2mm;font-size:14pt}
.f{display:flex;align-items:flex-end;gap:1.5mm;flex:1;min-width:0;white-space:nowrap}.f i{flex:1;font-style:normal;border-bottom:.3mm dotted #000;min-height:5.6mm;line-height:1.1;padding:0 1.5mm;overflow:hidden}
.r{display:flex;gap:4mm}.t{margin:0;text-indent:14mm}.w2{flex:2}
h2{font-size:16pt;margin:.6mm 0 0;padding:.4mm 2mm;background:#ececec;border-left:1.2mm solid #000;line-height:1.15}
.k{display:inline-block;width:4mm;height:4mm;border:.3mm solid #000;vertical-align:-.5mm;overflow:hidden;margin-right:1.6mm;text-align:center;font:bold 9pt/3.5mm Arial,sans-serif}
.docs{display:grid;grid-template-columns:1fr 1fr;gap:.6mm 6mm}.sg{text-align:center;line-height:1.18}.sg .f{justify-content:center}.req{width:88mm;margin:1mm 0 0 auto}
.bx{display:grid;grid-template-columns:repeat(3,1fr);border:.3mm solid #000}.bx>div{padding:1.4mm 2mm 1.6mm;display:flex;flex-direction:column;font-size:14pt}.bx>div+div{border-left:.3mm solid #000}
.bx b{text-align:center;border-bottom:.25mm solid #000;margin:-1.4mm -2mm 1.2mm;padding:.8mm;background:#ececec}.bx .sg{margin-top:auto;padding-top:6mm;white-space:nowrap}.bx .f i{min-height:5.6mm}
.end{border:.3mm solid #000;padding:1.4mm 2.5mm;font-size:14pt}.nt{font-size:14pt;gap:2mm;white-space:nowrap;align-items:flex-end}.bar{text-align:center;padding:10px}.bar button{font:600 16px sans-serif;padding:10px 18px;border:0;border-radius:8px;background:#3d2f86;color:#fff}
@media print{html,body{background:#fff}.bar{display:none}.sheet{width:auto;height:auto;margin:0;padding:0}.pg{break-inside:avoid}}`;
  const f = (label, v, tail = '', cls = '') => `<div class="f ${cls}"><span>${label}</span><i>${esc(v || '')}</i>${tail ? `<span>${tail}</span>` : ''}</div>`;
  const k = (on, t) => `<span><span class="k">${on ? '✓' : ''}</span>${t}</span>`;
  const DATE = 'วันที่ ......../......../..........';
  const who = n => n ? `( ${esc(n.replace(/\s+/g, ' ').trim())} )` : '( ........................................... )';
  const REQ = [['สำเนาบัตรประจำตัวประชาชน', 'สำเนาบัตรประชาชน'], ['รูปถ่าย 3 × 4 ซม. (ปพ. รุ่นเก่า 2 นิ้ว)', 'รูปถ่าย'], ['ใบแจ้งความ (กรณีสูญหาย)', 'ใบแจ้งความ'], ['ปพ.1 ฉบับเดิม (กรณีชำรุด)', 'ปพ.1 ฉบับที่ชำรุด'], ['หนังสือมอบอำนาจและสำเนาบัตรผู้ยื่นแทน', 'หนังสือมอบอำนาจ'], ['หลักฐานเปลี่ยนชื่อ–สกุล (ถ้ามี)', '']];
  /* d = คำร้อง ({} = แบบเปล่า), n = ชื่อผู้ลงนาม */
  function html(d, n, logo, fonts) {
    const docs = d.docs || [], at = d.at ? new Date(d.at).toLocaleDateString('th-TH', { dateStyle: 'long' }) : '', lv = String(d.level || ''), at2 = d.again ? new Date(d.again.at) : null;
    const box = (title, checks, name, pos) => `<div><b>${title}</b>${checks}<div class="sg">ลงชื่อ ......................................<br>${who(name)}<br>${pos}<br>${DATE}</div></div>`;
    return `<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=820"><title>แบบคำร้องขอ ปพ.1${d.no ? ' ' + esc(d.no) : ''}</title><style>${fonts}${CSS}</style></head><body>
<div class="bar"><button type="button" onclick="print()">พิมพ์ / บันทึกเป็น PDF</button></div>
<div class="sheet"><div class="pg"><div class="hd"><img src="${logo}" alt="ตราโรงเรียน"><div><h1>แบบคำร้องขอระเบียนแสดงผลการเรียน (ปพ.1)<br>กรณีชำรุด / สูญหาย (ผู้จบ ม.3 และ ม.6)</h1><p>งานวัดและประเมินผลการศึกษา กลุ่มบริหารวิชาการ<br>โรงเรียนวรราชาทินัดดามาตุวิทยา</p></div>
<div class="no">${f('เลขที่คำร้อง', d.no)}${f('วันที่', at)}</div></div>
<div><b>เรื่อง</b>&emsp;ขอระเบียนแสดงผลการเรียน (ปพ.1) ฉบับออกให้แทน กรณี${d.kind ? esc(d.kind) : 'ชำรุด / สูญหาย'}<br><b>เรียน</b>&emsp;ผู้อำนวยการโรงเรียนวรราชาทินัดดามาตุวิทยา</div>
<h2>1. ข้อมูลเจ้าของเอกสาร</h2>
<div class="r">${f('ชื่อ–สกุล (นาย/นาง/นางสาว)', d.name)}</div>
<div class="r">${f('เลขประจำตัวนักเรียน', d.sid)}${f('เลขประจำตัวประชาชน', '', '', 'w2')}</div>
<div class="r"><div>สำเร็จการศึกษาระดับ&ensp;${k(/3/.test(lv), 'ม.3')}&ensp;${k(/6/.test(lv), 'ม.6')}</div>${f('ปีการศึกษา', d.gradYear)}${f('โทรศัพท์', d.phone)}</div>
<div class="r">${f('ผู้ยื่นแทน (ถ้ามี) ชื่อ–สกุล', d.proxy, '', 'w2')}${f('เกี่ยวข้องเป็น', '')}</div>
<h2>2. ความประสงค์</h2>
<div class="r"><div>ขอระเบียนแสดงผลการเรียน (ปพ.1) ฉบับออกให้แทน เนื่องจากฉบับเดิม&ensp;${k(d.kind === 'ชำรุด', 'ชำรุด')}&ensp;${k(d.kind === 'สูญหาย', 'สูญหาย')}</div></div>
<h2>3. หลักฐานประกอบคำร้อง</h2><div class="docs">${REQ.map(([t, key]) => k(key && docs.includes(key), t)).join('')}</div>
<p class="t">ข้าพเจ้าขอรับรองว่าข้อความข้างต้นเป็นความจริง และหากพบฉบับเดิมที่สูญหาย จะนำส่งคืนโรงเรียน</p>
<div class="sg req">ลงชื่อ ................................................ ผู้ยื่นคำร้อง<br>${who(d.proxy || d.name)}<br>${DATE}</div>
<h2>4. ความเห็นและการพิจารณา</h2>
<div class="bx" style="flex:1">${box('นายทะเบียน', `${k(0, 'หลักฐานครบ ข้อมูลตรงกับทะเบียน')}${k(0, 'ไม่ครบ/ไม่ตรง ....................')}<span>ปพ.1 เดิม ชุดที่ ....................</span><span>เลขที่ ....................................</span>`, n.registrar, 'นายทะเบียน')}
${box('รองผู้อำนวยการ', `${k(0, 'เห็นควรอนุมัติ')}${k(0, 'ไม่เห็นควร เนื่องจาก')}<span>...............................................</span>`, n.deputy, 'รองผู้อำนวยการกลุ่มบริหารวิชาการ')}
${box('ผู้อำนวยการ', `${k(0, 'อนุมัติ')}${k(0, 'ไม่อนุมัติ เนื่องจาก')}<span>...............................................</span>`, n.director, 'ผู้อำนวยการโรงเรียน')}</div>
<div class="end"><b>การรับเอกสาร</b>&ensp;ข้าพเจ้าได้รับ ปพ.1 ฉบับออกให้แทนเรียบร้อยแล้ว<div class="r" style="margin-top:1mm">${f('ลงชื่อ', '', 'ผู้รับ', 'w2')}<span>${DATE}</span></div></div>
<div class="r nt"><b>หมายเหตุ</b>${d.again?.line ? `<span>${esc(d.again.line)}</span></div>` : `${d.kind ? `<span>ยื่นคำร้องขอ ปพ.1 แทนฉบับ${esc(d.kind)}</span>` : `${k(0, 'ยื่นคำร้องขอ ปพ.1 แทนฉบับชำรุด')}${k(0, 'ยื่นคำร้องขอ ปพ.1 แทนฉบับสูญหาย')}<span>(เลือกอย่างใดอย่างหนึ่ง)</span></div><div class="r nt">`}${f('ครั้งที่', d.again?.n)}${f('วันที่', at2 && at2.toLocaleDateString('th-TH', { dateStyle: 'long' }), '', 'w2')}${f('เวลา', at2 && at2.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }), 'น.')}</div>`}
</div></div></body></html>`;
  }
  const fontCss = () => [...document.styleSheets].flatMap(s => { try { return [...s.cssRules]; } catch (e) { return []; } }).filter(r => r instanceof CSSFontFaceRule && /THSarabunNew/.test(r.cssText)).map(r => r.cssText).join('');
  const build = d => html(d, { registrar: signers().registrar?.name, deputy: signers().deputy?.name, director: S.settings.director }, document.querySelector('.brand-logo')?.src || '', fontCss());
  function print(d = {}) {
    const w = window.open('', '_blank');
    if (!w) return toast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ ให้อนุญาตป๊อปอัป', 'err');
    w.document.write(build(d)); w.document.close(); w.focus();
    w.document.fonts.ready.then(() => setTimeout(() => w.print(), 300));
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
