// ============================================================
// Điểm uy tín (0–100, mặc định 100) cho ứng viên (users) và quán (shops)
//
//   +5  ứng viên được nhận (quán hoặc ứng viên báo "đã được nhận") — cả hai bên
//   −15 quán báo ứng viên "không nghe máy / không đến"
//   −5  ứng viên báo "quán chưa liên hệ" sau khi quán đã mở hồ sơ (quán không báo ngược lại)
//   −3  ứng viên bấm "quan tâm" nhưng bỏ dở phỏng vấn quá 48 giờ
// Dưới 50 điểm: ứng viên không được giới thiệu việc, quán không đăng tin mới.
// Mỗi sự kiện chỉ tính 1 lần (bảng trust_events, khoá subject + reason + ref_id).
// ============================================================
const supabase = require('../db/supabase');
const logger = require('../utils/logger');

const RESTRICT_BELOW = 50;
const TABLE = { user: 'users', shop: 'shops' };

async function adjust(subjectType, subjectId, delta, reason, refId) {
  if (!subjectId) return null;
  const { error: evErr } = await supabase.from('trust_events').insert({
    subject_type: subjectType, subject_id: String(subjectId), delta, reason, ref_id: refId ? String(refId) : null,
  });
  if (evErr) {
    if (/duplicate|unique/i.test(evErr.message)) return null; // đã tính rồi
    logger.error('trust_events insert failed', { error: evErr.message });
    return null;
  }
  const table = TABLE[subjectType];
  const { data: row } = await supabase.from(table).select('trust_score').eq('id', subjectId).maybeSingle();
  const score = Math.max(0, Math.min(100, (row?.trust_score ?? 100) + delta));
  await supabase.from(table).update({ trust_score: score }).eq('id', subjectId);
  logger.info('Trust score adjusted', { subjectType, subjectId, delta, reason, score });
  return score;
}

function isRestricted(row) {
  return (row?.trust_score ?? 100) < RESTRICT_BELOW;
}

module.exports = { adjust, isRestricted, RESTRICT_BELOW };
