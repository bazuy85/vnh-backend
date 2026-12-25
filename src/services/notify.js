// ============================================================
// Gửi tin chủ động (bot nhắn trước): thử tin Tư vấn của OA,
// nếu Zalo chặn (người nhận quá 7 ngày chưa nhắn OA, …) thì gửi ZNS
// theo mẫu đã duyệt. Khi người nhận bấm vào ZNS và nhắn OA, bot gửi lại
// việc đang chờ (xem match-flow.resendPending*).
//
// Mã mẫu ZNS đặt trong biến môi trường (điền sau khi Zalo duyệt):
//   ZNS_TPL_JOB_INVITE      — mời ứng viên        (ten_ung_vien, vi_tri, ten_quan, khu_vuc, muc_luong)
//   ZNS_TPL_NEW_CANDIDATE   — báo hồ sơ mới cho quán (ten_quan, vi_tri, so_ho_so)
//   ZNS_TPL_SHOP_RESULT     — hỏi kết quả chủ quán   (ten_quan, vi_tri, ten_ung_vien)
//   ZNS_TPL_USER_RESULT     — hỏi kết quả ứng viên   (ten_ung_vien, ten_quan, vi_tri)
//   ZNS_TPL_UNLOCKED        — quán đã nhận hồ sơ      (ten_ung_vien, ten_quan, vi_tri)
//   ZNS_TPL_POST_EXPIRED    — tin hết hạn            (ten_quan, so_vi_tri, ngay_het_han)
// ============================================================
const { sendZNS } = require('./zalo');
const supabase = require('../db/supabase');
const logger = require('../utils/logger');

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
    const templateId = zns && process.env[TEMPLATE_ENV[zns]];
    const to = znsPhone(phone);
    if (!templateId || !to) {
      logger.warn('Proactive message not delivered', { zaloId, zns, reason: !templateId ? 'no ZNS template' : 'no phone', error: err.message });
      return 'failed';
    }
    try {
      const res = await sendZNS(to, templateId, data || {});
      await logZns({ recipient_zalo_id: String(zaloId), template_id: templateId, template_name: zns, params: data || {},
        is_fallback_msg: true, status: 'sent', related_id: relatedId || null, related_type: relatedType || null });
      logger.info('Sent ZNS fallback', { zaloId, zns, res: res?.error });
      return 'zns';
    } catch (e) {
      await logZns({ recipient_zalo_id: String(zaloId), template_id: templateId, template_name: zns, params: data || {},
        is_fallback_msg: true, status: 'failed', error_message: e.message, related_id: relatedId || null, related_type: relatedType || null });
      return 'failed';
    }
  }
}

module.exports = { deliver, znsPhone, TEMPLATE_ENV };
