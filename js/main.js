// Điểm khởi động của ứng dụng
import { S, api, setSession, clearSession, loadClub } from './api.js';
import { authView, editor } from './views.js';
import { initTheme } from './theme.js';
import { initUnit } from './unit.js';
import { $, app } from './utils.js';

initTheme(); // nút chọn giao diện Sáng/Tối
initUnit();  // đơn vị kích thước của thẻ (--u, --f), không phụ thuộc cqw

// Mất mạng khi mở app (hay gặp với PWA): giữ nguyên phiên đăng nhập, cho thử lại thay vì đăng xuất
function offlineView() {
  app.innerHTML = `<h1>CLB Bi-a Thế Mạnh</h1>
  <p class="sub">Không kết nối được máy chủ. Bạn kiểm tra mạng rồi thử lại nhé.</p>
  <button type="button" class="btn" id="retry">Thử lại</button>`;
  $('#retry').onclick = () => location.reload();
}

(async function boot() {
  if (S.token) {
    try { const [d] = await Promise.all([api('getProfile'), loadClub()]); setSession(d); return editor(); }
    catch (e) { if (e.network) return offlineView(); clearSession(); }
  }
  authView(false);
})();
