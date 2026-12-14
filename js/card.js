// Giao diện thẻ thành viên trên web (HTML + QR + hiệu ứng đếm điểm)
import { esc, money } from './utils.js';
import { FONTS, tplOf, tierOf, fontScale, fontPair } from './constants.js';
import { S } from './api.js';

export const qrText = u => u.phone || u.username;
function qrHtml(text) { // QR tự vẽ từ ma trận; thư viện lỗi/offline thì bỏ qua QR
  if (!text || typeof qrcode !== 'function') return '';
  try {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c},${r}h1v1h-1z`;
    return `<div class="qr" role="img" aria-label="Mã QR ${esc(text)}"><svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${d}"/></svg></div>`;
  } catch (e) { return ''; }
}
const ptsK = m => m.length > 11 ? .7 : m.length > 9 ? .83 : m.length > 7 ? .93 : 1; // số điểm dài thì chữ nhỏ lại
export const initialOf = u => (((u.displayName || '?').trim().split(' ').pop() || '?')[0] || '?').toUpperCase();
export const clubTitle = c => 'CLB Bi-a ' + String((c && c.name) || '').trim();
export const cardHtml = (u, enter) => {
  const t = tplOf(u.card_template_id), has = !!u.avatar_url; // có ảnh -> bố cục ảnh to bên trái; chưa có -> bỏ khung ảnh, dàn lại bố cục
  const font = FONTS.includes(u.card_font) ? u.card_font : FONTS[0], size = +u.card_font_size || 16, tier = tierOf(u.loyalty_tier); // tier = null (chưa có hạng) -> không hiện huy hiệu
  return `<div class="card ${has ? 'has-av' : 'no-av'}${enter ? ' enter' : ''}" style="--c1:${t.c[0]};--c2:${t.c[1]};--c3:${t.c[2]};--fg:${t.fg};--ac:${t.ac};--nf:'${font}',${fontPair(font).generic};--hf:'${fontPair(font).head}',${fontPair(font).generic};--bf:'${fontPair(font).body}',${fontPair(font).generic};--m:${size / 16};--s:${Math.min(1.7, (size / 16) * fontScale(font))}">
    <i class="orb o1"></i><i class="orb o2"></i><i class="glare"></i>
    ${S.club && S.club.name ? `<span class="club">${esc(clubTitle(S.club))}</span>` : ''}<div class="hd"><span class="brand">Thẻ thành viên</span>${tier ? `<span class="tier" style="background:linear-gradient(135deg,${tier.c[0]},${tier.c[1]} 55%,${tier.c[2]});color:${tier.fg}">${esc(tier.l)}</span>` : ''}</div><span class="chip" aria-hidden="true"></span>
    ${has ? `<div class="av"><img src="${esc(u.avatar_url)}" alt="Ảnh thẻ"></div>` : '<i class="rule"></i>'}
    <div class="who"><small>${esc(u.namePrefix)}</small><strong>${esc(u.displayName)}</strong></div>
    <div class="pts"><small>Điểm tích lũy</small><span data-pts="${+u.points || 0}" style="--k:${ptsK(money(u.points || 0))}">${money(u.points || 0)}</span></div>${qrHtml(qrText(u))}</div>`;
};
export function countUp(el) { // điểm chạy từ 0 lên khi mở thẻ
  if (!el) return;
  const to = +el.dataset.pts || 0;
  if (!to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = performance.now();
  const step = t => { const p = Math.min(1, (t - t0) / 900); el.textContent = money(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
