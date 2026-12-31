/* อ่าน ปพ.6 ที่พิมพ์จากโปรแกรมงานทะเบียน (Crystal Reports)
 * ไฟล์ชุดนี้บอกรหัสสระ/วรรณยุกต์ผิด (คัดลอกข้อความออกมาแล้วเพี้ยน) จึงเทียบจากรูปตัวอักษรที่ฝังในไฟล์แทน
 * window.PP6Read.pages(bytes) -> [{page, sid, name, year, term, room, no, bad}] */
(() => {
  /* ลายนิ้วมือรูปตัวอักษร TH Sarabun PSK (ตัวปกติ) -> อักษรที่ถูกต้อง */
  const MARKS = { '6b33ce5d': '\u0e34', '14ba8d7b': '\u0e34', '4bfa8c45': '\u0e35', 'dcaa7913': '\u0e35', 'b43a7a05': '\u0e37', '72493c87': '\u0e37', '04ef13b1': '\u0e36', '1f657b30': '\u0e31', '2cb9b510': '\u0e31', 'aded9f95': '\u0e4c', 'cbbf4be0': '\u0e4c', 'b13f7267': '\u0e4c', '490989ca': '\u0e38', '16d6ac5a': '\u0e39', '7c1ee781': '\u0e49', '1f7184c7': '\u0e49', '49754142': '\u0e49', '5e81cc66': '\u0e47', '78b395ad': '\u0e47', '0a5eb772': '\u0e4d', 'b8178881': '\u0e48', '9748e7ce': '\u0e48', '7e5faf9a': '\u0e48', '57f58fb3': '\u0e48', '5f4f3d57': '\u0e4a', '681d07ad': '\u0e4a', 'ab35b155': '\u0e4b', 'f40c003b': '\u0e3a' };
  /* อักขระแปลกปลอมที่พิมพ์ทับตัวอื่นในต้นฉบับ ตัดออกแล้วแจ้งให้ตรวจ */
  const STRAY = new Set(['3a789e6b']);
  const u16 = (b, o) => b[o] << 8 | b[o + 1], u32 = (b, o) => u16(b, o) * 65536 + u16(b, o + 2);
  const fnv = b => { let h = 0x811c9dc5; for (const x of b) h = Math.imul(h ^ x, 0x01000193) >>> 0; return h.toString(16).padStart(8, '0'); };
  function font(b) {
    const T = {}; for (let i = 0, n = u16(b, 4); i < n; i++) { const o = 12 + i * 16; T[String.fromCharCode(...b.slice(o, o + 4))] = u32(b, o + 8); }
    const long = u16(b, T.head + 50), nh = u16(b, T['hhea'] + 34), map = new Map();
    for (let i = 0, n = u16(b, T.cmap + 2); i < n; i++) {
      const s = T.cmap + u32(b, T.cmap + 4 + i * 8 + 4), f = u16(b, s);
      if (f === 0) for (let c = 0; c < 256; c++) { if (b[s + 6 + c]) map.set(c, b[s + 6 + c]); }
      else if (f === 4) for (let k = 0, sc = u16(b, s + 6) / 2; k < sc; k++) {
        const e = u16(b, s + 14 + k * 2), st = u16(b, s + 16 + sc * 2 + k * 2), d = u16(b, s + 16 + sc * 4 + k * 2), ro = s + 16 + sc * 6 + k * 2, r = u16(b, ro);
        for (let c = st; c <= e && c < 0xffff; c++) { const g = r ? u16(b, ro + r + (c - st) * 2) : c; if (g || !r) map.set(c & 0xff, (g + d) & 0xffff); }
      }
    }
    const loc = g => T.glyf + (long ? u32(b, T.loca + g * 4) : u16(b, T.loca + g * 2) * 2);
    return code => { const g = map.get(code); return g === undefined ? null : { w: u16(b, T.hmtx + Math.min(g, nh - 1) * 4), data: b.subarray(loc(g), loc(g + 1)) }; };
  }
  const hex = (n, l) => n.toString(16).padStart(l, '0');
  /* สร้างตารางอักษรใหม่ให้ทุกฟอนต์ในสำเนาที่ใช้อ่าน (ไม่แตะไฟล์ที่เก็บเข้าคลัง) */
  async function readable(bytes, unknown) {
    const { PDFDocument, PDFName, PDFDict, PDFRawStream, decodePDFRawStream } = PDFLib, doc = await PDFDocument.load(bytes), ctx = doc.context;
    for (const [, o] of ctx.enumerateIndirectObjects()) {
      if (!(o instanceof PDFDict) || o.get(PDFName.of('Type')) !== PDFName.of('Font')) continue;
      const fd = o.lookup(PDFName.of('FontDescriptor')), ff = fd && fd.lookup(PDFName.of('FontFile2')), tu = o.lookup(PDFName.of('ToUnicode'));
      if (!(ff instanceof PDFRawStream) || !(tu instanceof PDFRawStream)) continue;
      const g = font(decodePDFRawStream(ff).decode()), old = new TextDecoder('latin1').decode(decodePDFRawStream(tu).decode()), bold = /Bold/.test(String(o.get(PDFName.of('BaseFont')))), out = [];
      for (const m of old.matchAll(/<(\w\w)>\s*<\w\w>\s*<(\w{4})>/g)) {
        const c = parseInt(m[1], 16), x = g(c); let u = m[2];
        if (x && x.data.length) { const k = fnv(x.data); if (MARKS[k]) u = hex(MARKS[k].charCodeAt(0), 4); else if (!x.w || STRAY.has(k)) { u = 'fffd'; if (!bold) unknown.set(k, x.data); } }
        out.push(`<${m[1]}> <${u}>`);
      }
      const body = `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /X def 1 begincodespacerange <00> <ff> endcodespacerange\n` +
        Array.from({ length: Math.ceil(out.length / 100) }, (_, i) => { const p = out.slice(i * 100, i * 100 + 100); return `${p.length} beginbfchar\n${p.join('\n')}\nendbfchar\n`; }).join('') + 'endcmap CMapName currentdict /CMap defineresource pop end end';
      o.set(PDFName.of('ToUnicode'), ctx.register(ctx.flateStream(body)));
    }
    return doc.save();
  }
  /* ํ + (วรรณยุกต์) + า = ำ */
  const am = s => s.replace(/\u0e4d([\u0e48-\u0e4b]?)\u0e32/g, '$1\u0e33').replace(/([\u0e48-\u0e4b])\u0e4d\u0e32/g, '$1\u0e33');
  async function pages(bytes) {
    const unknown = new Map(), doc = await pdfjsLib.getDocument({ data: await readable(bytes, unknown), isEvalSupported: false }).promise, out = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const pg = await doc.getPage(p), H = pg.getViewport({ scale: 1 }).height, it = (await pg.getTextContent()).items.filter(i => i.str.trim() && i.transform[5] > H * 0.84).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width }));
      const line = (lo, hi) => it.filter(i => i.y > lo && i.y <= hi).sort((a, b) => a.x - b.x);
      /* หัวกระดาษ: "... ภาคเรียนที่ T ปีการศึกษา Y มัธยมศึกษาปีที่ L ห้อง R เลขที่ N" */
      const yr = it.find(i => /^25\d\d$/.test(i.s.trim())), nums = yr ? line(yr.y - 3, yr.y + 3).filter(i => /^\d{1,4}$/.test(i.s.trim())).map(i => i.s.trim()) : [];
      const id = it.find(i => /^\d{4,6}$/.test(i.s.trim()) && i !== yr && yr && i.y < yr.y - 5), row = id ? line(id.y - 3, id.y + 3).filter(i => i.x < id.x) : [];
      const [term, year, level, room, no] = nums;
      const text = row.map(i => i.s.trim()).filter(Boolean), lab = row[row.length - 1];
      /* ข้อมูลในบรรทัดชื่อ: [ป้าย ชื่อ] ชื่อ [ป้าย นามสกุล] นามสกุล [ป้าย เลขประจำตัว] ป้ายอยู่ตำแหน่งคงที่ */
      const xs = [row.find(i => /^ช/.test(i.s.trim())), row.find(i => /^นามส/.test(i.s.trim())), row.find(i => /^เลข/.test(i.s.trim()))];
      const part = (a, b) => a && b ? am(row.filter(i => i.x > a.x + a.w - 1 && i.x < b.x - 1 && !/^[.\s]*$/.test(i.s)).map(i => i.s).join('')).replace(/\s+/g, ' ').trim() : '';
      const first = part(xs[0], xs[1]), last = part(xs[1], xs[2]).replace(/^[-–.\s]+$/, ''), raw = `${first} ${last}`.trim(), name = raw.replace(/\ufffd/g, '');
      const ok = nums.length >= 4 && /^[12]$/.test(term) && /^25\d\d$/.test(year) && /^[1-6]$/.test(level) && /^\d{1,2}$/.test(room) && id;
      out.push({ page: p - 1, sid: id ? id.s.trim().padStart(5, '0') : '', name, year, term, room: ok ? `ม.${level}/${+room}` : '', no, ok: !!ok, bad: !first || /\ufffd/.test(raw) });
    }
    doc.destroy(); out.unknown = unknown;
    return out;
  }
  window.PP6Read = { pages, fnv };
})();
