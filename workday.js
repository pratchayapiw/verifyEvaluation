/* วันทำการสำหรับออก ปพ.1: ไม่ออกในวันเสาร์ อาทิตย์ วันหยุดราชการ และนอกเวลาทำการ
 * วันหยุดที่ตรงวันเดิมทุกปีและวันชดเชย (ตรงเสาร์-อาทิตย์) คำนวณให้ วันพระใหญ่และวันหยุดพิเศษเพิ่ม/แก้ได้ในหน้า ปพ.1
 * S.settings.work = { open:'08:30', close:'16:30', days:[{d:'2027-05-20', n:'วันวิสาขบูชา'}] } ถ้าชื่อมีคำว่า "ทำงาน" = วันนั้นเป็นวันทำการ */
window.WorkDay = (() => {
  const FIXED = { '01-01': 'วันขึ้นปีใหม่', '04-06': 'วันจักรี', '04-13': 'วันสงกรานต์', '04-14': 'วันสงกรานต์', '04-15': 'วันสงกรานต์', '05-04': 'วันฉัตรมงคล', '06-03': 'วันเฉลิมพระชนมพรรษาพระบรมราชินี', '07-28': 'วันเฉลิมพระชนมพรรษา ร.10', '08-12': 'วันแม่แห่งชาติ', '10-13': 'วันนวมินทรมหาราช', '10-23': 'วันปิยมหาราช', '12-05': 'วันพ่อแห่งชาติ', '12-10': 'วันรัฐธรรมนูญ', '12-31': 'วันสิ้นปี' };
  const DAYS = [{ d: '2027-02-21', n: 'วันมาฆบูชา' }, { d: '2027-05-20', n: 'วันวิสาขบูชา' }, { d: '2027-07-18', n: 'วันอาสาฬหบูชา' }, { d: '2027-07-19', n: 'วันเข้าพรรษา' }];
  const p2 = n => String(n).padStart(2, '0'), iso = t => `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`, noon = d => new Date(d + 'T12:00:00');
  const plus = (d, n) => { const t = noon(d); t.setDate(t.getDate() + n); return iso(t); }, weekend = d => [0, 6].includes(noon(d).getDay());
  const conf = () => { const w = S.settings.work || {}, ok = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || ''); return { open: ok(w.open) ? w.open : '08:30', close: ok(w.close) && w.close > (ok(w.open) ? w.open : '08:30') ? w.close : '16:30', days: Array.isArray(w.days) ? w.days : DAYS }; };
  /* วันหยุดทั้งปี รวมวันชดเชย: วันหยุดที่ตรงเสาร์-อาทิตย์เลื่อนไปวันทำการถัดไป */
  function year(y) {
    const m = new Map(), work = new Set(), subs = [];
    Object.entries(FIXED).forEach(([k, n]) => m.set(`${y}-${k}`, n));
    m.set(`${y - 1}-12-31`, FIXED['12-31']);
    conf().days.filter(x => String(x.d).startsWith(y + '-')).forEach(x => /ทำงาน/.test(x.n) ? work.add(x.d) : m.set(x.d, x.n || 'วันหยุด'));
    [...m].filter(([d]) => weekend(d)).sort().forEach(([d, n]) => { let t = d; do t = plus(t, 1); while (weekend(t) || m.has(t)); m.set(t, 'ชดเชย' + n); });
    work.forEach(d => m.delete(d));
    return m;
  }
  /* เหตุที่ไม่ใช่วันทำการ ('' = วันทำการ) */
  const off = d => conf().days.some(x => x.d === d && /ทำงาน/.test(x.n)) ? '' : year(+d.slice(0, 4)).get(d) || (weekend(d) ? 'วัน' + noon(d).toLocaleDateString('th-TH', { weekday: 'long' }).replace(/^วัน/, '') : '');
  /* เวลาทำการที่ใกล้ที่สุดตั้งแต่ t เป็นต้นไป */
  function next(t) {
    const c = conf(), hm = `${p2(t.getHours())}:${p2(t.getMinutes())}`; let d = iso(t);
    if (!off(d) && hm >= c.open && hm <= c.close) return new Date(t);
    if (!off(d) && hm < c.open) return new Date(`${d}T${c.open}:00`);
    do d = plus(d, 1); while (off(d));
    return new Date(`${d}T${c.open}:00`);
  }
  /* เหตุที่เวลานี้ออก ปพ. ไม่ได้ */
  const why = t => { const c = conf(), hm = `${p2(t.getHours())}:${p2(t.getMinutes())}`; return off(iso(t)) || (hm < c.open || hm > c.close ? `นอกเวลาทำการ (${c.open}–${c.close} น.)` : ''); };
  const text = () => conf().days.map(x => { const [y, m, d] = x.d.split('-'); return `${+d}/${+m}/${+y + 543} ${x.n}`; }).join('\n');
  const parse = s => { const bad = [], days = []; thaiDigits(s).split('\n').map(l => l.trim()).filter(Boolean).forEach(l => { const m = l.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})\s*(.*)$/), d = m && `${+m[3] > 2400 ? +m[3] - 543 : +m[3]}-${p2(m[2])}-${p2(m[1])}`; m && !isNaN(noon(d)) && iso(noon(d)) === d ? days.push({ d, n: m[4] || 'วันหยุด' }) : bad.push(l); }); return { days: days.sort((a, b) => a.d.localeCompare(b.d)), bad }; };
  return { conf, year, off, next, why, iso, text, parse };
})();
