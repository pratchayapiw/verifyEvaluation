/* หน้าเมนู งานวัดและประเมินผลการศึกษา และคำร้อง ปพ.1 / ปพ.6 ของผู้ใช้ภายนอก (ต้องโหลดหลัง pp1.js) */
(() => {
  const MENU = [
    ['1.1', 'งานตรวจสอบคุณวุฒิ', '🔍', 'dash', 'home'],
    ['1.2', 'งาน ปพ.1 กรณีชำรุด สูญหาย', '📄', 'pp1', 'pp1'],
    ['1.3', 'งาน ปพ.6', '🎓', 'pp6', 'pp6']
  ];
  const card = ([no, title, icon], act, v, btn) => `<button type="button" class="card role-card" data-act="${act}" data-v="${v}"><div class="role-icon" style="background:rgba(77,159,255,.14)">${icon}</div><h2>${no} ${title}</h2><span class="btn ${act === 'go' ? 'btn-primary' : 'btn-blue'}">${btn}</span></button>`;
  const head = (tag, text) => `<section class="hero"><span class="eyebrow">${tag}</span><h1 style="font-size:clamp(22px,3.4vw,30px)">1 งานวัดและประเมินผลการศึกษา</h1><p>${text}</p></section>`;

  vHome = () => `<section class="hero home-hero"><span class="eyebrow">WNM · Educational Measurement and Evaluation</span><h1>1 งานวัดและประเมินผลการศึกษา</h1><p>งานทะเบียนและวัดผล กลุ่มบริหารวิชาการ ${esc(S.settings.school)}</p></section>
    <h2>เจ้าหน้าที่</h2>
    <button type="button" class="card role-card" data-act="role" data-r="staff"><div class="role-icon" style="background:rgba(255,95,158,.14)">🧑‍💼</div><h2>กรุณาเข้าสู่ระบบก่อนใช้งาน</h2><p class="muted">${MENU.map(m => `${m[0]} ${m[1]}`).join(' · ')}</p><span class="btn btn-primary">เข้าสู่ระบบเจ้าหน้าที่</span></button>
    <h2>บุคคลภายนอก</h2>
    <div class="grid g3">${MENU.map(m => card(m, 'ext', m[4], 'เข้าสู่ระบบบุคคลภายนอก')).join('')}</div>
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
  VIEW_FN.menu = () => head('เจ้าหน้าที่', 'เลือกงานที่ต้องการ') + `<div class="grid g3">${MENU.map(m => card(m, 'go', m[3], 'เปิด')).join('')}</div>` + history_(true);
  if (!/^#pp[16]$/.test(location.hash)) U.view = 'menu';

  AVIEWS.find(v => v[0] === 'home')[1] = '1.1 ตรวจสอบคุณวุฒิ';
  AVIEWS.unshift(['menu', '🗂️ เมนูงาน']);
  AVIEWS.push(['pp1', '1.2 ปพ.1'], ['pp6', '1.3 ปพ.6']);
  let after = 'menu';
  ACT.ext = b => { after = b.dataset.v; history.replaceState(null, '', location.pathname + location.search); U.mode = 'agency'; U.aTab = 'login'; U.authErr = ''; render(); window.scrollTo(0, 0); };
  const enter = cloudEnter;
  cloudEnter = async profile => { await enter(profile); if (U.mode === 'agency') { U.aView = after; after = 'menu'; } };
  const agency = vAgency;
  vAgency = () => U.aView === 'menu' ? head('บุคคลภายนอก', esc(curAgency().name)) + `<div class="grid g3">${MENU.map(m => card(m, 'ago', m[4], 'เปิด')).join('')}</div>` + history_(false)
    : U.aView === 'pp1' || U.aView === 'pp6' ? PP.external(U.aView) : agency();
  render();
})();
