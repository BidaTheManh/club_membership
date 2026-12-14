// Hằng số giao diện: font, cỡ chữ, 6 mẫu thẻ
export const FONTS = ['Be Vietnam Pro', 'Roboto', 'Montserrat', 'Lora', 'Playfair Display', 'Dancing Script'];
export const SIZES = [{ v: 14, l: 'Nhỏ' }, { v: 16, l: 'Vừa' }, { v: 19, l: 'Lớn' }];

// 6 mẫu thẻ (id 1-6 khớp với backend). c = 3 màu nền chéo, fg = màu chữ, ac = màu nhấn
export const TPLS = [
  { id: 1, c: ['#08080c', '#1a1710', '#33290f'], fg: '#f6e7c1', ac: '#e2bb5a' }, // Obsidian Gold
  { id: 2, c: ['#03231c', '#0a4d3d', '#14866b'], fg: '#eafff7', ac: '#8cf0cb' }, // Emerald
  { id: 3, c: ['#170c33', '#4a2bb0', '#e0489f'], fg: '#ffffff', ac: '#ffd3f1' }, // Aurora
  { id: 4, c: ['#2a1019', '#8c3d58', '#f0a58f'], fg: '#fff6f1', ac: '#ffe1cf' }, // Rosé
  { id: 5, c: ['#040f2b', '#0a3a9c', '#1fb6e6'], fg: '#ffffff', ac: '#a5f1ff' }, // Ocean
  { id: 6, c: ['#faf6ec', '#efe6d2', '#d8c8a4'], fg: '#2b2314', ac: '#8f6f22' }  // Pearl
].map(t => ({ ...t, bg: `linear-gradient(135deg,${t.c[0]} 0%,${t.c[1]} 55%,${t.c[2]} 100%)` }));
export const tplOf = id => TPLS.find(x => x.id === id) || TPLS[0];

// Hạng thành viên (khớp loyalty_tier ở backend): nhãn hiển thị, 3 màu nền huy hiệu, màu chữ. Dùng chung cho thẻ trên web và ảnh tải về
export const TIER_LABELS = {
  silver: { l: 'Hạng bạc', c: ['#f6f8fa', '#aab3be', '#e8ecf0'], fg: '#2a323d' },
  gold: { l: 'Hạng vàng', c: ['#fbe9a6', '#d5a23a', '#f6dd8d'], fg: '#3a2a05' },
  diamond: { l: 'Hạng kim cương', c: ['#e3fbff', '#7ed6ff', '#c4b8ff'], fg: '#0c2a44' }
};
export const tierOf = k => TIER_LABELS[String(k || '').toLowerCase()] || null;

// Chỉ TÊN thành viên dùng font người dùng chọn; các phần còn lại dùng font cố định để phân cấp thông tin
// (tên CLB: Playfair Display, nhãn + số: Be Vietnam Pro). Mỗi font có độ lớn thị giác khác nhau nên tên được nhân hệ số này
// (đo từ chiều cao chữ x và độ rộng ký tự thật của từng font, lấy Be Vietnam Pro làm chuẩn 1).
export const FONT_SCALE = { 'Be Vietnam Pro': 1, 'Roboto': 1.04, 'Montserrat': 0.97, 'Lora': 1.05, 'Playfair Display': 1.1, 'Dancing Script': 1.35 };
export const fontScale = f => FONT_SCALE[f] || 1;

// Ghép cặp font: font tên là KHÔNG CHÂN (sans) thì mọi chữ khác trên thẻ cũng không chân; là CÓ CHÂN (serif) thì mọi chữ khác có chân.
// Chữ nhỏ (nhãn, số điểm, địa chỉ) dùng font nét đều, cấu trúc chắc: Be Vietnam Pro (sans) / Lora (serif). Tên CLB dùng font tiêu đề: Be Vietnam Pro / Playfair Display.
export const FONT_KIND = { 'Be Vietnam Pro': 'sans', 'Roboto': 'sans', 'Montserrat': 'sans', 'Dancing Script': 'sans', 'Lora': 'serif', 'Playfair Display': 'serif' };
const PAIRS = {
  sans: { head: 'Be Vietnam Pro', body: 'Be Vietnam Pro', generic: 'system-ui,sans-serif' },
  serif: { head: 'Playfair Display', body: 'Lora', generic: 'Georgia,serif' }
};
export const fontPair = f => PAIRS[FONT_KIND[f] === 'serif' ? 'serif' : 'sans'];
