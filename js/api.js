// Gọi máy chủ (Cloud Functions / GAS) + lưu phiên đăng nhập
export const LS = 'ttv_token';
export const S = { token: localStorage.getItem(LS), user: null };

export async function api(action, data = {}) {
  let r;
  try { // text/plain => không bị preflight CORS
    r = await fetch(CONFIG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...data, action, token: S.token }) });
  } catch (e) { const err = Error('Không kết nối được máy chủ, vui lòng thử lại'); err.network = true; throw err; } // network: để nơi gọi phân biệt mất mạng với lỗi thật
  const j = await r.json();
  if (!j.ok) { const err = Error(j.error); err.code = j.code; throw err; } // code: mã lỗi do máy chủ gửi kèm (nếu có)
  return j.data;
}
export function setSession(d) { S.user = d.user; if (d.token) { S.token = d.token; localStorage.setItem(LS, d.token); } }
export function clearSession() { localStorage.removeItem(LS); S.token = null; S.user = null; }

// Thông tin câu lạc bộ (tên, địa chỉ, SĐT) từ /club_info — S.club: undefined = chưa tải, null = tải lỗi
export async function loadClub() { try { S.club = await api('getClubInfo'); } catch (e) { S.club = null; } }
