// Xuất thẻ thành ảnh PNG: đọc vị trí/kích thước từng phần tử trên thẻ đang hiển thị rồi vẽ lại bằng canvas
import { $, money } from './utils.js';
import { FONTS, tplOf, tierOf, fontPair } from './constants.js';
import { qrText, initialOf, clubTitle } from './card.js';
import { S, api } from './api.js';
import { metrics } from './unit.js';

const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
function rrPath(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function fitText(c, text, maxW) {
  if (c.measureText(text).width <= maxW) return text;
  while (text.length > 1 && c.measureText(text + '…').width > maxW) text = text.slice(0, -1);
  return text + '…';
}
const loadImg = src => new Promise((ok, no) => {
  const i = new Image();
  if (!src.startsWith('data:')) { i.crossOrigin = 'anonymous'; src += (src.includes('?') ? '&' : '?') + 'cors=1'; } // tránh dùng bản ảnh cache không có CORS
  i.onload = () => ok(i); i.onerror = no; i.src = src;
});
function wrapLines(c, str, maxW, maxLines) { // ngắt dòng giống trình duyệt: theo từ, từ quá dài thì cắt theo ký tự
  const out = []; let cur = '';
  for (const word of str.split(/\s+/).filter(Boolean)) {
    let w = word;
    const t = cur ? cur + ' ' + w : w;
    if (c.measureText(t).width <= maxW) { cur = t; continue; }
    if (cur) { out.push(cur); cur = ''; }
    while (c.measureText(w).width > maxW && w.length > 1) {
      let n = w.length; while (n > 1 && c.measureText(w.slice(0, n)).width > maxW) n--;
      out.push(w.slice(0, n)); w = w.slice(n);
    }
    cur = w;
  }
  if (cur) out.push(cur);
  if (out.length > maxLines) { const rest = out.slice(maxLines - 1).join(' '); out.length = maxLines - 1; out.push(fitText(c, rest, maxW)); }
  return out.length ? out : [''];
}
// Vẽ ảnh dựa trên chính thẻ đang hiển thị: lấy vị trí/kích thước/font của từng phần tử trong DOM rồi nhân tỉ lệ => bố cục luôn giống màn hình
// Ảnh đại diện đã lưu trên Cloud Storage: lấy qua máy chủ (không cần cấu hình CORS cho bucket), dự phòng tải trực tiếp
async function loadAvatar(url) {
  if (url.startsWith('data:')) return loadImg(url);
  try { return await loadImg((await api('getAvatar')).image); } catch (e) { return loadImg(url); }
}
async function renderCard(u) {
  const card = $('#tilt .card');
  if (!card) throw Error('Không tìm thấy thẻ để xuất ảnh');
  const t = tplOf(u.card_template_id), fam = FONTS.includes(u.card_font) ? u.card_font : FONTS[0];
  const SC = 2000 / card.offsetWidth, W = Math.round(card.offsetWidth * SC), H = Math.round(card.offsetHeight * SC);
  const pair = fontPair(fam), fams = [...new Set([fam, pair.head, pair.body])]; // font tên + font tên CLB + font chữ nhỏ
  await Promise.all(fams.flatMap(f => [400, 600, 700].map(w => document.fonts.load(`${w} 40px "${f}"`).catch(() => {}))));
  let img = null, avatarFailed = false;
  if (u.avatar_url) { try { img = await loadAvatar(u.avatar_url); } catch (e) { avatarFailed = true; } }

  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), native = 'letterSpacing' in c;
  const px = v => (parseFloat(v) || 0) * SC, HZ = metrics.hz; // HZ: phần phóng chữ mà getComputedStyle không tính (thường = 1), xem js/unit.js
  const rel = el => { let x = 0, y = 0, e = el; while (e && e !== card) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x * SC, y: y * SC, w: el.offsetWidth * SC, h: el.offsetHeight * SC }; };
  const text = (el, str, o = {}) => {
    const s = getComputedStyle(el), r = rel(el), size = px(s.fontSize) * HZ, ls = px(s.letterSpacing);
    if (s.textTransform === 'uppercase') str = str.toUpperCase();
    c.save(); c.globalAlpha = +s.opacity; c.fillStyle = s.color; c.font = `${s.fontWeight} ${size}px ${s.fontFamily}`; // đúng font của từng vùng chữ
    c.textBaseline = 'middle'; c.textAlign = o.center ? 'center' : 'left';
    if (native) c.letterSpacing = ls + 'px';
    const x = o.center ? r.x + r.w / 2 : r.x;
    const draw = (line, y) => {
      if (ls && !native) { let cx = x; for (const ch of line) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + ls; } } else c.fillText(line, x, y);
    };
    if (o.wrap) { const lh = px(s.lineHeight) * HZ || size * 1.2; wrapLines(c, str, r.w, o.wrap).forEach((ln, i) => draw(ln, r.y + lh * (i + .5))); }
    else draw(o.fit ? fitText(c, str, r.w) : str, r.y + r.h / 2 + (o.dy || 0));
    c.restore();
  };

  // nền + hiệu ứng (cắt theo bo góc)
  const R = px(getComputedStyle(card).borderTopLeftRadius);
  c.save(); rrPath(c, 0, 0, W, H, R); c.clip();
  const o = (W + H) * 0.25, g = c.createLinearGradient(W / 2 - o, H / 2 - o, W / 2 + o, H / 2 + o); // 135deg như CSS
  g.addColorStop(0, t.c[0]); g.addColorStop(.55, t.c[1]); g.addColorStop(1, t.c[2]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = W * .001;
  for (let r = W * .014; r < W * 1.2; r += W * .015) { c.beginPath(); c.arc(W, 0, r, 0, Math.PI * 2); c.stroke(); }
  card.querySelectorAll('.orb').forEach(el => {
    const r = rel(el), cx = r.x + r.w / 2, cy = r.y + r.h / 2, rad = r.w * 0.707 * 0.65, rg = c.createRadialGradient(cx, cy, 0, cx, cy, rad);
    rg.addColorStop(0, hexA(t.ac, .3)); rg.addColorStop(1, hexA(t.ac, 0)); c.fillStyle = rg; c.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  });
  const sg = c.createLinearGradient(0, 0, W, H * .65);
  sg.addColorStop(.35, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,255,255,.1)'); sg.addColorStop(.65, 'rgba(255,255,255,0)');
  c.fillStyle = sg; c.fillRect(0, 0, W, H);
  c.restore();
  rrPath(c, SC / 2, SC / 2, W - SC, H - SC, R); c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = SC; c.stroke();

  // thương hiệu
  const cl = card.querySelector('.club'); if (cl) text(cl, clubTitle(S.club), { fit: true });
  text(card.querySelector('.brand'), 'Thẻ thành viên');

  // chip
  const chip = card.querySelector('.chip'), cr = rel(chip);
  c.save(); rrPath(c, cr.x, cr.y, cr.w, cr.h, px(getComputedStyle(chip).borderTopLeftRadius)); c.clip();
  const cg = c.createLinearGradient(cr.x, cr.y, cr.x + cr.w, cr.y + cr.h);
  cg.addColorStop(0, '#f6e3a1'); cg.addColorStop(.5, '#c9a24a'); cg.addColorStop(1, '#f1d98f');
  c.fillStyle = cg; c.fillRect(cr.x, cr.y, cr.w, cr.h);
  c.fillStyle = 'rgba(0,0,0,.25)';
  c.fillRect(cr.x + cr.w * .32, cr.y, cr.w * .02, cr.h); c.fillRect(cr.x + cr.w * .66, cr.y, cr.w * .02, cr.h);
  c.fillRect(cr.x, cr.y + cr.h * .46, cr.w, cr.h * .08);
  c.restore();

  // huy hiệu hạng thành viên (nếu có)
  const tg = card.querySelector('.tier'), tr = tierOf(u.loyalty_tier);
  if (tg && tr) {
    const r = rel(tg), gg = c.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    gg.addColorStop(0, tr.c[0]); gg.addColorStop(.55, tr.c[1]); gg.addColorStop(1, tr.c[2]);
    c.save(); rrPath(c, r.x, r.y, r.w, r.h, r.h / 2); c.fillStyle = gg; c.fill();
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = SC * .6; c.stroke(); c.restore();
    text(tg, tr.l, { center: true, dy: -px(getComputedStyle(tg).paddingBottom) / 2 }); // chữ nằm trong phần trên (trừ padding đáy) như trên màn hình
  }

  // ảnh đại diện
  // (bố cục không có ảnh: không có khung ảnh, thay bằng vạch nhấn)
  const av = card.querySelector('.av');
  if (av) {
    const ar = rel(av), lw = W * .0025;
    const shape = (grow = 0) => { c.beginPath(); c.arc(ar.x + ar.w / 2, ar.y + ar.h / 2, ar.w / 2 + grow, 0, Math.PI * 2); };
    shape(); c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
    c.save(); shape(); c.clip();
    if (img) { const m = Math.min(img.width, img.height); c.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, ar.x, ar.y, ar.w, ar.h); }
    c.restore();
    shape(lw / 2); c.strokeStyle = t.ac; c.lineWidth = lw; c.stroke();
  }
  const rl = card.querySelector('.rule');
  if (rl) { const r = rel(rl); c.save(); c.globalAlpha = .9; c.fillStyle = t.ac; rrPath(c, r.x, r.y, r.w, r.h, r.h / 2); c.fill(); c.restore(); }

  // danh xưng, tên, điểm
  text(card.querySelector('.who small'), String(u.namePrefix || ''));
  text(card.querySelector('.who strong'), String(u.displayName || ''), { wrap: 2 });
  // Ảnh tải về: thay số điểm bằng địa chỉ + SĐT của câu lạc bộ (nếu có); trên web vẫn hiện điểm
  const club = S.club || {}, info = [];
  if (club.address) info.push(['Địa chỉ: ', club.address]);
  if (club.phone) info.push(['SĐT: ', club.phone]);
  if (info.length) {
    const pr = rel(card.querySelector('.pts')), cs = getComputedStyle(card), sc = parseFloat(cs.getPropertyValue('--m')) || 1;
    const size = W * .029 * sc, lh = size * 1.45, blocks = [];
    c.save(); c.textBaseline = 'middle'; c.textAlign = 'left'; if (native) c.letterSpacing = '0px';
    info.forEach(([lab, val]) => {
      c.font = `400 ${size}px ${cs.fontFamily}`; const lw = c.measureText(lab).width;
      c.font = `700 ${size}px ${cs.fontFamily}`; blocks.push({ lab, lw, lines: wrapLines(c, val, pr.w - lw, 2) });
    });
    let y = pr.y + pr.h - blocks.reduce((n, b) => n + b.lines.length, 0) * lh; // căn sát đáy, thẳng hàng với mã QR
    blocks.forEach(b => {
      c.font = `400 ${size}px ${cs.fontFamily}`; c.fillStyle = t.fg; c.globalAlpha = .78; c.fillText(b.lab, pr.x, y + lh / 2);
      c.font = `700 ${size}px ${cs.fontFamily}`; c.globalAlpha = 1;
      b.lines.forEach((ln, i) => c.fillText(ln, pr.x + b.lw, y + lh * (i + .5)));
      y += b.lines.length * lh;
    });
    c.restore();
  } else {
    text(card.querySelector('.pts small'), 'Điểm tích lũy');
    text(card.querySelector('.pts span'), money(u.points || 0));
  }

  // QR
  const qe = card.querySelector('.qr'), qt = qrText(u);
  if (qe && qt && typeof qrcode === 'function') {
    try {
      const r = rel(qe), pad = px(getComputedStyle(qe).paddingLeft);
      rrPath(c, r.x, r.y, r.w, r.h, px(getComputedStyle(qe).borderTopLeftRadius)); c.fillStyle = '#fff'; c.fill();
      const q = qrcode(0, 'M'); q.addData(qt); q.make();
      const n = q.getModuleCount(), m = (r.w - 2 * pad) / n; c.fillStyle = '#000';
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (q.isDark(a, b)) {
        const x0 = Math.floor(r.x + pad + b * m), y0 = Math.floor(r.y + pad + a * m);
        c.fillRect(x0, y0, Math.ceil(r.x + pad + (b + 1) * m) - x0, Math.ceil(r.y + pad + (a + 1) * m) - y0);
      }
    } catch (e) { /* bỏ qua QR */ }
  }
  return { canvas: cv, avatarFailed };
}
const slug = s => String(s || 'the').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'the';
// Trình duyệt TRONG app (Zalo, Facebook, Messenger, Instagram, TikTok...) và Android WebView thường bỏ qua lệnh tải file (<a download>) nhưng vẫn không báo lỗi
// => không thể biết đã lưu hay chưa. Ở đó hiện ảnh ngay trong hộp thoại để người dùng nhấn giữ và lưu ảnh (cách chạy được trên mọi trình duyệt).
const IN_APP = /Zalo|FBAN|FBAV|FB_IAB|Instagram|Line\/|Messenger|MicroMessenger|TikTok|Snapchat|; wv\)/i;
function previewImage(src) {
  const d = document.createElement('dialog');
  d.innerHTML = `<h2>Ảnh thẻ của bạn</h2><div class="dlg-scroll">
    <p class="crop-tip"><b>Nhấn giữ vào ảnh</b> rồi chọn <b>Lưu ảnh</b> (hoặc <b>Tải ảnh xuống</b>) để lưu về máy. Hoặc mở trang này bằng Chrome/Safari (menu ⋮ → Mở bằng trình duyệt) rồi bấm Tải ảnh thẻ.</p>
    <img class="card-img" alt="Ảnh thẻ thành viên" src="${src}"></div>
    <div class="dlg-foot"><button type="button" class="btn" data-close>Đóng</button></div>`;
  d.onclick = e => { if (e.target.hasAttribute('data-close') || e.target === d) d.close(); };
  d.addEventListener('close', () => d.remove());
  document.body.appendChild(d);
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
}
// Trả về { avatarFailed, mode }: mode = 'download' (đã gửi lệnh tải) hoặc 'preview' (hiện ảnh để người dùng tự lưu)
export async function downloadCard(u) {
  const { canvas, avatarFailed } = await renderCard(u);
  if (IN_APP.test(navigator.userAgent)) { previewImage(canvas.toDataURL('image/png')); return { avatarFailed, mode: 'preview' }; }
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  if (!blob) throw Error('Không tạo được ảnh thẻ, vui lòng thử lại');
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = 'the-thanh-vien-' + slug(u.displayName) + '.png';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { avatarFailed, mode: 'download' };
}
