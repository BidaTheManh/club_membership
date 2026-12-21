// Chọn giao diện Sáng / Tối: nút chuyển luôn hiện ở đầu trang.
// Lựa chọn được nhớ trên thiết bị (localStorage). Muốn mặc định theo cài đặt máy: đổi DEFAULT_THEME thành 'system'.
import { $, app } from './utils.js';

const KEY = 'ttv_theme';
const DEFAULT_THEME = 'dark'; // 'dark' | 'light' | 'system'
const COLORS = { dark: '#07070d', light: '#f6f1e7' }; // màu thanh trình duyệt trên điện thoại
const root = document.documentElement;

const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* bỏ qua */ } };
const systemTheme = () => (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
const initial = () => {
  const s = get(KEY);
  if (s === 'light' || s === 'dark') return s;
  return DEFAULT_THEME === 'system' ? systemTheme() : DEFAULT_THEME === 'light' ? 'light' : 'dark';
};

const ICON = {
  light: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  dark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
};

function paint(theme, animate) {
  if (animate) { root.classList.add('theme-anim'); setTimeout(() => root.classList.remove('theme-anim'), 500); }
  root.dataset.theme = theme;
  let m = document.querySelector('meta[name=theme-color]');
  if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
  m.content = COLORS[theme];
  const seg = $('.seg');
  if (seg) {
    seg.dataset.active = theme;
    seg.querySelectorAll('button').forEach(b => { const on = b.dataset.set === theme; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  }
}

export function initTheme() {
  const bar = document.createElement('div');
  bar.className = 'themebar';
  bar.innerHTML = `<span class="tb-label" id="tb-label">Giao diện</span>
    <div class="seg" role="radiogroup" aria-labelledby="tb-label"><i class="seg-thumb"></i>
      <button type="button" role="radio" data-set="light" title="Giao diện sáng, dễ nhìn ngoài trời">${ICON.light}Sáng</button>
      <button type="button" role="radio" data-set="dark" title="Giao diện tối, dịu mắt vào buổi tối">${ICON.dark}Tối</button>
    </div>`;
  app.before(bar);
  const seg = $('.seg', bar);

  const choose = t => { set(KEY, t); paint(t, true); };
  seg.querySelectorAll('button').forEach(b => { b.onclick = () => choose(b.dataset.set); });
  seg.addEventListener('keydown', e => { // phím mũi tên đổi giao diện (hỗ trợ bàn phím)
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault(); choose(root.dataset.theme === 'dark' ? 'light' : 'dark');
    $('.seg button[aria-checked=true]', bar)?.focus();
  });
  if (DEFAULT_THEME === 'system') matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (!get(KEY)) paint(systemTheme(), true); });

  paint(initial(), false);
}
