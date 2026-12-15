// Đơn vị kích thước của thẻ, không phụ thuộc cqw và không bị phóng chữ của app/hệ điều hành.
//   --u = 1% bề rộng thẻ (px)            -> css/card.css dùng cho kích thước, vị trí, khoảng cách
//   --f = --u chia hệ số phóng chữ (z)   -> css/card.css dùng cho font-size
// Hệ số phóng chữ (z): một số WebView/trình duyệt trong app (Zalo, Facebook...) nhân cỡ chữ theo cài đặt "Cỡ chữ" của máy.
// html{text-size-adjust:100%} (css/base.css) đã chặn phần lớn trường hợp; ở đây đo lại bằng một phần tử mẫu cỡ 100px,
// nếu chữ vẫn bị phóng thì chia ngược lại để chữ trên thẻ luôn đúng thiết kế.
//   metrics.z  : hệ số phóng chữ đo được trên màn hình (1 = không phóng)
//   metrics.hz : phần phóng chữ mà getComputedStyle KHÔNG phản ánh; js/export.js nhân vào cỡ chữ khi vẽ canvas để ảnh khớp màn hình
import { app } from './utils.js';

export const metrics = { z: 1, hz: 1 };
const root = document.documentElement;

function measureText() {
  try {
    const p = document.createElement('div');
    p.setAttribute('aria-hidden', 'true');
    p.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;margin:0;padding:0;border:0;white-space:nowrap;font:100px/1 sans-serif';
    p.textContent = 'Hg';
    document.body.appendChild(p);
    const h = p.getBoundingClientRect().height, cs = parseFloat(getComputedStyle(p).fontSize) || 100;
    p.remove();
    const fix = v => (isFinite(v) && v >= .7 && v <= 2.5 && Math.abs(v - 1) > .04 ? v : 1); // sai số nhỏ hoặc giá trị lạ thì coi như không phóng
    metrics.z = fix(h / 100);
    metrics.hz = fix(h / cs);
  } catch (e) { /* giữ mặc định 1 */ }
}

let lastW = 0;
export function syncUnit() {
  const st = document.querySelector('.stage'), w = st ? st.clientWidth : 0;
  if (!w || w === lastW) return;
  lastW = w;
  const u = w / 100;
  root.style.setProperty('--u', u + 'px');
  root.style.setProperty('--f', (u / metrics.z) + 'px');
}

export function initUnit() {
  measureText();
  syncUnit();
  addEventListener('resize', syncUnit);
  addEventListener('orientationchange', syncUnit);
  if (window.ResizeObserver) new ResizeObserver(syncUnit).observe(app);   // đổi bề rộng khung (xoay màn hình, mở/đóng thanh bên...)
  new MutationObserver(syncUnit).observe(app, { childList: true });        // màn hình được vẽ lại (đăng nhập -> thẻ): đặt đơn vị trước khi trình duyệt vẽ
}
