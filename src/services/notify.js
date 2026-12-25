// ============================================================
// Gửi tin chủ động (bot nhắn trước): thử tin Tư vấn của OA,
// nếu Zalo chặn (người nhận quá 7 ngày chưa nhắn OA, …) thì gửi ZNS
// theo mẫu đã duyệt. Khi người nhận bấm vào ZNS và nhắn OA, bot gửi lại
// việc đang chờ (xem match-flow.resendPending*).
//
// Mẫu ZNS đã được Zalo duyệt (ZBS Account, 23/11/2026). Biến môi trường
// ZNS_TPL_* ghi đè mã mặc định nếu sau này đăng ký mẫu mới.
//   new_candidate → 671883 "Thông báo ứng viên mới cho quán"
//                   (ten_quan, vi_tri, ho_ten, ma_gioi_thieu, diem_phu_hop, khoang_cach)
//   user_result   → 671919 "Xác nhận kết quả ngày 7" (ten_quan, ho_ten, ma_gioi_thieu, ngay_gioi_thieu)
// Chưa có mẫu duyệt cho: job_invite, shop_result, unlocked, post_expired
// (chỉ gửi được tin Tư vấn).
// ============================================================
const { sendZNS } = require('./zalo');
const supabase = require('../db/supabase');
const logger = require('../utils/logger');

const DEFAULT_TEMPLATE = {
  new_candidate: '671883',
  user_result: '671919',
};

// Chuỗi tham số ZNS tối đa 30 ký tự
const cut = (v, n = 30) => String(v ?? '').slice(0, n);
const refCode = (id) => 'GT' + String(id || '').replace(/-/g, '').slice(0, 8).toUpperCase();

// Đổi dữ liệu nội bộ sang đúng tên tham số của mẫu đã duyệt
const BUILD = {
  new_candidate: (d) => ({
    ten_quan: cut(d.ten_quan), vi_tri: cut(d.vi_tri), ho_ten: cut(d.ho_ten || 'Ứng viên'),
    ma_gioi_thieu: refCode(d.match_id), diem_phu_hop: cut(d.diem_phu_hop ?? ''), khoang_cach: cut(d.khoang_cach ?? '—'),
  }),
  user_result: (d) => ({
    ten_quan: cut(d.ten_quan), ho_ten: cut(d.ten_ung_vien || 'bạn'),
    ma_gioi_thieu: refCode(d.match_id), ngay_gioi_thieu: cut(d.ngay_gioi_thieu || new Date().toLocaleDateString('vi-VN')),
  }),
};

function templateFor(zns) {
  return (zns && (process.env[TEMPLATE_ENV[zns]] || DEFAULT_TEMPLATE[zns])) || null;
}

const TEMPLATE_ENV = {
  job_invite: 'ZNS_TPL_JOB_INVITE',
  new_candidate: 'ZNS_TPL_NEW_CANDIDATE',
  shop_result: 'ZNS_TPL_SHOP_RESULT',
  user_result: 'ZNS_TPL_USER_RESULT',
  unlocked: 'ZNS_TPL_UNLOCKED',
  post_expired: 'ZNS_TPL_POST_EXPIRED',
};

// 0912 345 678 → 84912345678
function znsPhone(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (/^0\d{9}$/.test(d)) return '84' + d.slice(1);
  if (/^84\d{9}$/.test(d)) return d;
  return null;
}

async function logZns(row) {
  const { error } = await supabase.from('zns_logs').insert(row);
  if (error) logger.warn('zns_logs insert failed', { error: error.message });
}

/**
 * @param {object} o
 * @param {string} o.zaloId    người nhận
 * @param {Function} o.send    async () => gửi tin Tư vấn (sendText/sendButtons)
 * @param {string} [o.zns]     tên mẫu trong TEMPLATE_ENV
 * @param {object} [o.data]    tham số mẫu ZNS
 * @param {string} [o.phone]   SĐT người nhận (để gửi ZNS)
 * @param {string} [o.relatedId] id match / giao dịch / nhóm tin
 * @returns {'cs'|'zns'|'failed'}
 */
async function deliver({ zaloId, send, zns, data, phone, relatedId, relatedType }) {
  try {
    await send();
    return 'cs';
  } catch (err) {
    const templateId = templateFor(zns);
    const params = BUILD[zns] ? BUILD[zns](data || {}) : (data || {});
    const to = znsPhone(phone);
    if (!templateId || !to) {
      logger.warn('Proactive message not delivered', { zaloId, zns, reason: !templateId ? 'no ZNS template' : 'no phone', error: err.message });
      return 'failed';
    }
    try {
      const res = await sendZNS(to, templateId, params);
      await logZns({ recipient_zalo_id: String(zaloId), template_id: templateId, template_name: zns, params,
        is_fallback_msg: true, status: 'sent', related_id: relatedId || null, related_type: relatedType || null });
      logger.info('Sent ZNS fallback', { zaloId, zns, res: res?.error });
      return 'zns';
    } catch (e) {
      await logZns({ recipient_zalo_id: String(zaloId), template_id: templateId, template_name: zns, params,
        is_fallback_msg: true, status: 'failed', error_message: e.message, related_id: relatedId || null, related_type: relatedType || null });
      return 'failed';
    }
  }
}

module.exports = { deliver, znsPhone, TEMPLATE_ENV, templateFor, BUILD };
