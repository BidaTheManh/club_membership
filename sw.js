/* Service worker của PWA "Thẻ thành viên".
   - File của web (cùng domain): ưu tiên tải mới từ mạng, mất mạng thì lấy bản đã lưu -> luôn thấy bản mới nhất khi online.
   - Font + thư viện QR (domain ngoài): lưu lại để lần sau mở nhanh và dùng được khi offline.
   - Các lệnh gọi máy chủ (POST tới GAS) không bao giờ được lưu.
   Khi sửa cấu trúc file, đổi VERSION để máy người dùng dọn bản cũ. */
const VERSION = 'v5';
const CACHE = 'ttv-' + VERSION;
const SHELL = [
  './', 'index.html', 'style.css', 'app.js', 'config.js', 'manifest.webmanifest',
  'css/base.css', 'css/card.css', 'css/components.css', 'css/fonts.css', 'css/theme-dark.css', 'css/theme-light.css', 'css/theme-toggle.css', 'css/tour.css',
  'js/api.js', 'js/avatar.js', 'js/benefits.js', 'js/card.js', 'js/constants.js', 'js/cropper.js', 'js/export.js', 'js/history.js',
  'js/main.js', 'js/theme.js', 'js/tour.js', 'js/ui.js', 'js/unit.js', 'js/utils.js', 'js/views.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];
const EXTERNAL = /(^|\.)(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)$/;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(SHELL.map(u => c.add(u)))) // thiếu 1 file (vd. icon) cũng không làm hỏng cả lần cài
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('ttv-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return; // POST gọi API: để trình duyệt tự xử lý
  const url = new URL(req.url);

  if (url.origin === location.origin) { // network-first
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() =>
        caches.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))
      )
    );
  } else if (EXTERNAL.test(url.hostname)) { // cache-first cho font/thư viện
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }))
    );
  }
});
