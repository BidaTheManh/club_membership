// Dòng hiển thị trong "Lịch sử điểm"
import { esc, money } from './utils.js';

const k = n => (Math.round(n * 100) / 100).toString().replace('.', ',') + 'k'; // 30 -> 30k, 1.5 -> 1,5k
// Giờ chơi tích lũy (đơn vị phút trong DB) -> "12 giờ 30 phút"; server cũ chưa trả trường này thì không hiện gì
export const playTimeHtml = m => {
  if (m == null) return '';
  const t = Math.max(0, Math.round(+m || 0)), h = Math.floor(t / 60), r = t % 60;
  const txt = h ? h + ' giờ' + (r ? ' ' + r + ' phút' : '') : r + ' phút';
  return `<div class="play-total"><span>Giờ chơi tích lũy</span><strong>${txt}</strong></div>`;
};
const histInfo = h => {
  const t = h.tableAmountOriginal;
  if (h.type === 'earn' && h.earnRate != null && t != null)
    return `Tích điểm ${h.earnRate}% từ bill ${k(t)} tiền bàn`;
  if (h.type === 'redeem' && t != null) {
    const d = Math.abs(h.amount);
    return t > d ? `Giảm ${k(d)} • Tiền bàn còn ${k(t - d)}` : `Miễn phí tiền bàn (Giảm ${k(d)})`;
  }
  return h.note || ''; // dữ liệu cũ không có trường mới thì hiện note
};
export const histRow = h => { const info = histInfo(h); return `<li><div><strong>${h.type === 'redeem' ? 'Đổi điểm' : 'Tích điểm'}</strong>
  <small>${new Date(h.createdAt).toLocaleString('vi-VN')}</small>${info ? `<small>${esc(info)}</small>` : ''}</div>
  <div class="amt ${h.amount < 0 ? 'neg' : 'pos'}">${h.amount > 0 ? '+' : ''}${money(h.amount)}<small>Còn ${money(h.pointAfter)}</small></div></li>`; };
