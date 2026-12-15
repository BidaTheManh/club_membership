// Hộp "Xem ưu đãi hạng ...": dựng từ dữ liệu getTierBenefits (cách trình bày khớp TierInfo.kt ở app của chủ quán)
import { esc } from './utils.js';

const pct = n => (Math.round(n * 100) / 100).toString().replace('.', ','); // 2.5 -> 2,5
const clock = m => { const h = Math.floor(m / 60), r = m % 60; return h + 'h' + (r ? String(r).padStart(2, '0') : ''); }; // 450 -> 7h30, 540 -> 9h
const dayName = n => (n === 8 ? 'chủ nhật' : 'thứ ' + n);

// "10%"; rt = null: hạng chưa được cài đặt %
const rateHtml = (b, rt) => rt == null ? 'chưa cài đặt' : `<b class="ben-pct">${pct(rt)}%</b>`;

// Mỗi nhóm ngày là một khung; trong khung: "Giờ thường" / "Giờ ưu đãi" (hoặc 1 dòng duy nhất nếu giờ ưu đãi đang tắt)
const rowsOf = (b, r) => b.timeOn ? [['Giờ thường', r && r.normal], ['Giờ ưu đãi', r && r.special]] : [[null, r && r.normal]];

export const benefitsHtml = b => {
  const day = dayName(b.specialDay);
  const groups = b.specialDay
    ? [['Ngày thường, trừ ' + day, b.rates.normal], ['Ngày ưu đãi (' + day + ')', b.rates.specialDay]]
    : [[null, b.rates.normal]]; // không có ngày ưu đãi: chỉ một bảng, không có tiêu đề ngày
  const frames = groups.map(([h, r]) =>
    `${h ? `<h3 class="ben-h">${esc(h)}</h3>` : ''}<ul class="ben-frame">${rowsOf(b, r).map(([lab, v]) =>
      `<li>${lab ? `<b>${lab}:</b> ` : ''}${rateHtml(b, v)}</li>`).join('')}</ul>`).join('');
  const slots = b.timeOn
    ? `<div class="ben-slots"><b>Giờ ưu đãi:</b><div>${b.slots.map(s => `<span class="ben-chip">${clock(s.from)}–${clock(s.to)}</span>`).join('')}</div></div>` : '';
  return `<div class="ben">${frames}${slots}</div>`;
};
