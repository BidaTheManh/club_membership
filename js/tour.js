// Hướng dẫn từng bước cho người dùng mới: làm tối màn hình, khoanh sáng từng phần của trang và giải thích ngắn gọn.
// Tự chạy sau khi tạo tài khoản (views.js), và chạy lại được bằng nút "Xem hướng dẫn sử dụng" ở màn hình thẻ.
// Muốn thêm/bớt bước: sửa mảng STEPS (sel = bộ chọn CSS của phần cần khoanh; bước nào không tìm thấy phần tử sẽ tự bỏ qua).
const STEPS = [
  { sel: '#tilt .card', t: 'Đây là thẻ thành viên của bạn', d: 'Thẻ có tên, ảnh và hạng thành viên của bạn. Chạm hoặc rê chuột lên thẻ để xem hiệu ứng nghiêng 3D.' },
  { sel: '#tilt .qr', t: 'Mã QR của bạn', d: 'Đưa mã QR này cho chủ quán quét để tích điểm hoặc đổi điểm.' },
  { sel: '#tilt .pts', t: 'Điểm tích lũy', d: 'Số điểm của bạn sẽ được cập nhật tại đây sau mỗi lần tích hoặc đổi điểm. Mở lại trang để xem số điểm mới nhất.' },
  { sel: '#dl', t: 'Tải ảnh thẻ', d: 'Bấm vào đây để tải thẻ về máy dưới dạng ảnh, tiện lưu lại hoặc gửi cho người khác.' },
  { sel: '#hist', t: 'Lịch sử điểm', d: 'Xem các lần tích điểm, đổi điểm và tổng thời gian chơi của bạn.' },
  { sel: '#design > summary', t: 'Chỉnh sửa và thiết kế thẻ', d: 'Bấm vào đây để đổi danh xưng, tên trên thẻ, ảnh thẻ, mẫu thẻ, font chữ và cỡ chữ. Chỉnh xong nhớ bấm "Lưu thay đổi".' },
  { sel: '#account > summary', t: 'Tài khoản & bảo mật', d: 'Đổi tên đăng nhập, số điện thoại hoặc mật khẩu tại đây. Khi đổi các mục này bạn cần nhập mật khẩu hiện tại để xác nhận.' },
  { sel: '#save', t: 'Nhớ lưu thay đổi', d: 'Sau khi chỉnh sửa bất cứ thông tin nào (tên, ảnh, mẫu thẻ, font chữ, tài khoản...), nhớ bấm "Lưu thay đổi" nhé, nếu không các chỉnh sửa sẽ không được giữ lại.' }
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
  let i = 0, raf = 0;

  function place() { // bám theo phần tử từng khung hình (trang đang cuộn, thẻ đang chạy hiệu ứng vào...)
    const el = document.querySelector(list[i].sel);
    if (!el) return stop();
    const r = el.getBoundingClientRect(), pad = 6, m = 12, vw = innerWidth, vh = innerHeight, pw = pop.offsetWidth, ph = pop.offsetHeight;
    hole.style.cssText = `left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + 2 * pad}px;height:${r.height + 2 * pad}px`;
    let top = r.bottom + pad + m; // ưu tiên đặt khung giải thích bên dưới, hết chỗ thì lên trên, không đủ cả hai thì dán đáy màn hình
    if (top + ph > vh - m) top = r.top - pad - m - ph;
    if (top < m) top = Math.max(m, vh - ph - m);
    const left = Math.min(Math.max(r.left + r.width / 2 - pw / 2, m), Math.max(m, vw - pw - m));
    pop.style.top = top + 'px'; pop.style.left = left + 'px';
    raf = requestAnimationFrame(place);
  }
  function show(n) {
    i = n; const s = list[i];
    pop.querySelector('.tour-step').textContent = `Bước ${i + 1}/${list.length}`;
    pop.querySelector('h3').textContent = s.t;
    pop.querySelector('.tour-d').textContent = s.d;
    next.textContent = i === list.length - 1 ? 'Đã hiểu' : 'Tiếp';
    resetCards();
    // Phần tử nằm TRONG thẻ (QR, điểm...) thì cuộn tới cả tấm thẻ: .card có overflow ẩn nhưng vẫn bị scrollIntoView cuộn bên trong, làm nội dung thẻ trượt lên và trống phần dưới
    const el = document.querySelector(s.sel);
    (el.closest('.card') || el).scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    next.focus({ preventScroll: true });
  }
  function stop() {
    cancelAnimationFrame(raf); root.remove(); stopCurrent = null; resetCards();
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
