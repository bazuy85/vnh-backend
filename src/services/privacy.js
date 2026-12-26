// ============================================================
// Quyền của chủ thể dữ liệu (Luật BVDLCN 91/2025) + báo cáo tin xấu
//   "xoá dữ liệu" → xác nhận → xoá/ẩn danh dữ liệu cá nhân
//   "báo cáo"     → ghi nhận tin tuyển dụng có dấu hiệu lừa đảo
// Giao dịch thanh toán được giữ lại theo luật kế toán, thuế
// (không chứa thông tin hồ sơ ứng viên).
// ============================================================
const supabase = require('../db/supabase');
const logger = require('../utils/logger');
const { sendText, sendButtons } = require('./zalo');
const { updateSession, clearSession } = require('./session');

const REPORTS_TO_PAUSE = 2; // số người báo cáo khác nhau để tạm dừng tin

const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();

function isDeleteCommand(text) {
  const t = norm(text);
  return t === 'xoa du lieu' || t === 'xoa ho so' || t === 'xoa tai khoan';
}
function isReportCommand(text) {
  const t = norm(text);
  return t === 'bao cao' || t === 'bao cao tin' || t.startsWith('bao cao ');
}

async function askDelete(zaloId) {
  await updateSession(zaloId, { flow: 'privacy_delete' });
  return sendButtons(zaloId,
    'Bạn muốn xoá dữ liệu của mình trên Việc Nhà Hàng?\n\n' +
    'Mình sẽ xoá hồ sơ, số điện thoại, vị trí, câu trả lời phỏng vấn và dừng mọi thông báo. Việc này không hoàn tác được. ' +
    'Lịch sử thanh toán (nếu có) được giữ lại theo quy định kế toán, thuế.', [
      { title: 'Xoá dữ liệu', payload: 'privacy:delete:yes' },
      { title: 'Giữ lại', payload: 'privacy:delete:no' },
    ]);
}

async function handleDeleteAnswer(zaloId, text) {
  await clearSession(zaloId);
  if (text !== 'privacy:delete:yes' && norm(text) !== 'xoa du lieu') {
    return sendText(zaloId, 'Đã giữ nguyên dữ liệu của bạn 👍');
  }
  try {
    await deleteData(zaloId);
    return sendText(zaloId, 'Đã xoá dữ liệu của bạn. Cảm ơn bạn đã dùng Việc Nhà Hàng 🙏\nKhi cần, bạn nhắn "tìm việc" hoặc "tuyển dụng" để bắt đầu lại.');
  } catch (err) {
    logger.error('Delete personal data failed', { zaloId, error: err.message });
    return sendText(zaloId, 'Có lỗi khi xoá dữ liệu 😕 Bạn thử lại sau, hoặc email viecnhahanghn@gmail.com để được hỗ trợ trong 30 ngày.');
  }
}

async function deleteData(zaloId) {
  const now = new Date().toISOString();
  const { data: user } = await supabase.from('users').select('id').eq('zalo_id', zaloId).maybeSingle();
  if (user) {
    const uid = user.id;
    await supabase.from('interviews').delete().eq('user_id', uid);
    await supabase.from('interview_sessions').delete().eq('user_id', String(uid));
    await supabase.from('matches').update({ interview: null, updated_at: now }).eq('user_id', uid);
    await supabase.from('users').update({
      zalo_id: `deleted:${uid}`, name: null, phone: null, birth_year: null, gender: null,
      ward: null, lat: null, lng: null, cv_summary: null, location: null,
      status: 'deleted', onboarding_completed: false, updated_at: now,
    }).eq('id', uid);
  }
  const { data: shop } = await supabase.from('shops').select('id').eq('zalo_id', zaloId).maybeSingle();
  if (shop) {
    await supabase.from('job_posts').update({ status: 'closed' }).eq('shop_id', shop.id).in('status', ['active', 'pending_payment']);
    await supabase.from('shops').update({
      zalo_id: `deleted:${shop.id}`, contact_name: null, contact_phone: null, phone: null,
      status: 'deleted', onboarding_completed: false, updated_at: now,
    }).eq('id', shop.id);
  }
  await supabase.from('bot_sessions').delete().eq('zalo_id', zaloId);
  logger.info('Personal data deleted on request', { user: !!user, shop: !!shop });
}

// Ứng viên báo cáo tin gần nhất được giới thiệu
async function handleReport(zaloId, text) {
  const { data: user } = await supabase.from('users').select('id').eq('zalo_id', zaloId).eq('role', 'candidate').maybeSingle();
  const { data: match } = user
    ? await supabase.from('matches').select('job_post_id').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
    : { data: null };
  if (!match?.job_post_id) {
    return sendText(zaloId, 'Mình chưa thấy tin nào giới thiệu cho bạn để báo cáo. Bạn gửi chi tiết qua email viecnhahanghn@gmail.com giúp mình nhé.');
  }
  const reason = String(text).replace(/^\s*báo cáo( tin)?|^\s*bao cao( tin)?/i, '').trim() || null;
  await supabase.from('content_reports').insert({ job_post_id: match.job_post_id, reporter_zalo_id: zaloId, reason });
  const { data: reports } = await supabase.from('content_reports').select('reporter_zalo_id').eq('job_post_id', match.job_post_id);
  const reporters = new Set((reports || []).map(r => r.reporter_zalo_id));
  if (reporters.size >= REPORTS_TO_PAUSE) {
    await supabase.from('job_posts').update({ status: 'reported' }).eq('id', match.job_post_id).eq('status', 'active');
    logger.warn('Job post paused after reports', { jobPostId: match.job_post_id, reporters: reporters.size });
  } else {
    logger.warn('Job post reported', { jobPostId: match.job_post_id });
  }
  return sendText(zaloId,
    'Cảm ơn bạn đã báo cáo 🙏 Việc Nhà Hàng sẽ kiểm tra tin này trong 24 giờ làm việc.\n\n' +
    'Lưu ý: Việc Nhà Hàng và các quán không được thu bất kỳ khoản phí nào của ứng viên. Bạn đừng chuyển tiền cho ai nhé.');
}

// Mỗi tin nhắn đến: ghi nhận lần tương tác cuối (dùng cho thời hạn lưu trữ)
function touch(zaloId) {
  const now = new Date().toISOString();
  return Promise.all([
    supabase.from('users').update({ last_active_at: now }).eq('zalo_id', zaloId),
    supabase.from('shops').update({ last_active_at: now }).eq('zalo_id', zaloId),
  ]).catch(err => logger.warn('touch last_active_at failed', { error: err.message }));
}

// Hết thời hạn lưu trữ (12 tháng không tương tác): xoá/ẩn danh như khi người dùng yêu cầu
const RETENTION_DAYS = 365;
async function runRetention() {
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 864e5).toISOString();
  const ids = new Set();
  for (const t of ['users', 'shops']) {
    const { data } = await supabase.from(t).select('zalo_id').lt('last_active_at', cutoff).neq('status', 'deleted').limit(200);
    (data || []).forEach(r => r.zalo_id && !String(r.zalo_id).startsWith('deleted:') && ids.add(r.zalo_id));
  }
  for (const z of ids) await deleteData(z);
  if (ids.size) logger.info('Retention: anonymised inactive profiles', { count: ids.size });
  return ids.size;
}

module.exports = { touch, runRetention, isDeleteCommand, isReportCommand, askDelete, handleDeleteAnswer, handleReport, deleteData };
