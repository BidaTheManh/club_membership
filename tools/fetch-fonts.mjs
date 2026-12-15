// Tự host font: tải font (woff2) từ Google Fonts về thư mục fonts/, sinh css/fonts.css và đổi index.html sang dùng font cục bộ.
// Lý do: trình duyệt trong app (Zalo...) hay tải Google Fonts chậm/bị chặn => thẻ hiện font dự phòng, độ rộng chữ khác, ngắt dòng lệch.
// Chạy: node tools/fetch-fonts.mjs        (cần Node 18+ và có mạng; workflow deploy.yml đã tự chạy bước này mỗi lần deploy)
// An toàn: chỉ khi tải đủ TẤT CẢ font mới ghi css/fonts.css và sửa index.html; lỗi giữa chừng thì index.html giữ nguyên (vẫn dùng Google Fonts).
// Chạy lại nhiều lần không sao. Muốn đổi font/độ đậm: sửa FAMILIES (phải khớp với js/constants.js) rồi chạy lại.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FAMILIES = 'family=Be+Vietnam+Pro:wght@400;600;800&family=Roboto:wght@400;700&family=Montserrat:wght@400;700&family=Lora:wght@400;700&family=Playfair+Display:wght@400;700&family=Dancing+Script:wght@400;700';
const SUBSETS = new Set(['latin', 'latin-ext', 'vietnamese']); // đủ cho tiếng Việt; bỏ cyrillic, greek... cho nhẹ
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'; // UA mới để Google trả woff2

const get = async (url, binary) => {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return binary ? Buffer.from(await res.arrayBuffer()) : res.text();
};
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const css = await get(`https://fonts.googleapis.com/css2?${FAMILIES}&display=swap`);
const blocks = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g)].filter(m => SUBSETS.has(m[1]));
if (!blocks.length) throw new Error('Không đọc được danh sách font từ Google Fonts');

const files = new Map(); // url gốc -> tên file cục bộ (nhiều độ đậm có thể dùng chung 1 file font biến thiên)
const out = [];
for (const [, subset, face] of blocks) {
  const family = /font-family:\s*'([^']+)'/.exec(face)[1], weight = /font-weight:\s*(\d+)/.exec(face)[1];
  const url = /url\((https:[^)]+\.woff2)\)/.exec(face)[1];
  if (!files.has(url)) files.set(url, `${slug(family)}-${weight}-${subset}.woff2`);
  out.push(`/* ${subset} */\n` + face.replace(url, `../fonts/${files.get(url)}`));
}

await mkdir(path.join(ROOT, 'fonts'), { recursive: true });
const data = new Map();
for (const [url, name] of files) data.set(name, await get(url, true)); // lỗi ở đây => dừng, chưa ghi gì
for (const [name, buf] of data) await writeFile(path.join(ROOT, 'fonts', name), buf);
await writeFile(path.join(ROOT, 'css', 'fonts.css'), '/* Sinh tự động bởi tools/fetch-fonts.mjs, đừng sửa tay */\n' + out.join('\n') + '\n');

// index.html: thay các thẻ <link> Google Fonts bằng css/fonts.css (chỉ khi còn Google Fonts)
const file = path.join(ROOT, 'index.html');
let html = await readFile(file, 'utf8');
if (/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(html)) {
  html = html
    .replace(/[ \t]*<link[^>]+fonts\.gstatic\.com[^>]*>\r?\n/g, '')
    .replace(/[ \t]*<link[^>]+href="https:\/\/fonts\.googleapis\.com"[^>]*>\r?\n/g, '')
    .replace(/[ \t]*<link[^>]+href="https:\/\/fonts\.googleapis\.com\/css2[^>]*>\r?\n/g, '<link rel="stylesheet" href="css/fonts.css">\n');
  await writeFile(file, html);
}
console.log(`Xong: ${data.size} file font trong fonts/, đã tạo css/fonts.css`);
