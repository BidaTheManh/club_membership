/**
 * THẺ THÀNH VIÊN - Cloud Functions for Firebase (2nd gen), thay cho Code.gs
 * Một endpoint duy nhất: POST /api  (body JSON { action, token, ... }) -> { ok, data } | { ok:false, error }
 *
 * Cài đặt (xem hướng dẫn kèm theo):
 *   firebase functions:secrets:set PEPPER        (PHẢI dán đúng giá trị PEPPER đang dùng ở GAS)
 *   firebase functions:secrets:set TOKEN_SECRET  (dán giá trị cũ để giữ đăng nhập; đặt mới thì mọi người phải đăng nhập lại)
 *   Tham số tùy chọn (file .env): BUCKET=<project>.firebasestorage.app , DATABASE_URL=https://...firebasedatabase.app
 * KHÔNG đổi PEPPER sau khi đã có user (sẽ làm hỏng mật khẩu cũ).
 */
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret, defineString } = require('firebase-functions/params');
const admin = require('firebase-admin');
const crypto = require('crypto');

const PEPPER = defineSecret('PEPPER');
const TOKEN_SECRET = defineSecret('TOKEN_SECRET');
const BUCKET = defineString('BUCKET', { default: '' });
const DATABASE_URL = defineString('DATABASE_URL', { default: '' });

const CFG = { TEMPLATES: 6, MAX_FAIL: 5, SESSION_DAYS: 30,
  FONTS: ['Be Vietnam Pro', 'Roboto', 'Montserrat', 'Lora', 'Playfair Display', 'Dancing Script'], SIZES: [14, 16, 19] };
const BAD = 'Tên đăng nhập/SĐT không đúng';
const LOCK = 'Liên hệ chủ quán để đổi mật khẩu';

const E = (m, code) => { const e = new Error(m); e.user = true; if (code) e.code = code; return e; };

// ---------- Realtime Database (Admin SDK, bỏ qua Rules) ----------
let _db = null;
const ref = p => {
  if (!_db) {
    const url = DATABASE_URL.value();
    admin.initializeApp(url ? { databaseURL: url } : undefined);
    _db = admin.database();
  }
  return _db.ref('loyalty_cards' + (p ? '/' + p : ''));
};
const get_ = async p => (await ref(p).get()).val();

// Giữ chỗ login_ids/<K> một cách nguyên tử (chống 2 người đăng ký trùng cùng lúc)
const claim_ = async (K, uid) => (await ref('login_ids/' + K).transaction(c => (c === null ? uid : undefined))).committed;

// ---------- Băm & token (tương thích với bản GAS cũ) ----------
const sha_ = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
const pwHash_ = (uid, pw) => sha_(PEPPER.value() + ':' + uid + ':' + pw);
const sign_ = s => crypto.createHmac('sha256', TOKEN_SECRET.value()).update(s, 'utf8').digest('base64').replace(/\+/g, '-').replace(/\//g, '_');

// Token gắn với passwordHash => đổi mật khẩu sẽ vô hiệu token cũ
function mkToken_(uid, u) {
  const b = uid + '|' + (Date.now() + CFG.SESSION_DAYS * 864e5);
  return b + '|' + sign_(b + '|' + u.passwordHash.slice(0, 16));
}
async function auth_(token) {
  const [uid, exp, sig] = String(token || '').split('|');
  const bad = E('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  if (!/^uid_\d+$/.test(uid || '') || Date.now() > +exp) throw bad;
  const u = await get_('users/' + uid);
  if (!u) throw bad;
  const want = sign_(uid + '|' + exp + '|' + u.passwordHash.slice(0, 16));
  const a = Buffer.from(want), b = Buffer.from(String(sig || ''));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw bad;
  return { uid: uid, u: u };
}

// ---------- Validate ----------
// Không kiểm tra định dạng username/SĐT (frontend đã kiểm tra). Chỉ chuẩn hóa và mã hóa thành key an toàn.
const norm_ = raw => String(raw || '').trim().toLowerCase();
// a-z, 0-9, _, - giữ nguyên (khớp dữ liệu cũ); ký tự khác -> ~<mã hex>~ để không phá đường dẫn/khóa Firebase
const key_ = s => s.replace(/[^a-z0-9_\-]/g, c => '~' + c.codePointAt(0).toString(16) + '~');
function checkPw_(p) { if (!/^\d{3,10}$/.test(String(p || ''))) throw E('Mật khẩu gồm 3-10 chữ số'); }
const prefix_ = p => (p === 'Ms.' ? 'Ms.' : 'Mr.');
// Mẫu thẻ mặc định khi mới đăng ký theo danh xưng (id khớp TPLS ở js/constants.js): Mr. -> 1 (tông đen, Obsidian Gold), Ms. -> 4 (tông hồng, Rosé)
const defaultTpl_ = prefix => (prefix === 'Ms.' ? 4 : 1);
const TIERS = ['silver', 'gold', 'diamond']; // hạng thành viên (do chủ quán/app quản lý ghi vào users/<uid>/loyalty_tier; web chỉ đọc, không cho tự sửa)
const tier_ = t => { t = String(t || '').trim().toLowerCase(); return TIERS.indexOf(t) < 0 ? '' : t; };
const pub_ = (uid, u) => ({
  uid: uid, username: u.username || '', phone: u.phone || '', displayName: u.displayName,
  namePrefix: u.namePrefix, card_template_id: u.card_template_id || 1,
  avatar_url: u.avatar_url || '', points: u.points || 0,
  card_font: u.card_font || CFG.FONTS[0], card_font_size: u.card_font_size || 16,
  loyalty_tier: tier_(u.loyalty_tier) // '' nếu chưa có hạng/giá trị lạ -> thẻ không hiện nhãn hạng
}); // không bao giờ trả passwordHash / failedLogins

// ---------- Ưu đãi theo hạng thẻ (đọc basic_config; cách đọc khớp LoyaltyManager.parseEarnConfig ở app của chủ quán) ----------
const SUNDAY = 8; // special_day: 2..7 = thứ 2..thứ 7, 8 = chủ nhật, trống/0 = không có ngày ưu đãi
const DEFAULT_FEE = 40; // nghìn đồng/giờ, dùng khi basic_config/fee_per_hour thiếu hoặc <= 0
// Lỡ dán thừa khóa bọc ngoài (vd. special_day/special_day) thì bóc ra
const unwrap_ = (v, k) => (v && typeof v === 'object' && v[k] != null ? v[k] : v);
const num_ = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
// % của 1 hạng trong 1 bảng (ngày thường hoặc ngày ưu đãi): { normal, special }; null nếu hạng chưa được cài đặt
const rateOf_ = (node, tier) => {
  node = unwrap_(node, 'loyalty_tier_rate');
  if (!node || typeof node !== 'object') return null;
  for (const k of Object.keys(node)) {
    const t = node[k];
    if (k.trim().toLowerCase() !== tier || !t || t.normal == null || t.special == null) continue;
    return { normal: num_(t.normal), special: num_(t.special) };
  }
  return null;
};

// ---------- Actions ----------
const ACTIONS = {
  register: async d => {
    const name = String(d.displayName || '').trim().replace(/\s+/g, ' ');
    if (!name || name.length > 60) throw E('Vui lòng nhập tên của bạn (tối đa 60 ký tự)');
    const login = norm_(d.loginInput), isPhone = /^\d+$/.test(login), K = key_(login);
    if (!login) throw E('Vui lòng nhập SĐT hoặc tên đăng nhập');
    checkPw_(d.password);
    const dup = E(isPhone ? 'SĐT này đã có tài khoản' : 'Tên đăng nhập này đã được dùng');
    if ((await get_('login_ids/' + K)) !== null) throw dup;

    const n = (await ref('meta/uidCounter').transaction(c => (c || 100) + 1)).snapshot.val(), uid = 'uid_' + n;
    if (!(await claim_(K, uid))) throw dup;
    const np = prefix_(d.namePrefix);
    const u = {
      username: isPhone ? '' : login, phone: isPhone ? login : '',
      displayName: name, namePrefix: np, card_template_id: defaultTpl_(np),
      loyalty_tier: 'silver', // hạng mặc định khi tạo tài khoản
      passwordHash: pwHash_(uid, d.password), avatar_url: '', points: 0,
      accumulatedPlayMinutes: 0, failedLogins: 0, createdAt: Date.now()
    };
    try { await ref('users/' + uid).set(u); }
    catch (err) { await ref('login_ids/' + K).remove(); throw err; }
    return { token: mkToken_(uid, u), user: pub_(uid, u) };
  },

  login: async d => {
    const login = norm_(d.loginInput), pw = String(d.password || '');
    // Điều kiện duy nhất: quá 30 ký tự hoặc mật khẩu có ký tự không phải số => báo sai luôn, không đọc DB
    if (!login || login.length > 30) throw E(BAD, 'NO_USER');
    if (/\D/.test(pw)) throw E('Mật khẩu không đúng');
    const uid = await get_('login_ids/' + key_(login));
    if (!uid) throw E(BAD, 'NO_USER');
    const u = await get_('users/' + uid);
    if (!u) throw E(BAD, 'NO_USER');
    const fails = u.failedLogins || 0;
    if (fails >= CFG.MAX_FAIL) throw E(LOCK);
    if (pwHash_(uid, pw) !== u.passwordHash) {
      const f = (await ref('users/' + uid + '/failedLogins').transaction(c => (c || 0) + 1)).snapshot.val();
      throw E(f >= CFG.MAX_FAIL ? LOCK : 'Mật khẩu không đúng. Bạn còn ' + (CFG.MAX_FAIL - f) + ' lần thử');
    }
    if (fails) await ref('users/' + uid + '/failedLogins').set(0);
    return { token: mkToken_(uid, u), user: pub_(uid, u) };
  },

  getProfile: async d => { const a = await auth_(d.token); return { user: pub_(a.uid, a.u) }; },

  // Ưu đãi của hạng thẻ người đang đăng nhập (chỉ đọc). Thiếu hạng thì coi là Bạc, giống app khi tích điểm.
  // Chỉ trả phần cần hiển thị: % của đúng hạng này, tiền bàn/giờ, ngày ưu đãi, khung giờ ưu đãi; không trả cấu hình của hạng khác.
  getTierBenefits: async d => {
    const a = await auth_(d.token), tier = tier_(a.u.loyalty_tier) || 'silver';
    const c = (await get_('basic_config')) || {};
    const day = Math.trunc(num_(unwrap_(c.special_day, 'special_day')));
    const tm = unwrap_(c.special_time, 'special_time') || {};
    const on = tm.enabled === true || String(tm.enabled).toLowerCase() === 'true';
    const slots = Object.values(tm.slots || {}).map(s => ({ from: parseInt(s && s.from, 10), to: parseInt(s && s.to, 10) }))
      .filter(s => s.from >= 0 && s.to > s.from && s.to <= 1440) // khung sai thì bỏ qua
      .sort((x, y) => x.from - y.from);
    const fee = num_(c.fee_per_hour);
    return {
      tier: tier, feePerHour: fee > 0 ? fee : DEFAULT_FEE,
      specialDay: day >= 2 && day <= SUNDAY ? day : 0,
      timeOn: on && slots.length > 0, slots: slots,
      rates: { normal: rateOf_(c.loyalty_tier_rate, tier), specialDay: rateOf_(c.loyalty_tier_rate_special_day, tier) }
    };
  },

  // Thông tin CLB (tên, địa chỉ, SĐT) để in lên thẻ; không cần đăng nhập. Đọc /loyalty_cards/club_info, không có thì thử /club_info ở gốc DB
  getClubInfo: async () => {
    let c = await get_('club_info');
    if (c === null) c = (await _db.ref('club_info').get()).val(); // _db đã được khởi tạo bởi get_ ở trên
    c = c || {};
    return { name: String(c.name || ''), address: String(c.address || ''), phone: String(c.phone || '') };
  },

  // Trả ảnh thẻ dạng data URL để web vẽ vào ảnh tải về mà không dính CORS của bucket
  getAvatar: async d => {
    const a = await auth_(d.token);
    if (!a.u.avatar_url) throw E('Chưa có ảnh thẻ');
    const bucket = admin.storage().bucket(BUCKET.value() || undefined);
    const [buf] = await bucket.file('members/' + a.uid + '.jpg').download();
    return { image: 'data:image/jpeg;base64,' + buf.toString('base64') };
  },

  getHistory: async d => {
    const a = await auth_(d.token);
    const snap = await ref('point_history/' + a.uid).orderByKey().limitToLast(50).get();
    const h = snap.val() || {};
    const items = Object.keys(h).map(k => h[k]).sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0))
      .map(x => ({ billId: x.billId || '', type: x.type, amount: x.amount, pointAfter: x.pointAfter, note: x.note || '',
        tableAmountOriginal: x.tableAmountOriginal, earnRate: x.earnRate, createdAt: x.createdAt }));
    return { items: items, accumulatedPlayMinutes: +a.u.accumulatedPlayMinutes || 0 };
  },

  updateProfile: async d => {
    const a = await auth_(d.token), uid = a.uid, u = a.u, up = {};
    if (d.namePrefix) up['users/' + uid + '/namePrefix'] = prefix_(d.namePrefix);
    if (d.displayName != null) { // đổi tên ghi trên thẻ (cùng quy tắc với register)
      const name = String(d.displayName).trim().replace(/\s+/g, ' ');
      if (!name || name.length > 60) throw E('Vui lòng nhập tên của bạn (tối đa 60 ký tự)');
      up['users/' + uid + '/displayName'] = name;
    }
    if (d.card_template_id != null) {
      const t = +d.card_template_id;
      if (!Number.isInteger(t) || t < 1 || t > CFG.TEMPLATES) throw E('Mẫu thẻ không hợp lệ');
      up['users/' + uid + '/card_template_id'] = t;
    }
    if (d.card_font != null) {
      if (CFG.FONTS.indexOf(d.card_font) < 0) throw E('Font chữ không hợp lệ');
      up['users/' + uid + '/card_font'] = d.card_font;
    }
    if (d.card_font_size != null) {
      if (CFG.SIZES.indexOf(+d.card_font_size) < 0) throw E('Cỡ chữ không hợp lệ');
      up['users/' + uid + '/card_font_size'] = +d.card_font_size;
    }
    const sensitive = d.newPassword || d.username !== undefined || d.phone !== undefined;
    if (sensitive && pwHash_(uid, String(d.currentPassword || '')) !== u.passwordHash) throw E('Mật khẩu hiện tại không đúng');
    let newHash = null;
    if (d.newPassword) { checkPw_(d.newPassword); newHash = pwHash_(uid, d.newPassword); up['users/' + uid + '/passwordHash'] = newHash; }

    const fin = { username: u.username || '', phone: u.phone || '' }, changes = [];
    ['username', 'phone'].forEach(f => {
      if (d[f] === undefined) return;
      const v = norm_(d[f]);
      if (v === fin[f]) return;
      changes.push({ f: f, v: v, old: fin[f] }); fin[f] = v;
    });
    if (!fin.username && !fin.phone) throw E('Cần giữ lại ít nhất SĐT hoặc tên đăng nhập');

    const claimed = [];
    try {
      for (const c of changes) {
        if (c.v) {
          if (!(await claim_(key_(c.v), uid))) throw E((c.f === 'phone' ? 'SĐT' : 'Tên đăng nhập') + ' này đã có người dùng');
          claimed.push(key_(c.v));
        }
        if (c.old) up['login_ids/' + key_(c.old)] = null;
        up['users/' + uid + '/' + c.f] = c.v;
      }
      if (Object.keys(up).length) await ref('').update(up);
    } catch (err) {
      await Promise.all(claimed.map(K => ref('login_ids/' + K).remove())); // trả lại chỗ đã giữ
      throw err;
    }
    const nu = await get_('users/' + uid);
    return { user: pub_(uid, nu), token: newHash ? mkToken_(uid, nu) : undefined };
  },

  uploadAvatar: async d => {
    const a = await auth_(d.token);
    const bytes = Buffer.from(String(d.image || '').replace(/^data:image\/\w+;base64,/, ''), 'base64');
    if (bytes.length > 300000) throw E('Ảnh quá lớn');
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw E('Chỉ nhận ảnh JPEG');
    const bucket = admin.storage().bucket(BUCKET.value() || undefined), name = 'members/' + a.uid + '.jpg', token = crypto.randomUUID();
    await bucket.file(name).save(bytes, {
      contentType: 'image/jpeg', resumable: false,
      metadata: { cacheControl: 'public,max-age=31536000', metadata: { firebaseStorageDownloadTokens: token } } // token => link xem được mà không cần mở công khai bucket
    });
    const url = 'https://firebasestorage.googleapis.com/v0/b/' + bucket.name + '/o/' + encodeURIComponent(name) + '?alt=media&token=' + token;
    await ref('users/' + a.uid + '/avatar_url').set(url);
    return { avatar_url: url };
  }
};

// ---------- Endpoint (chỉ nhận POST) ----------
exports.api = onRequest({
  region: 'asia-southeast1', // nên chọn gần vị trí Realtime Database của bạn
  cors: true,                // thay true bằng ['https://<ten>.github.io'] để chỉ cho phép web của bạn
  secrets: [PEPPER, TOKEN_SECRET],
  timeoutSeconds: 30, maxInstances: 10
}, async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ ok: false, error: 'Yêu cầu không hợp lệ' }); return; }
  let out;
  try {
    let d;
    try { d = JSON.parse(req.rawBody ? req.rawBody.toString('utf8') : String(req.body || '')); } catch (_) { throw E('Yêu cầu không hợp lệ'); }
    if (!d || !Object.prototype.hasOwnProperty.call(ACTIONS, d.action)) throw E('Yêu cầu không hợp lệ');
    out = { ok: true, data: await ACTIONS[d.action](d) };
  } catch (err) {
    if (!err.user) console.error(err);
    out = { ok: false, error: err.user ? err.message : 'Lỗi hệ thống, vui lòng thử lại sau', code: err.user ? err.code : undefined }; // code: web dùng để nhận biết lỗi NO_USER (sai tên đăng nhập/SĐT)
  }
  res.status(200).json(out);
});
