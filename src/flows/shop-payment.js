// ============================================================
// VIỆC NHÀ HÀNG — Thanh toán của chủ quán (ZaloPay)
//   • Đăng tin: 50.000đ × số vị trí, 1 đơn cho cả tin (post_group_id)
//   • Mở liên lạc ứng viên: 20.000đ / lần (theo match)
// ============================================================
const supabase = require('../db/supabase');
const logger   = require('../utils/logger');
const { createOrder, verifyCallback, PRICES } = require('../services/zalopay');
const { sendText } = require('../services/zalo');

const vnd = v => v.toLocaleString('vi-VN') + 'đ';

async function initiateJobPostPayment(zaloId, shopId, groupId, positionCount) {
  const order = await createOrder({
    shopId, zaloId,
    orderType: 'post_job',
    refId: groupId,
    quantity: positionCount,
    description: `Việc Nhà Hàng - Đăng tin tuyển dụng (${positionCount} vị trí)`,
  });

  if (!order) {
    await sendText(zaloId, '❌ Có lỗi khi tạo thanh toán. Anh/chị gõ "thanh toán" để thử lại giúp em nhé.');
    return null;
  }

  await supabase.from('job_posts')
    .update({ payment_trans_id: order.app_trans_id, payment_status: 'pending' })
    .eq('post_group_id', groupId);

  await sendText(zaloId,
    `💳 Thanh toán phí đăng tin qua ZaloPay\n\n` +
    `Số tiền: ${vnd(order.amount)} (${positionCount} vị trí × ${vnd(PRICES.post_job)})\n` +
    `Tin hiển thị 14 ngày, hệ thống tự tìm ứng viên quanh từng cơ sở.\n\n` +
    `Bấm vào link để thanh toán:\n${order.order_url}`);

  logger.info('Job post payment initiated', { shopId, groupId, positionCount, trans_id: order.app_trans_id });
  return order;
}

async function initiateUnlockPayment(zaloId, shopId, matchId) {
  const { data: match } = await supabase.from('matches').select('id, user_id, status').eq('id', matchId).single();
  if (!match) return sendText(zaloId, '❌ Không tìm thấy hồ sơ ứng viên này.');

  const { data: paid } = await supabase.from('unlock_transactions')
    .select('id').eq('match_id', matchId).eq('status', 'paid').maybeSingle();
  if (paid) {
    const { data: user } = await supabase.from('users').select('name, phone').eq('id', match.user_id).single();
    return sendText(zaloId, `Anh/chị đã mở thông tin ứng viên này rồi ạ:\n👤 ${user?.name || 'Ứng viên'}\n📞 ${user?.phone || 'Chưa có số'}`);
  }

  const order = await createOrder({
    shopId, zaloId,
    orderType: 'unlock_candidate',
    refId: matchId,
    description: 'Việc Nhà Hàng - Mở liên lạc ứng viên',
  });
  if (!order) return sendText(zaloId, '❌ Có lỗi khi tạo thanh toán. Anh/chị thử lại sau giúp em nhé.');

  await supabase.from('unlock_transactions').insert({
    shop_id: shopId, user_id: match.user_id, match_id: matchId,
    trans_id: order.app_trans_id, amount: order.amount,
    status: 'pending', created_at: new Date().toISOString(),
  });

  await sendText(zaloId,
    `🔓 Mở liên lạc ứng viên\n\nPhí: ${vnd(order.amount)}. Bao gồm tên đầy đủ và số điện thoại để anh/chị chủ động liên hệ.\n\n` +
    `Bấm vào link để thanh toán qua ZaloPay:\n${order.order_url}`);
  logger.info('Unlock payment initiated', { shopId, matchId, trans_id: order.app_trans_id });
}

async function handleZaloPayCallback(req, res) {
  const { data: dataStr, mac } = req.body;

  if (!verifyCallback(dataStr, mac)) {
    logger.warn('ZaloPay callback: invalid MAC');
    return res.json({ return_code: -1, return_message: 'Invalid MAC' });
  }

  let data;
  try { data = JSON.parse(dataStr); }
  catch (e) { return res.json({ return_code: -1, return_message: 'Invalid data' }); }

  const { app_trans_id, zp_trans_id, embed_data: embedStr } = data;
  let embed;
  try { embed = JSON.parse(embedStr); } catch (e) { embed = {}; }

  const { shopId, zaloId, orderType, refId } = embed;
  logger.info('ZaloPay callback received', { app_trans_id, orderType });

  try {
    if (orderType === 'post_job') await activateJobPost(zaloId, shopId, refId, zp_trans_id);
    else if (orderType === 'unlock_candidate') await deliverCandidateInfo(zaloId, refId, app_trans_id, zp_trans_id);
  } catch (err) {
    logger.error('ZaloPay callback handling failed', { app_trans_id, error: err.message });
  }

  res.json({ return_code: 1, return_message: 'success' });
}

async function activateJobPost(zaloId, shopId, groupId, zpTransId) {
  const now = new Date();
  const expires = new Date(now.getTime() + 14 * 24 * 3600 * 1000);
  const { data: jobs } = await supabase.from('job_posts')
    .update({
      payment_status: 'paid', payment_zp_id: String(zpTransId), status: 'active',
      activated_at: now.toISOString(), expires_at: expires.toISOString(),
    })
    .eq('post_group_id', groupId)
    .select('id');

  const { clearSession } = require('../services/session');
  await clearSession(zaloId);
  await sendText(zaloId,
    `Tin đã kích hoạt ✅ (hiển thị đến ${expires.toLocaleDateString('vi-VN')})\n\n` +
    `Hệ thống đang tìm ứng viên phù hợp quanh các cơ sở của quán. Khi có hồ sơ, em sẽ gửi thẻ tóm tắt để anh/chị xem trước.\n\n` +
    `Anh/chị không cần làm gì thêm 😊`);
  logger.info('Job post activated', { groupId, shopId, zpTransId, positions: jobs?.length });

  const ids = (jobs || []).map(j => j.id);
  if (ids.length) await require('../services/matching').matchNewJobs(ids);
}

async function deliverCandidateInfo(zaloId, matchId, transId, zpTransId) {
  const { data: tx } = await supabase.from('unlock_transactions')
    .update({ status: 'paid', zp_trans_id: String(zpTransId), paid_at: new Date().toISOString() })
    .eq('trans_id', transId)
    .select('id')
    .single();
  await require('./match-flow').onUnlocked(matchId, tx?.id);
  logger.info('Candidate info delivered', { matchId, transId });
}

module.exports = { initiateJobPostPayment, initiateUnlockPayment, handleZaloPayCallback };
