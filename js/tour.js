// Hướng dẫn từng bước cho người dùng mới: làm tối màn hình, khoanh sáng từng phần của trang và giải thích ngắn gọn.
// Tự chạy sau khi tạo tài khoản (views.js), và chạy lại được bằng nút "Xem hướng dẫn sử dụng" ở màn hình thẻ.
// Muốn thêm/bớt bước: sửa mảng STEPS (sel = bộ chọn CSS của phần cần khoanh; bước nào không tìm thấy phần tử sẽ tự bỏ qua).
// Bước có open (bộ chọn của mục <details>): tour tự mở mục đó, tự cuộn một lượt từ đầu mục xuống cuối mục, bấm "Đã hiểu" thì đóng mục lại (mục nào người dùng đã mở sẵn thì giữ nguyên).
const STEPS = [
  { sel: '#tilt .card', t: 'Đây là thẻ thành viên của bạn', d: 'Thẻ có tên, ảnh và hạng thành viên của bạn. Chạm hoặc rê chuột lên thẻ để xem hiệu ứng nghiêng 3D.' },
  { sel: '#tilt .qr', t: 'Mã QR của bạn', d: 'Đưa mã QR này cho chủ quán quét để tích điểm hoặc đổi điểm.' },
  { sel: '#tilt .pts', t: 'Điểm tích lũy', d: 'Số điểm của bạn sẽ được cập nhật tại đây sau mỗi lần tích hoặc đổi điểm. Mở lại trang để xem số điểm mới nhất.' },
  { sel: '#dl', t: 'Tải ảnh thẻ', d: 'Bấm vào đây để tải thẻ về máy dưới dạng ảnh, tiện lưu lại hoặc gửi cho người khác.' },
  { sel: '#hist', t: 'Lịch sử điểm', d: 'Xem các lần tích điểm, đổi điểm và tổng thời gian chơi của bạn.' },
  { sel: '#ben', t: 'Xem ưu đãi', d: 'Xem % tích điểm theo hạng thẻ của bạn: giờ thường, giờ ưu đãi, ngày ưu đãi và các khung giờ ưu đãi trong ngày.' },
  { sel: '#avatarBox', t: 'Sửa ảnh đại diện', d: 'Chọn ảnh có sẵn trong máy hoặc chụp selfie để làm ảnh đại diện trên thẻ. Bạn có thể kéo và phóng to để căn chỉnh ảnh cho vừa ý. Bấm "Dùng ảnh này" là ảnh được lưu luôn, không cần bấm nút lưu.' },
  { sel: '#design > summary', open: '#design', t: 'Chỉnh sửa và thiết kế thẻ', d: 'Ở mục này bạn đổi được danh xưng, tên trên thẻ, mẫu thẻ, font chữ và cỡ chữ. Bấm vào tiêu đề để mở hoặc đóng. Chỉnh xong nhớ bấm "Lưu thay đổi".' },
  { sel: '#account > summary', open: '#account', t: 'Tài khoản & bảo mật', d: 'Đổi tên đăng nhập, số điện thoại hoặc mật khẩu tại đây. Khi đổi các mục này bạn cần nhập mật khẩu hiện tại để xác nhận.' },
  { sel: '#save', t: 'Nhớ lưu thay đổi', d: 'Sau khi chỉnh sửa bất cứ thông tin nào (tên, mẫu thẻ, font chữ, tài khoản...), nhớ bấm "Lưu thay đổi" nhé, nếu không các chỉnh sửa sẽ không được giữ lại.' }
];

let stopCurrent = null;
const resetCards = () => document.querySelectorAll('.card').forEach(c => { c.scrollTop = 0; c.scrollLeft = 0; }); // đưa nội dung thẻ về đúng vị trí nếu lỡ bị cuộn

export function startTour() {
  if (stopCurrent) stopCurrent();
  const list = STEPS.filter(s => document.querySelector(s.sel));
  if (!list.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const root = document.createElement('div'); root.className = 'tour';
  root.innerHTML = `<div class="tour-hole"></div>
    <div class="tour-pop" role="dialog" aria-modal="true" aria-labelledby="tourT" aria-describedby="tourD">
      <p class="tour-step"></p><h3 id="tourT"></h3><p class="tour-d" id="tourD"></p>
      <div class="tour-btns"><button type="button" class="link" data-a="skip">Bỏ qua</button><button type="button" class="btn sm" data-a="next"></button></div>
    </div>`;
  document.body.appendChild(root);
  const hole = root.querySelector('.tour-hole'), pop = root.querySelector('.tour-pop'), next = root.querySelector('[data-a=next]');
  let i = 0, raf = 0, anim = 0, target = '', openedByTour = null;

  const stopAnim = () => { if (anim) { cancelAnimationFrame(anim); anim = 0; } };
  const closeOpened = () => { if (openedByTour) { openedByTour.open = false; openedByTour = null; } };
  // Người dùng tự cuộn (lăn chuột / chạm màn hình) thì dừng cuộn tự động để họ tự xem
  const userScroll = () => stopAnim();
  addEventListener('wheel', userScroll, { passive: true }); addEventListener('touchstart', userScroll, { passive: true });

  // Cuộn một lượt: đầu mục nằm ngay dưới thẻ ghim (nếu có) -> cuối mục nằm ngay trên khung giải thích (dán đáy màn hình). Mục ngắn, vừa màn hình thì chỉ đưa lên vị trí xem.
  function tourScroll(el) {
    stopAnim();
    const pin = document.querySelector('.pin'), m = 12, vh = innerHeight, ph = pop.offsetHeight;
    const stuck = pin && getComputedStyle(pin).position === 'sticky' ? pin.offsetHeight : 0; // thẻ xem trước được ghim ở đầu màn hình khi mục thiết kế đang mở
    const r = el.getBoundingClientRect();
    const y0 = Math.max(0, scrollY + r.top - stuck - m);
    const y1 = Math.max(0, scrollY + r.bottom - (vh - ph - 2 * m));
    scrollTo({ top: y0, behavior: 'auto' });
    if (reduced || y1 <= y0 + 4) return;
    const dur = Math.min(9000, Math.max(3000, (y1 - y0) * 6)), t0 = performance.now() + 900; // dừng gần 1 giây ở đầu mục rồi mới cuộn
    const step = t => {
      const p = Math.min(1, Math.max(0, (t - t0) / dur)), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; // mượt ở đầu và cuối
      scrollTo(0, y0 + (y1 - y0) * e);
      anim = p < 1 ? requestAnimationFrame(step) : 0;
    };
    anim = requestAnimationFrame(step);
  }

  function place() { // bám theo phần tử từng khung hình (trang đang cuộn, thẻ đang chạy hiệu ứng vào...)
    const el = document.querySelector(target);
    if (!el) return stop();
    const r = el.getBoundingClientRect(), pad = 6, m = 12, vw = innerWidth, vh = innerHeight, pw = pop.offsetWidth, ph = pop.offsetHeight;
    hole.style.cssText = `left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + 2 * pad}px;height:${r.height + 2 * pad}px`;
    let top = r.bottom + pad + m; // ưu tiên đặt khung giải thích bên dưới, hết chỗ thì lên trên, không đủ cả hai thì dán đáy màn hình
    if (top + ph > vh - m) top = r.top - pad - m - ph;
    if (top < m) top = Math.max(m, vh - ph - m);
    if (list[i].open) top = Math.max(m, vh - ph - m); // mục mở ra có thể dài hơn màn hình: khung giải thích luôn dán đáy màn hình
    const left = Math.min(Math.max(r.left + r.width / 2 - pw / 2, m), Math.max(m, vw - pw - m));
    pop.style.top = top + 'px'; pop.style.left = left + 'px';
    raf = requestAnimationFrame(place);
  }
  function show(n) {
    closeOpened(); stopAnim();
    i = n; const s = list[i];
    pop.querySelector('.tour-step').textContent = `Bước ${i + 1}/${list.length}`;
    pop.querySelector('h3').textContent = s.t;
    pop.querySelector('.tour-d').textContent = s.d;
    next.textContent = i === list.length - 1 || s.open ? 'Đã hiểu' : 'Tiếp'; // bước mở mục: "Đã hiểu" = đóng mục lại rồi sang bước sau
    resetCards();
    if (s.open) {
      const d = document.querySelector(s.open);
      if (d && !d.open) { d.open = true; openedByTour = d; }
      target = d ? s.open : s.sel;
      next.focus({ preventScroll: true });
      if (d) tourScroll(d);
      return;
    }
    target = s.sel;
    // Phần tử nằm TRONG thẻ (QR, điểm...) thì cuộn tới cả tấm thẻ: .card có overflow ẩn nhưng vẫn bị scrollIntoView cuộn bên trong, làm nội dung thẻ trượt lên và trống phần dưới
    const el = document.querySelector(s.sel);
    (el.closest('.card') || el).scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    next.focus({ preventScroll: true });
  }
  function stop() {
    cancelAnimationFrame(raf); stopAnim(); closeOpened(); root.remove(); stopCurrent = null; resetCards();
    removeEventListener('wheel', userScroll); removeEventListener('touchstart', userScroll);
    document.removeEventListener('keydown', onKey, true); document.removeEventListener('focusin', onFocus, true);
    scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  }
  const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(); } };
  const onFocus = e => { if (!root.contains(e.target)) next.focus({ preventScroll: true }); }; // giữ phím Tab trong khung hướng dẫn
  root.addEventListener('click', e => {
    const a = e.target.dataset && e.target.dataset.a;
    if (a === 'skip') stop();
    else if (a === 'next') { if (i >= list.length - 1) stop(); else show(i + 1); }
  });
  document.addEventListener('keydown', onKey, true); document.addEventListener('focusin', onFocus, true);
  stopCurrent = stop;
  show(0); place();
}
