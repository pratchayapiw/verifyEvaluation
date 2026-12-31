/* แบบคำร้องขอ ปพ.6 สำหรับพิมพ์ (A4) ใช้ร่วมกันทั้งหน้ากรอกออนไลน์ (pp6form.html) และหน้าเจ้าหน้าที่ */
window.PP6 = {
  /* picks = [{year, term, room}] เช่น "ม.1/8 ปี 2568 ภาค 1, 2" (คำร้องรุ่นแรกไม่มี picks) */
  picks(s) {
    const y = {}; (s.picks || []).forEach(p => { (y[p.year] = y[p.year] || { room: p.room, t: [] }).t.push(p.term); });
    return Object.keys(y).sort().map(k => `${y[k].room} ปีการศึกษา ${k} ภาคเรียนที่ ${y[k].t.join(', ')}`);
  },
  FULL: 'แบบรายงานการพัฒนาคุณภาพผู้เรียนรายบุคคล (ปพ.6)',
  /* o = { logo, fonts, names: { registrar, deputy, director } } */
  html(d, o = {}) {
    const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const L = d.students && d.students.length ? d.students : [{ name: d.name, sid: d.sid, level: d.level, room: d.room }], n = o.names || {};
    const pk = L.some(s => s.picks);
    const day = new Date(d.at).toLocaleDateString('th-TH', { dateStyle: 'long' }), who = x => x ? `( ${e(x)} )` : '( ............................................. )', DATE = 'วันที่ ......../......../..........';
    const box = (t, a, nm, pos) => `<div><b>${t}</b>${a.map(x => `<span><i class="k"></i>${x}</span>`).join('')}<div class="sg">ลงชื่อ ......................................<br>${who(nm)}<br>${pos}<br>${DATE}</div></div>`;
    const term = d.term === 'ทั้งปี' ? 'ทั้งปีการศึกษา' : d.term ? 'ภาคเรียนที่ ' + d.term : '';
    return `<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=820"><title>แบบคำร้องขอ ปพ.6 ${e(d.no)}</title><style>${o.fonts || "@import url('https://fonts.googleapis.com/css2?family=Sarabun:wght@400;700&display=swap');"}
@page{size:A4;margin:12mm 14mm 12mm 17mm}*{box-sizing:border-box}html{background:#e9e7ef;-webkit-text-size-adjust:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0 auto;width:210mm;min-height:297mm;padding:12mm 14mm 12mm 17mm;color:#000;background:#fff;font:${o.fonts ? '16pt/1.15 "THSarabunNew"' : '12pt/1.35 Sarabun'},"TH Sarabun New",Sarabun,sans-serif}
.hd{display:grid;grid-template-columns:19mm 1fr auto;gap:4mm;align-items:center;border-bottom:.5mm solid #000;padding-bottom:2mm;margin-bottom:2mm}.hd img{width:19mm;display:block}h1{font-size:1.12em;line-height:1.15;margin:0}.hd p{margin:.6mm 0 0;font-size:.9em}
.no{border:.25mm solid #000;padding:1.2mm 2mm;font-size:.88em;white-space:nowrap}h2{font-size:1em;margin:2.5mm 0 1mm;padding:.4mm 2mm;background:#ececec;border-left:1.2mm solid #000}p{margin:.6mm 0}
table{width:100%;border-collapse:collapse}th,td{border:.25mm solid #000;padding:.5mm 1.5mm;text-align:left}th{background:#ececec;text-align:center}thead{display:table-header-group}tr{break-inside:avoid}.c{text-align:center}
.sg{text-align:center;line-height:1.3}.req{width:88mm;margin:4mm 0 0 auto;break-inside:avoid}.end{break-inside:avoid}.bx{display:grid;grid-template-columns:repeat(3,1fr);border:.3mm solid #000;font-size:.88em}.bx>div{padding:1.2mm 2mm;display:flex;flex-direction:column}.bx>div+div{border-left:.3mm solid #000}
.bx b{text-align:center;border-bottom:.25mm solid #000;margin:-1.2mm -2mm 1mm;padding:.8mm;background:#ececec}.bx .sg{margin-top:auto;padding-top:8mm;white-space:nowrap}.k{display:inline-block;width:3.6mm;height:3.6mm;border:.3mm solid #000;margin-right:1.5mm;vertical-align:-.4mm}
.rc{border:.3mm solid #000;padding:1.5mm 2.5mm;margin-top:2mm;font-size:.88em}.bar{position:fixed;top:8px;right:8px;z-index:1}.bar button{font:600 16px sans-serif;padding:10px 18px;border:0;border-radius:8px;background:#3d2f86;color:#fff}
@media print{.bar{display:none}html{background:#fff}body{padding:0;margin:0;width:179mm;min-height:0}}</style></head><body>
<div class="bar"><button type="button" onclick="print()">พิมพ์ / บันทึกเป็น PDF</button></div>
<div class="hd"><img src="${o.logo}" alt="ตราโรงเรียน"><div><h1>แบบคำร้องขอ<br>${PP6.FULL}</h1><p>งานวัดและประเมินผลการศึกษา กลุ่มบริหารวิชาการ<br>โรงเรียนวรราชาทินัดดามาตุวิทยา</p></div><div class="no">เลขที่คำร้อง ${e(d.no)}<br>วันที่ ${day}</div></div>
<p><b>เรื่อง</b>&emsp;ขอ${PP6.FULL}<br><b>เรียน</b>&emsp;ผู้อำนวยการโรงเรียนวรราชาทินัดดามาตุวิทยา</p>
<h2>1. ผู้ยื่นคำร้องและความประสงค์</h2><p>ผู้ยื่นคำร้อง <b>${e(d.asker || L[0].name)}</b>&emsp;เกี่ยวข้องเป็น <b>${e(d.relation || 'นักเรียน')}</b>&emsp;โทรศัพท์ <b>${e(d.phone)}</b></p>
<p>ขอเอกสาร${pk ? 'ตามรายการในข้อ 2' : ''}${d.gradYear ? ` ปีการศึกษา <b>${e(d.gradYear)}</b>` : ''} <b>${e(term)}</b>&emsp;คนละ <b>${e(d.copies || 1)}</b> ชุด&emsp;เหตุผล <b>${e(d.reason)}</b></p>
<h2>2. รายชื่อนักเรียน (${L.length} คน)</h2><table><thead><tr><th style="width:12mm">ที่</th><th style="width:26mm">เลขประจำตัว</th><th>ชื่อ–สกุล</th><th style="width:20mm">ชั้นปัจจุบัน</th>${pk ? '<th style="width:66mm">ปพ.6 ที่ขอ</th>' : ''}</tr></thead><tbody>${L.map((s, i) => `<tr><td class="c">${i + 1}</td><td class="c">${e(s.sid)}</td><td>${e(s.name)}</td><td class="c">${e(s.level)}${s.room ? '/' + e(s.room) : ''}</td>${pk ? `<td>${PP6.picks(s).map(e).join('<br>')}</td>` : ''}</tr>`).join('')}</tbody></table>
<div class="sg req">ลงชื่อ ........................................ ผู้ยื่นคำร้อง<br>${who(d.asker || L[0].name)}<br>${DATE}</div>
<div class="end"><h2>3. ความเห็นและการพิจารณา</h2><div class="bx">${box('นายทะเบียน', ['ข้อมูลถูกต้อง', 'ไม่ถูกต้อง ........................'], n.registrar, 'นายทะเบียน')}${box('รองผู้อำนวยการ', ['เห็นควรอนุมัติ', 'ไม่เห็นควร ........................'], n.deputy, 'รองผู้อำนวยการกลุ่มบริหารวิชาการ')}${box('ผู้อำนวยการ', ['อนุมัติ', 'ไม่อนุมัติ ........................'], n.director, 'ผู้อำนวยการโรงเรียน')}</div>
<div class="rc"><b>การรับเอกสาร</b>&ensp;<i class="k"></i>ตรวจบัตรประจำตัวประชาชนแล้ว (กรณีผู้ปกครองหรือผู้รับมอบอำนาจยื่น)<br><span style="display:block;margin-top:3mm">ลงชื่อ ............................................................ ผู้รับเอกสาร&emsp;${DATE}</span></div></div></body></html>`;
  },
  print(d, o) {
    const w = window.open('', '_blank'); if (!w) return false;
    w.document.write(PP6.html(d, o)); w.document.close(); w.focus();
    const go = () => w.document.fonts.ready.then(() => setTimeout(() => { if (!w.closed) w.print(); }, 400));
    w.document.readyState === 'complete' ? go() : w.addEventListener('load', go);
    return true;
  }
};
