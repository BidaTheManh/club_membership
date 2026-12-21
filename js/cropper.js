// Hộp căn chỉnh ảnh đại diện: kéo để di chuyển, thanh trượt / hai ngón tay / lăn chuột để phóng to - thu nhỏ.
// Trả về ảnh JPEG vuông (data URL) hoặc null nếu người dùng bấm Hủy.
import { loadBitmap, encodeSquare } from './avatar.js';

export async function cropAvatar(file) {
  const bmp = await loadBitmap(file);
  return new Promise(resolve => {
    const dlg = document.createElement('dialog'); dlg.className = 'crop';
    dlg.innerHTML = `<h2>Căn chỉnh ảnh đại diện</h2>
      <div class="dlg-scroll">
        <p class="crop-tip"><b>Kéo ảnh</b> để di chuyển. Dùng <b>thanh trượt</b> hoặc <b>hai ngón tay</b> để phóng to, thu nhỏ. Phần nằm trong vòng tròn sẽ hiện trên thẻ.</p>
        <div class="crop-stage"><canvas aria-label="Vùng căn chỉnh ảnh"></canvas></div>
        <label class="crop-zoom"><span>Nhỏ</span><input class="zoom" type="range" min="1" max="4" step="0.01" value="1" aria-label="Phóng to ảnh"><span>Lớn</span></label>
      </div>
      <div class="dlg-foot crop-foot"><button type="button" class="btn ghost" data-act="cancel">Hủy</button><button type="button" class="btn" data-act="ok">Dùng ảnh này</button></div>`;
    document.body.appendChild(dlg);

    const stage = dlg.querySelector('.crop-stage'), cv = dlg.querySelector('canvas'), zoom = dlg.querySelector('.zoom'), g = cv.getContext('2d');
    const W = bmp.width, H = bmp.height, base = Math.min(W, H);
    let z = 1, cx = W / 2, cy = H / 2, done = false;
    const sideOf = () => base / z;
    const clamp = () => { const s = sideOf(); cx = Math.min(Math.max(cx, s / 2), W - s / 2); cy = Math.min(Math.max(cy, s / 2), H - s / 2); };

    function draw() {
      clamp();
      const P = cv.width, s = sideOf();
      g.clearRect(0, 0, P, P);
      g.drawImage(bmp, cx - s / 2, cy - s / 2, s, s, 0, 0, P, P);
      g.save(); g.beginPath(); g.rect(0, 0, P, P); g.arc(P / 2, P / 2, P / 2 - P * .02, 0, Math.PI * 2, true);
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fill('evenodd'); // làm tối phần nằm ngoài vòng tròn
      g.beginPath(); g.arc(P / 2, P / 2, P / 2 - P * .02, 0, Math.PI * 2);
      g.strokeStyle = '#f2c66d'; g.lineWidth = Math.max(2, P * .008); g.stroke(); g.restore();
    }
    const setZoom = v => { z = Math.min(4, Math.max(1, v)); zoom.value = z; draw(); };
    const fit = () => { const d = window.devicePixelRatio || 1, w = stage.clientWidth; cv.width = cv.height = Math.round(w * d); draw(); };

    // kéo / chụm hai ngón
    const pts = new Map(); let lastDist = 0;
    const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) lastDist = dist(); });
    cv.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return;
      const k = sideOf() / stage.clientWidth; // 1px màn hình = k px ảnh gốc
      if (pts.size === 1) { cx -= (e.clientX - p.x) * k; cy -= (e.clientY - p.y) * k; p.x = e.clientX; p.y = e.clientY; draw(); }
      else { p.x = e.clientX; p.y = e.clientY; const d = dist(); if (lastDist) setZoom(z * d / lastDist); lastDist = d; }
    });
    const up = e => { pts.delete(e.pointerId); lastDist = 0; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); setZoom(z * Math.exp(-e.deltaY * 0.002)); }, { passive: false });
    zoom.addEventListener('input', () => setZoom(+zoom.value));

    const finish = result => { if (done) return; done = true; if (dlg.open) dlg.close(); dlg.remove(); bmp.close?.(); resolve(result); };
    dlg.addEventListener('close', () => finish(null)); // nhấn Esc
    dlg.addEventListener('click', e => {
      const act = e.target.dataset?.act;
      if (act === 'cancel') finish(null);
      if (act === 'ok') { clamp(); const s = sideOf(); finish(encodeSquare(bmp, cx - s / 2, cy - s / 2, s)); }
    });
    dlg.showModal(); requestAnimationFrame(fit);
  });
}
