/* หน้าเมนู งานวัดและประเมินผลการศึกษา และคำร้อง ปพ.6 ของผู้ใช้ภายนอก (ต้องโหลดหลัง pp1.js)
   งาน ปพ.1 แยกเป็นงานของเจ้าหน้าที่เท่านั้น: ผู้ใช้ภายนอกไม่เห็นเมนูและยื่นคำร้อง ปพ.1 ออนไลน์ไม่ได้ (ยื่นที่งานวัดผล) */
(() => {
  const MENU = [
    ['งานตรวจสอบคุณวุฒิ', '🔍', 'dash', 'home'],
    ['งาน ปพ.1 กรณีชำรุด สูญหาย', '📄', 'pp1', null],
    ['งาน ปพ.6', '🎓', 'pp6', 'pp6']
  ];
  const EXT_MENU = MENU.filter(m => m[3]);
  const card = ([title, icon], act, v) => `<button type="button" class="card role-card" data-act="${act}" data-v="${v}"><div class="role-icon" style="background:rgba(77,159,255,.14)">${icon}</div><h2>${title}</h2></button>`;
  const head = (tag, text) => `<section class="hero"><span class="eyebrow">${tag}</span><h1 style="font-size:clamp(22px,3.4vw,30px)">งานวัดและประเมินผลการศึกษา</h1><p>${text}</p></section>`;

  vHome = () => `<section class="hero home-hero"><span class="eyebrow">WNM · Educational Measurement and Evaluation</span><h1>งานวัดและประเมินผลการศึกษา</h1><p>งานทะเบียนและวัดผล กลุ่มบริหารวิชาการ ${esc(S.settings.school)}</p></section>
    <h2>เจ้าหน้าที่</h2>
    <button type="button" class="card role-card" data-act="role" data-r="staff"><div class="role-icon" style="background:rgba(255,95,158,.14)">🧑‍💼</div><h2>กรุณาเข้าสู่ระบบก่อนใช้งาน</h2><p class="muted">${MENU.map(m => m[0]).join(' · ')}</p><span class="btn btn-primary">เข้าสู่ระบบเจ้าหน้าที่</span></button>
    <h2>บุคคลภายนอก</h2>
    <button type="button" class="card role-card" data-act="ext" data-v="menu"><div class="role-icon" style="background:rgba(77,159,255,.14)">👤</div><h2>ลงทะเบียนใหม่ หรือ เข้าสู่ระบบ</h2><p class="muted">${EXT_MENU.map(m => m[0]).join(' · ')}</p><span class="btn btn-blue">ลงทะเบียน / เข้าสู่ระบบ</span></button>
    <p style="text-align:center;margin-top:20px"><a class="btn btn-outline" href="https://pratchayapiw.github.io/TeacherPratchaya-Piw/">กลับไปหน้าระบบของครูปรัชญา</a></p>`;

  /* ---------- ประวัติการเข้าใช้งาน (ต้องรัน supabase/access_log.sql) ---------- */
  const H = { key: null, rows: [], msg: '' };
  const login = cloudLogin;
  cloudLogin = async (...a) => { await login(...a); H.key = null; try { await sb.from('access_log').insert({}); } catch (e) { console.warn(e); } };
  async function loadLog() {
    const { data, error } = await sb.from('access_log').select('user_id,at').order('at', { ascending: false }).limit(20);
    H.rows = data || []; H.msg = error ? 'ยังไม่เปิดใช้การบันทึกประวัติ' : ''; render();
  }
  const history_ = staff => {
    if (!CLOUD) return '';
    const key = (staff ? 'staff' : U.me && U.me.id) + '';
    if (H.key !== key) { Object.assign(H, { key, rows: [], msg: 'กำลังโหลด…' }); loadLog(); }
    const who = id => { const a = (S.agencies || []).concat(S.staffList || []).find(x => x.id === id); return a ? a.name : 'ผู้ใช้'; };
    return `<div class="card" style="margin-top:16px"><h2>ประวัติการเข้าใช้งานล่าสุด</h2><p role="status">${esc(H.msg)}</p>
      ${H.rows.map(r => `<div>${esc(new Date(r.at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }))}${staff ? ' · ' + esc(who(r.user_id)) : ''}</div>`).join('') || '<p class="muted">ยังไม่มีประวัติ</p>'}</div>`;
  };

  VIEWS.unshift(['menu', '🗂️ เมนูงาน']);
  VIEW_FN.menu = () => head('เจ้าหน้าที่', 'เลือกงานที่ต้องการ') + `<div class="grid g3">${MENU.map(m => card(m, 'go', m[2])).join('')}</div>` + history_(true);
  if (!/^#pp[16]$/.test(location.hash)) U.view = 'menu';

  AVIEWS.find(v => v[0] === 'home')[1] = 'ตรวจสอบคุณวุฒิ';
  AVIEWS.unshift(['menu', '🗂️ เมนูงาน']);
  AVIEWS.push(['pp6', 'ปพ.6']);
  let after = 'menu';
  ACT.ext = b => { after = b.dataset.v; history.replaceState(null, '', location.pathname + location.search); U.mode = 'agency'; U.aTab = 'login'; U.authErr = ''; render(); window.scrollTo(0, 0); };
  const enter = cloudEnter;
  cloudEnter = async profile => { await enter(profile); if (U.mode === 'agency') { U.aView = after; after = 'menu'; } };
  const agency = vAgency;
  vAgency = () => U.aView === 'menu' ? head('บุคคลภายนอก', esc(curAgency().name)) + `<div class="grid g3">${EXT_MENU.map(m => card(m, 'ago', m[3])).join('')}</div>` + history_(false)
    : U.aView === 'pp6' ? PP.external('pp6') : U.aView === 'pp1' ? (U.aView = 'menu', vAgency()) : agency();
  /* ---------- เมนูไม่ซ้อน: หน้าเมนูใช้การ์ด · ในงาน ปพ. แถบเมนูใช้สลับงาน · ในงานตรวจสอบคุณวุฒิแสดงเฉพาะเมนูของงานนั้น ---------- */
  const TABS = [['menu', '🗂️ เมนูงาน'], ['dash', 'ตรวจสอบคุณวุฒิ'], ['pp1', 'ปพ.1'], ['pp6', 'ปพ.6']];
  const tab = (act, v, text, on) => `<button type="button" class="${on ? 'on' : ''}" data-act="${act}" data-v="${v}">${text}</button>`;
  const draw = render;
  render = () => {
    draw();
    const staff = U.mode === 'staff' && U.staffAuth, ext = U.mode === 'agency' && !!curAgency();
    const seg = $('#modeSeg'), nav = $('#nav'), bar = $('.navbar');
    if (!staff && !ext) seg.innerHTML = '';
    seg.hidden = !seg.innerHTML;
    if (!staff && !ext) return;
    const view = staff ? U.view : U.aView;
    nav.hidden = view === 'menu'; if (bar) bar.hidden = nav.hidden;
    if (staff) {
      const inCheck = !['menu', 'pp1', 'pp6'].includes(view);
      const search = seg.querySelector('[data-act="gsopen"]'); if (search) search.hidden = !inCheck;
      if (!inCheck) nav.innerHTML = TABS.map(([v, t]) => tab('go', v, t, v === view)).join('');
      else {
        nav.querySelectorAll('[data-v="pp1"],[data-v="pp6"]').forEach(b => b.remove());
        const d = nav.querySelector('[data-v="dash"]'); if (d) d.lastChild.textContent = ' ภาพรวม';
      }
    } else nav.innerHTML = TABS.filter(([v]) => v !== 'pp1').map(([v, t]) => { const k = v === 'dash' ? 'home' : v; return tab('ago', k, t, k === (['new', 'status', 'detail'].includes(view) ? 'home' : view)); }).join('');
  };
  const menu = VIEW_FN.menu;
  VIEW_FN.menu = () => {
    const n = (S.agencies || []).filter(a => !a.approved).length;
    return (n ? `<div class="notice warn row">มีผู้ลงทะเบียนรออนุมัติ ${n} ราย <button type="button" class="btn btn-outline sm" data-act="go" data-v="settings">ตรวจสอบและอนุมัติ</button></div>` : '') + menu();
  };
  render();
})();
