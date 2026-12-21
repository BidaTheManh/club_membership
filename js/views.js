// Hai màn hình chính: đăng nhập/tạo tài khoản và chỉnh sửA thẻ
import { $, app, esc, clean, vPhone, vUser, vLogin, vPw } from './utils.js';
import { FONTS, SIZES, TPLS, tierOf } from './constants.js';
import { S, api, setSession, clearSession, loadClub } from './api.js';
import { run, field, pwField, check } from './ui.js';
import { cardHtml, countUp } from './card.js';
import { downloadCard } from './export.js';
import { cropAvatar } from './cropper.js';
import { histRow, playTimeHtml } from './history.js';
import { benefitsHtml } from './benefits.js';
import { startTour } from './tour.js';

export function logout() { clearSession(); badUser = 0; authView(false); }
const normName = s => String(s || '').trim().replace(/\s+/g, ' '); // gọn khoảng trắng thừa trong tên
// Thông báo thành công chỉ hiện vài giây rồi tự ẩn (chỉ ẩn nếu nội dung vẫn như lúc đầu, không đè lên thông báo mới)
const fade = (el, hide, ms = 1000) => { const t = el.textContent; setTimeout(() => { if (el.isConnected && el.textContent === t) hide(); }, ms); };
const clearMsg = el => () => { el.textContent = ''; el.className = 'msg'; };

// Đếm số lần liên tiếp nhập sai tên đăng nhập/SĐT (tài khoản không tồn tại); từ lần thứ 3 trở đi thì nhắc người dùng tạo tài khoản trước.
// Đếm trong bộ nhớ của trang (tải lại trang là đếm lại). Nhận biết lỗi bằng mã NO_USER do máy chủ gửi; so khớp cả nội dung thông báo để vẫn chạy khi Cloud Function chưa deploy bản mới.
const NO_USER = 'Tên đăng nhập/SĐT không đúng', MAX_BAD_USER = 3;
let badUser = 0;
const loginError = e => {
  if (e.code === 'NO_USER' || e.message === NO_USER) {
    if (++badUser >= MAX_BAD_USER) return Error('Tên đăng nhập hoặc SĐT chưa được đăng ký. Vui lòng tạo tài khoản trước bằng nút bên dưới.');
  } else if (!e.network) badUser = 0; // tên đúng (chỉ sai mật khẩu, bị khóa...) thì đếm lại từ đầu
  return e;
};

// ---------- Đăng nhập / Tạo tài khoản ----------
export function authView(reg) {
  app.innerHTML = `<h1>CLB Bi-a Thế Mạnh</h1>
  <p class="sub">${reg ? 'Tạo thẻ của riêng bạn chỉ trong 30 giây' : 'Đăng nhập để xem điểm và thẻ của bạn'}</p>
  <form id="f" novalidate>
    ${field('login', 'SĐT hoặc tên đăng nhập', reg ? 'Nhập SĐT hoặc tên đăng nhập viết liền không dấu vd alex_2k' : '', 'autocomplete="username" autocapitalize="none"')}
    ${pwField('pw', 'Mật khẩu (gồm 3 - 10 chữ số)', reg ? 'new-password' : 'current-password', reg ? '3-10 chữ số' : '')}
    ${reg ? field('name', 'Tên của bạn', 'Dùng để hiển thị trên thẻ thành viên', 'autocomplete="name"') +
      `<div class="radios"><label><input type="radio" name="pf" value="Mr." checked>Mr.</label><label><input type="radio" name="pf" value="Ms.">Ms.</label></div>` : ''}
    <p class="msg" id="msg" role="alert"></p>
    <button class="btn" id="go">${reg ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
  </form>
  <p class="switch">${reg ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} <button type="button" class="link" id="sw">${reg ? 'Đăng nhập' : 'Tạo tài khoản'}</button></p>`;
  $('#sw').onclick = () => authView(!reg);
  const checks = reg ? [check('login', v => vLogin(clean(v))), check('pw', vPw), check('name', v => v.trim() ? '' : 'Vui lòng nhập tên của bạn')] : [];
  $('#f').onsubmit = ev => {
    ev.preventDefault();
    run($('#go'), async () => {
      const loginInput = clean($('#login').value), password = $('#pw').value;
      if (!reg) {
        if (!loginInput || !password) throw Error('Vui lòng nhập SĐT/tên đăng nhập và mật khẩu');
        try { setSession(await api('login', { loginInput, password })); badUser = 0; }
        catch (e) { throw loginError(e); }
      } else {
        if (checks.map(f => f()).includes(false)) { $('[aria-invalid=true]')?.focus(); throw Error('Vui lòng sửa các mục báo lỗi'); }
        setSession(await api('register', { loginInput, password, displayName: $('#name').value.trim().replace(/\s+/g, ' '), namePrefix: $('input[name=pf]:checked').value }));
      }
      editor();
      if (reg) setTimeout(startTour, 700); // tài khoản mới tạo: chờ thẻ hiện xong rồi hướng dẫn từng bước
    });
  };
}

// ---------- Chỉnh sửa ----------
export function editor() {
  const u = S.user, draft = { namePrefix: u.namePrefix, displayName: u.displayName, card_template_id: u.card_template_id, card_font: u.card_font, card_font_size: u.card_font_size, avatar_url: u.avatar_url };
  let newAvatar = null;
  const bt = tierOf(u.loyalty_tier) || tierOf('silver'); // chưa có hạng thì coi là Bạc (giống lúc tích điểm ở quán)
  const view = () => ({ ...u, ...draft, displayName: normName(draft.displayName) || u.displayName }); // ô tên để trống thì thẻ vẫn hiện tên cũ
  app.innerHTML = `<div class="helpbar"><button type="button" class="help" id="tourBtn"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.4 9.2a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.3-2.6 3.9"/><path d="M12 17.4h.01"/></svg>Hướng dẫn</button></div>
  <h1>Thẻ của bạn</h1>
  <div class="pin">
    <div id="preview" class="stage"><div id="tilt" class="tilt">${cardHtml(view(), true)}</div></div>
    <div class="save-hint" id="saveHint" role="status" hidden><span><b>Ưng ý với thiết kế này?</b> Lưu lại nhé.</span>
      <button type="button" class="btn sm" id="saveQuick">Lưu thay đổi</button><p class="msg" id="hintMsg" role="alert"></p></div>
  </div>
  <div class="actions">
    <button type="button" class="btn" id="dl">⬇ Tải ảnh thẻ</button>
    <button type="button" class="btn ghost" id="hist">Lịch sử điểm</button>
    <button type="button" class="btn ghost wide" id="ben">Xem ưu đãi ${bt.l.toLowerCase()}</button>
  </div>
  <div class="box" id="avatarBox"><h2>Sửa ảnh đại diện</h2><div class="row">
    <label class="btn ghost sm" style="margin:0">Chọn ảnh<input type="file" id="pick" accept="image/*" hidden></label>
    <label class="btn ghost sm" style="margin:0">Chụp selfie<input type="file" id="cam" accept="image/*" capture="user" hidden></label></div></div>
  <details class="fold" id="design"><summary>Chỉnh sửa và thiết kế thẻ</summary>
  <div class="box"><h2>Danh xưng</h2><div class="radios">
    <label><input type="radio" name="pf" value="Mr." ${u.namePrefix !== 'Ms.' ? 'checked' : ''}>Mr.</label>
    <label><input type="radio" name="pf" value="Ms." ${u.namePrefix === 'Ms.' ? 'checked' : ''}>Ms.</label></div></div>
  <div class="box"><h2>Tên trên thẻ</h2>${field('dn', '', '', `value="${esc(u.displayName)}" maxlength="40" autocomplete="name"`)}</div>
  <div class="box"><h2>Mẫu thẻ</h2><div class="tpls">${TPLS.map(t =>
    `<button type="button" class="tpl" data-t="${t.id}" style="background:${t.bg}" aria-label="Mẫu ${t.id}" aria-pressed="${t.id === draft.card_template_id}"></button>`).join('')}</div></div>
  <div class="box"><h2>Font chữ</h2><div class="opts">${FONTS.map(f =>
    `<button type="button" class="fbtn" data-f="${f}" style="font-family:'${f}'" aria-pressed="${f === draft.card_font}">${f}</button>`).join('')}</div></div>
  <div class="box"><h2>Cỡ chữ</h2><div class="opts sizes">${SIZES.map(s =>
    `<button type="button" class="sbtn" data-s="${s.v}" style="font-size:${s.v}px" aria-pressed="${s.v === draft.card_font_size}">${s.l}</button>`).join('')}</div></div>
  </details>
  <details class="fold" id="account"><summary>Tài khoản & bảo mật</summary>
    ${field('un', 'Tên đăng nhập', '', `value="${esc(u.username)}" autocapitalize="none" placeholder="chưa có"`)}
    ${field('ph', 'Số điện thoại', '', `value="${esc(u.phone)}" inputmode="numeric" maxlength="10" placeholder="chưa có"`)}
    ${pwField('np', 'Mật khẩu mới (bỏ trống nếu không đổi)', 'new-password', '3-10 chữ số')}
    <div id="cpWrap" hidden>${pwField('cp', 'Mật khẩu hiện tại', 'current-password', 'Nhập để xác nhận thay đổi')}</div>
  </details>
  <p class="msg" id="msg" role="alert"></p>
  <button class="btn" id="save">Lưu thay đổi</button>
  <button class="btn ghost" id="out">Đăng xuất</button>
  <dialog id="dlg"></dialog>`;
  const paint = () => { $('#tilt').innerHTML = cardHtml(view()); };
  const hint = $('#saveHint'), hintHtml = hint.innerHTML;
  let dirty = false; // còn thay đổi (tên, mẫu thẻ...) chưa lưu
  const redraw = () => { // mỗi lần đổi thiết kế/tên -> hiện lại ghi chú nhắc bấm Lưu
    dirty = true; paint();
    if (hint.classList.contains('done')) { hint.classList.remove('done'); hint.innerHTML = hintHtml; }
    hint.hidden = false;
  };
  if (S.club === undefined) loadClub().then(() => { if ($('#tilt')) paint(); }); // chưa có thông tin CLB thì tải rồi vẽ lại thẻ
  countUp($('#tilt .pts span'));

  // Thẻ nghiêng 3D theo con trỏ/ngón tay + ánh sáng phản chiếu
  const st = $('#preview'), tl = $('#tilt');
  st.addEventListener('pointermove', ev => {
    const r = st.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
    tl.style.transition = 'transform .08s'; tl.style.transform = `rotateY(${(x - .5) * 16}deg) rotateX(${(.5 - y) * 12}deg)`;
    tl.style.setProperty('--mx', x * 100 + '%'); tl.style.setProperty('--my', y * 100 + '%'); tl.classList.add('hot');
  });
  st.addEventListener('pointerleave', () => { tl.style.transition = ''; tl.style.transform = ''; tl.classList.remove('hot'); });

  app.querySelectorAll('input[name=pf]').forEach(r => r.onchange = () => { draft.namePrefix = r.value; redraw(); });
  const chkDn = check('dn', v => normName(v) ? '' : 'Vui lòng nhập tên hiển thị trên thẻ');
  $('#dn').addEventListener('input', e => { draft.displayName = e.target.value; paint(); }); // thẻ đổi tên theo từng chữ gõ, CHƯA hỏi lưu
  $('#dn').addEventListener('change', e => { if (normName(e.target.value)) redraw(); }); // rời khỏi ô nhập (hoặc Enter) mới hiện ghi chú hỏi lưu
  $('#dn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } }); // Enter = nhập xong -> kích hoạt 'change' ở trên
  const pick = (sel, attr, key, conv) => app.querySelectorAll(sel).forEach(b => b.onclick = () => {
    draft[key] = conv(b.dataset[attr]); redraw();
    app.querySelectorAll(sel).forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  pick('.tpl', 't', 'card_template_id', Number); pick('.fbtn', 'f', 'card_font', String); pick('.sbtn', 's', 'card_font_size', Number);
  // Chọn ảnh + căn chỉnh xong là lưu luôn ảnh đại diện (không cần bấm "Lưu thay đổi"); các mục khác đang sửa dở vẫn giữ nguyên để người dùng tự lưu
  let avatarSeq = 0;
  const saveAvatar = async d => {
    const n = ++avatarSeq;
    hint.classList.add('done'); hint.textContent = 'Đang lưu ảnh đại diện…'; hint.hidden = false;
    try {
      const a = await api('uploadAvatar', { image: d });
      if (n !== avatarSeq) return; // đã chọn ảnh khác trong lúc chờ: bỏ qua kết quả cũ
      u.avatar_url = a.avatar_url; draft.avatar_url = a.avatar_url; if (newAvatar === d) newAvatar = null;
      paint();
      hint.textContent = '✓ Đã lưu ảnh đại diện';
      fade(hint, () => { if (dirty) { hint.classList.remove('done'); hint.innerHTML = hintHtml; } else hint.hidden = true; }, 2500);
    } catch (e) { // lỗi: giữ ảnh để bấm "Lưu thay đổi" thử lại
      if (n !== avatarSeq) return;
      hint.classList.remove('done'); hint.innerHTML = hintHtml; $('#hintMsg').textContent = 'Chưa lưu được ảnh đại diện (' + e.message + '). Bấm "Lưu thay đổi" để thử lại.';
    }
  };
  [$('#pick'), $('#cam')].forEach(i => i.onchange = async () => {
    const f = i.files[0]; if (!f) return;
    try { const d = await cropAvatar(f); if (d) { newAvatar = d; draft.avatar_url = d; paint(); saveAvatar(d); } } // mở hộp căn chỉnh ảnh trước khi dùng
    catch (e) { $('#msg').textContent = 'Không đọc được ảnh này'; }
    i.value = ''; // cho phép chọn lại đúng ảnh đó lần nữa
  });

  // Tải ảnh thẻ đúng như đang xem trên màn hình (kể cả phần chưa lưu)
  $('#dl').onclick = e => run(e.currentTarget, async () => {
    const { avatarFailed: noAvatar, mode } = await downloadCard(view());
    const m = $('#msg'); m.className = 'msg ok';
    m.textContent = mode === 'preview' ? 'Nhấn giữ vào ảnh thẻ rồi chọn Lưu ảnh để lưu về máy'
      : noAvatar ? 'Đã tải thẻ (chưa kèm ảnh đại diện do máy chủ ảnh chưa cho phép)' : 'Đã tải ảnh thẻ về máy';
    fade(m, clearMsg(m), 3000);
  });

  // Tài khoản & bảo mật: báo lỗi ngay khi nhập xong; chỉ hiện ô mật khẩu hiện tại khi có thay đổi
  const chkUn = check('un', v => (v = clean(v)) ? vUser(v) : ''), chkPh = check('ph', v => (v = clean(v)) ? vPhone(v) : ''),
    chkNp = check('np', v => v ? vPw(v) : '');
  const needCp = () => clean($('#un').value) !== u.username || clean($('#ph').value) !== u.phone || !!$('#np').value;
  ['un', 'ph', 'np'].forEach(id => $('#' + id).addEventListener('input', () => { $('#cpWrap').hidden = !needCp(); }));

  $('#hist').onclick = async () => {
    const dlg = $('#dlg'), frame = b => `<h2>Lịch sử điểm</h2><div class="dlg-scroll">${b}</div><div class="dlg-foot"><button type="button" class="btn" data-close>Đóng</button></div>`;
    dlg.innerHTML = frame('<p>Đang tải…</p>'); dlg.showModal();
    let body;
    try {
      const { items, accumulatedPlayMinutes } = await api('getHistory');
      body = playTimeHtml(accumulatedPlayMinutes) + (items.length ? `<ul class="hist">${items.map(histRow).join('')}</ul>` : '<p>Chưa có giao dịch nào.</p>');
    } catch (e) { body = `<p class="msg">${esc(e.message)}</p>`; }
    dlg.innerHTML = frame(body);
  };
  $('#ben').onclick = async () => { // ưu đãi của hạng thẻ: máy chủ đọc basic_config rồi trả phần của đúng hạng này
    const dlg = $('#dlg'), frame = (t, b) => `<h2>${esc(t)}</h2><div class="dlg-scroll">${b}</div><div class="dlg-foot"><button type="button" class="btn" data-close>Đóng</button></div>`;
    let title = 'Ưu đãi ' + bt.l.toLowerCase(), body;
    dlg.innerHTML = frame(title, '<p>Đang tải…</p>'); dlg.showModal();
    try {
      const d = await api('getTierBenefits');
      title = 'Ưu đãi ' + (tierOf(d.tier) || bt).l.toLowerCase();
      body = benefitsHtml(d);
    } catch (e) { body = `<p class="msg">${esc(e.message)}</p>`; }
    dlg.innerHTML = frame(title, body);
  };
  $('#dlg').onclick = e => { if (e.target.hasAttribute('data-close') || e.target === $('#dlg')) $('#dlg').close(); };
  $('#out').onclick = logout;
  $('#tourBtn').onclick = startTour;
  const doSave = (btn, quick) => run(btn, async () => { // quick = bấm nút Lưu trong ghi chú dưới thẻ
    if ([chkDn(), chkUn(), chkPh(), chkNp()].includes(false)) {
      $('[aria-invalid=true]')?.closest('details')?.setAttribute('open', ''); // mở mục đang có lỗi để người dùng thấy
      throw Error('Vui lòng sửa các mục báo lỗi');
    }
    const un = clean($('#un').value), ph = clean($('#ph').value), np = $('#np').value;
    if (!un && !ph) throw Error('Cần giữ lại ít nhất SĐT hoặc tên đăng nhập');
    const p = { namePrefix: draft.namePrefix, card_template_id: draft.card_template_id, card_font: draft.card_font, card_font_size: draft.card_font_size };
    const dn = normName($('#dn').value);
    if (dn !== u.displayName) p.displayName = dn;
    if (un !== u.username) p.username = un;
    if (ph !== u.phone) p.phone = ph;
    if (np) p.newPassword = np;
    if (needCp()) { p.currentPassword = $('#cp').value; if (!p.currentPassword) throw Error('Nhập mật khẩu hiện tại để xác nhận thay đổi'); }
    const d = await api('updateProfile', p); // tại đây API mới kiểm tra trùng SĐT/tên đăng nhập
    // Máy chủ trả về tên khác với tên vừa gửi => chưa ghi được vào DB (vd. Cloud Function chưa deploy bản mới): báo rõ thay vì im lặng
    const nameErr = p.displayName !== undefined && d.user.displayName !== p.displayName
      ? 'Máy chủ chưa lưu được tên mới trên thẻ (có thể phần máy chủ chưa được cập nhật). Bạn thử lại sau nhé.' : '';
    let upErr = '';
    if (newAvatar) { try { const a = await api('uploadAvatar', { image: newAvatar }); d.user.avatar_url = a.avatar_url; newAvatar = null; } catch (e) { upErr = e.message; } }
    setSession(d); editor();
    const m = $('#msg');
    const bad = nameErr || (upErr ? 'Đã lưu các thay đổi khác, nhưng chưa lưu được ảnh đại diện (' + upErr + '). Bạn thử chọn ảnh và lưu lại nhé.' : '');
    if (bad) { m.className = 'msg'; m.textContent = bad; }
    else { m.className = 'msg ok'; m.textContent = 'Đã lưu thay đổi'; fade(m, clearMsg(m)); }
    if (quick) { const h = $('#saveHint'); h.hidden = false; h.classList.add('done'); h.textContent = (bad ? '⚠ ' : '✓ ') + m.textContent; if (!bad) fade(h, () => { h.hidden = true; }); } // báo kết quả ngay tại ghi chú, vài giây sau tự ẩn
  }, quick ? '#hintMsg' : '#msg');
  $('#save').onclick = e => doSave(e.currentTarget);
  hint.onclick = e => { const b = e.target.closest('#saveQuick'); if (b) doSave(b, true); };
}
