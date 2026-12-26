// ============================================================
// Luồng sau khi ghép (v5):
//   mời ứng viên → phỏng vấn AI 4 phần → thẻ hồ sơ ẩn danh gửi quán
//   → quán mở liên lạc 20.000đ → sau 2 ngày hỏi kết quả cả hai bên
//
// Nút bấm dùng payload có tiền tố:
//   cand:<action>:<id>   — ứng viên bấm
//   shop:<action>:<id>   — chủ quán bấm
// ============================================================
const { sendText, sendButtons } = require('../services/zalo');
const { getSession, updateSession, clearSession } = require('../services/session');
const supabase = require('../db/supabase');
const logger = require('../utils/logger');
const C = require('./catalog');
const { PRICES } = require('../services/zalopay');
const { deliver } = require('../services/notify');
const { scoreInterview } = require('../services/ai-interview');
const trust = require('../services/trust');

const vnd = v => v.toLocaleString('vi-VN') + 'đ';

async function loadMatch(matchId) {
  const { data } = await supabase.from('matches')
    .select('*, job_posts(*, shops(id, name, address, district, branches, zalo_id, contact_name, contact_phone))')
    .eq('id', matchId).single();
  if (!data) return null;
  const { data: user } = await supabase.from('users').select('*').eq('id', data.user_id).single();
  return { match: data, job: data.job_posts, shop: data.job_posts?.shops, user };
}
async function setMatch(matchId, patch) {
  await supabase.from('matches').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', matchId);
}

function nearestBranch(job, user) {
  const branches = Array.isArray(job.branches) && job.branches.length ? job.branches : [];
  const mine = new Set(user?.districts || []);
  return branches.find(b => mine.has(b.district)) || branches[0] || { address: job.shops?.address, district: job.shops?.district };
}
function branchText(b) {
  const d = C.districtByKey(b.district);
  return `${b.address || ''}${d && !C.normalize(b.address || '').includes(d.key) ? `, Q. ${d.label}` : ''}`;
}
function jobSummary(job, user) {
  const lines = [
    `🍲 ${job.shops?.name} — ${branchText(nearestBranch(job, user))}`,
    `Tuyển: ${job.role_label || C.roleLabel(job.role)} × ${job.slots || 1} (${C.labelOf(C.EMPLOYMENT_SHOP, job.employment_type).toLowerCase()})`,
    `🕐 ${C.labelsOf(C.SHIFTS, job.shifts)}${job.work_hours ? ` ${job.work_hours}` : ''}${job.days_off ? `, nghỉ ${C.labelOf(C.DAYS_OFF, job.days_off).toLowerCase()}` : ''}`,
    `💰 ${C.fmtSalary(job.salary_min, job.salary_max, job.salary_unit || 'month')}${job.extra_income?.length ? ' + ' + C.labelsOf(C.EXTRA_INCOME, job.extra_income).toLowerCase() : ''}`,
  ];
  if (job.benefits?.length) lines.push(`🎁 ${C.labelsOf(C.BENEFITS, job.benefits)}`);
  return lines.join('\n');
}

// ------------------------------------------------------------
// 1. Mời ứng viên
// ------------------------------------------------------------
async function sendInvite(user, job, match, again = false) {
  const km = match.distance_km != null ? ` (cách bạn ~${String(match.distance_km).replace('.', ',')}km)` : '';
  await sendText(user.zalo_id, `${again ? '🔔 Việc đang chờ bạn trả lời' : '🔔 Có việc phù hợp với bạn'}${km}:\n\n${jobSummary(job, user)}` +
    `\n\n⚠️ Thấy tin có dấu hiệu lừa đảo, hoặc quán đòi thu phí của bạn? Gõ "báo cáo".`);
  await sendButtons(user.zalo_id, 'Bạn có muốn ứng tuyển không?', [
    { title: 'Quan tâm, kể thêm đi', payload: `cand:yes:${match.id}` },
    { title: 'Không phù hợp',        payload: `cand:no:${match.id}` },
  ]);
}

async function inviteCandidate(user, job, match) {
  const b = nearestBranch(job, user);
  const via = await deliver({
    zaloId: user.zalo_id, phone: user.phone, zns: 'job_invite', relatedId: match.id, relatedType: 'match',
    send: () => sendInvite(user, job, match),
    data: {
      ten_ung_vien: user.name || 'bạn', vi_tri: job.role_label || C.roleLabel(job.role), ten_quan: job.shops?.name || 'Quán',
      khu_vuc: C.labelOf(C.HN_DISTRICTS, b.district) || 'Hà Nội',
      muc_luong: C.fmtSalary(job.salary_min, job.salary_max, job.salary_unit || 'month'),
      user_id: user.id,
    },
  });
  if (via === 'failed') logger.error('Invite candidate failed', { userId: user.id, matchId: match.id });
}

// ------------------------------------------------------------
// 2. Phỏng vấn AI — 4 phần, câu hỏi dựng theo tin tuyển
// ------------------------------------------------------------
const SITUATIONS = {
  bep:     'Giờ cao điểm bếp dồn 10 order cùng lúc, có món khách giục 2 lần. Bạn làm thế nào?',
  phu_bep: 'Giờ cao điểm bếp dồn 10 order cùng lúc, bếp chính nhờ bạn sơ chế gấp. Bạn sắp xếp thế nào?',
  pha_che: 'Khách gọi một món đồ uống không có trong menu. Bạn xử lý thế nào?',
  thu_ngan: 'Cuối ca két thiếu 100k so với hoá đơn. Bạn làm gì?',
  quan_ly: 'Một nhân viên hay đi trễ và nghỉ không xin phép. Bạn xử lý thế nào?',
  default: 'Đang giờ cao điểm, bạn phụ trách 4 bàn. Bàn số 3 phàn nàn đồ ăn chờ 30 phút chưa ra và đòi huỷ đơn. Bạn làm gì?',
};

function buildQuestions(job, user, match) {
  const km = match.distance_km != null ? `khoảng ${String(match.distance_km).replace('.', ',')}km` : 'không xa';
  const q = [
    { part: 1, key: 'commute', text: `Quán cách nhà bạn ${km}. Đi lại hằng ngày có ổn không? Bạn thường đi bằng gì?` },
    { part: 1, key: 'fit', text:
      `Quán làm ${C.labelsOf(C.SHIFTS, job.shifts).toLowerCase()}${job.work_hours ? ` (${job.work_hours})` : ''}` +
      `${job.days_off ? `, nghỉ ${C.labelOf(C.DAYS_OFF, job.days_off).toLowerCase()}` : ''}. ` +
      `Lương ${C.fmtSalary(job.salary_min, job.salary_max, job.salary_unit || 'month')}. Phù hợp với bạn chứ?` },
  ];
  const benefits = job.benefits || [];
  const extras = [];
  if (!benefits.includes('bao_o')) extras.push({ key: 'need_housing', label: 'Cần chỗ ở' });
  if ((job.other_reqs || []).includes('le_tet')) extras.push({ key: 'no_tet', label: 'Không làm được Tết' });
  if (extras.length) {
    const ok = !benefits.includes('bao_o') && (job.other_reqs || []).includes('le_tet') ? 'Không cần chỗ ở, làm được Tết'
      : !benefits.includes('bao_o') ? 'Không cần chỗ ở' : 'Làm được Tết';
    const note = [benefits.includes('bao_an') ? 'Quán bao ăn ca' : null, !benefits.includes('bao_o') ? 'không bao ở' : null,
      (job.other_reqs || []).includes('le_tet') ? 'cần người làm được dịp Tết' : null].filter(Boolean).join(', ');
    q.push({ part: 1, key: 'conditions', text: `${note.charAt(0).toUpperCase() + note.slice(1)}. Bạn thấy sao?`,
      options: [{ key: 'ok', label: ok }, ...extras] });
  }
  const role = job.role_label || C.roleLabel(job.role);
  q.push({ part: 2, key: 'experience', text: `Bạn đã từng làm ${role.toLowerCase()} chưa? Nếu có — gần nhất là ở đâu, làm bao lâu?` });
  q.push({ part: 2, key: 'left_reason', text: 'Vì sao bạn nghỉ chỗ đó? (chưa đi làm thì gõ "chưa đi làm")' });
  q.push({ part: 3, key: 'situation', text: SITUATIONS[job.role] || SITUATIONS.default });
  q.push({ part: 4, key: 'start', text: 'Nếu quán đồng ý nhận bạn, sớm nhất bạn có thể đến làm thử khi nào?' });
  return q;
}
const PART_INTRO = {
  1: '🎯 PHẦN 1/4 — Xác nhận thông tin\nMình hỏi vài câu để chắc chắn mọi thứ khớp với bạn.\n\nℹ️ Câu trả lời của bạn sẽ được AI tóm tắt và chấm sơ bộ để gửi quán. Quán là người quyết định cuối cùng.',
  2: '✅ Phần 1 xong!\n🎯 PHẦN 2/4 — Kinh nghiệm',
  3: '✅ Phần 2 xong!\n🎯 PHẦN 3/4 — Tình huống thực tế',
  4: '✅ Phần 3 xong!\n🎯 PHẦN 4/4 — Cam kết\nCâu cuối cùng thôi!',
};

async function askQuestion(zaloId, q, prevPart) {
  if (q.part !== prevPart) await sendText(zaloId, PART_INTRO[q.part]);
  if (q.options) return sendButtons(zaloId, q.text, q.options.map(o => ({ title: o.label, payload: `cand:iv:${o.key}` })));
  return sendText(zaloId, q.text);
}

async function startInterview(zaloId, matchId) {
  const ctx = await loadMatch(matchId);
  if (!ctx?.job) return sendText(zaloId, 'Tin này không còn tuyển nữa rồi 😅 Mình sẽ tìm việc khác cho bạn nhé!');
  const questions = buildQuestions(ctx.job, ctx.user, ctx.match);
  await updateSession(zaloId, { flow: 'user_interview', userType: 'job_seeker', matchId, qi: 0, questions, answers: {} });
  return askQuestion(zaloId, questions[0], 0);
}

async function handleInterviewAnswer(zaloId, text, s) {
  const q = s.questions[s.qi];
  let answer = text.trim();
  if (q.options) {
    const key = answer.startsWith('cand:iv:') ? answer.slice(8) : null;
    const opt = q.options.find(o => o.key === key) || q.options.find(o => C.normalize(o.label) === C.normalize(answer));
    if (!opt) return sendButtons(zaloId, q.text, q.options.map(o => ({ title: o.label, payload: `cand:iv:${o.key}` })));
    answer = opt.label;
  }
  const answers = { ...s.answers, [q.key]: answer };
  const qi = s.qi + 1;
  if (qi < s.questions.length) {
    await updateSession(zaloId, { answers, qi });
    return askQuestion(zaloId, s.questions[qi], q.part);
  }
  await clearSession(zaloId);
  const questions = s.questions.map(x => ({ key: x.key, text: x.text }));
  const before = await loadMatch(s.matchId);
  await sendText(zaloId,
    `Cảm ơn bạn đã trả lời! 🙏\n\nHồ sơ của bạn đã được gửi đến ${before?.shop?.name || 'quán'}. Mình sẽ báo bạn khi quán phản hồi nhé 😊`);
  const ai = before?.job ? await scoreInterview({ job: before.job, questions, answers }) : null;
  await setMatch(s.matchId, { status: 'interviewed', sent_at: new Date().toISOString(), interview: { questions, answers, ...(ai ? { ai } : {}) } });
  const ctx = await loadMatch(s.matchId);
  if (ctx) await sendCandidateCard(ctx);
}

// ------------------------------------------------------------
// 3. Thẻ hồ sơ ẩn danh gửi chủ quán (xem miễn phí)
// ------------------------------------------------------------
function candidateCard({ match, job, user }) {
  const a = match.interview?.answers || {};
  const age = user.birth_year ? new Date().getFullYear() - user.birth_year : null;
  const initial = (user.name || 'Ứng viên').trim().split(' ').pop().charAt(0).toUpperCase();
  const gender = C.labelOf(C.GENDER_USER, user.gender);
  const head = `${initial}. — ${[gender !== 'Không muốn nói' ? gender : null, age ? `${age} tuổi` : null].filter(Boolean).join(', ')}`;
  const where = [user.ward ? `P. ${user.ward}` : null, ...(user.districts || []).slice(0, 2).map(k => `Q. ${C.labelOf(C.HN_DISTRICTS, k)}`)].filter(Boolean).join(', ');
  const lines = [
    `👤 ${head} · Match ${match.score}%`,
    `📍 ${where}${match.distance_km != null ? ` · cách quán ${String(match.distance_km).replace('.', ',')}km` : ''}`,
    '',
    `✅ Kinh nghiệm: ${C.labelOf(C.EXPERIENCE_USER, String(user.experience_months ?? 0)) || 'Chưa có'}`,
  ];
  const shifts = (job.shifts || []).filter(s => (user.available_shifts || []).includes(s));
  if (shifts.length) lines.push(`✅ Làm được ${C.labelsOf(C.SHIFTS, shifts).toLowerCase()}`);
  lines.push(`✅ Đi làm được: ${C.labelOf(C.START_WHEN_USER, user.available_from).toLowerCase()}`);
  if (user.min_salary) lines.push(`ℹ️ Lương mong muốn từ ${C.fmtSalary(user.min_salary, user.min_salary, user.salary_unit || 'month')} (quán trả ${C.fmtSalary(job.salary_min, job.salary_max, job.salary_unit || 'month')})`);
  if (a.conditions) lines.push(`ℹ️ ${a.conditions}`);
  const ai = match.interview?.ai;
  if (ai) {
    lines.push('', `🤖 Phỏng vấn AI (gợi ý tham khảo, anh/chị là người quyết định): ${String(ai.avg).replace('.', ',')}/5 — ${ai.summary}`);
    lines.push(`   Thái độ ${ai.p1_attitude} · Kinh nghiệm ${ai.p2_experience} · Xử lý tình huống ${ai.p3_situation} · Cam kết ${ai.p4_commitment}`);
    (ai.highlights || []).slice(0, 3).forEach(h => lines.push(`⭐ ${h}`));
    (ai.red_flags || []).slice(0, 2).forEach(f => lines.push(`⚠️ ${f}`));
  } else if (a.left_reason && !C.normalize(a.left_reason).includes('chua')) {
    lines.push(`⚠️ Lý do nghỉ chỗ cũ: "${a.left_reason}" — nên hỏi rõ khi gặp`);
  }
  return lines.join('\n');
}

async function sendCardMessages(ctx, again = false) {
  const shopZalo = ctx.shop.zalo_id;
  await sendText(shopZalo,
    `${again ? 'Hồ sơ đang chờ anh/chị xem' : 'Chào anh/chị! Có hồ sơ ứng viên mới'} cho vị trí ${ctx.job.role_label || C.roleLabel(ctx.job.role)} 👇\n\n${candidateCard(ctx)}\n\n` +
    `Anh/chị xem tóm tắt miễn phí. Nếu quan tâm, trả ${vnd(PRICES.unlock_candidate)} để mở tên đầy đủ và số điện thoại. Thẻ hồ sơ giữ trong 48 giờ.`);
  await sendButtons(shopZalo, 'Anh/chị chọn giúp em:', [
    { title: `Mở thông tin — ${vnd(PRICES.unlock_candidate)}`, payload: `shop:unlock:${ctx.match.id}` },
    { title: 'Xem phỏng vấn AI',                             payload: `shop:iv:${ctx.match.id}` },
    { title: 'Không phù hợp',                                payload: `shop:no:${ctx.match.id}` },
  ]);
}

async function sendCandidateCard(ctx) {
  if (!ctx.shop?.zalo_id) return;
  const via = await deliver({
    zaloId: ctx.shop.zalo_id, phone: ctx.shop.contact_phone, zns: 'new_candidate', relatedId: ctx.match.id, relatedType: 'match',
    send: () => sendCardMessages(ctx),
    data: {
      ten_quan: ctx.shop.name, vi_tri: ctx.job.role_label || C.roleLabel(ctx.job.role), match_id: ctx.match.id,
      // Quán chưa trả phí mở hồ sơ → chỉ gửi chữ cái đầu của tên
      ho_ten: (() => { const i = (ctx.user?.name || '').trim().split(' ').pop().charAt(0).toUpperCase(); return i ? `Ứng viên ${i}.` : 'Ứng viên'; })(),
      diem_phu_hop: ctx.match.score != null ? String(ctx.match.score) : '',
      khoang_cach: ctx.match.distance_km != null ? String(ctx.match.distance_km).replace('.', ',') : '—',
    },
  });
  if (via === 'failed') logger.error('Send candidate card failed', { matchId: ctx.match.id });
}

const REJECT_REASONS = [
  { key: 'salary', label: 'Lương yêu cầu cao' },
  { key: 'exp',    label: 'Thiếu kinh nghiệm' },
  { key: 'shift',  label: 'Lệch ca làm' },
  { key: 'far',    label: 'Nhà xa quán' },
  { key: 'full',   label: 'Đã đủ người' },
];

// ------------------------------------------------------------
// Xử lý nút bấm
// ------------------------------------------------------------
async function handleCandidateAction(zaloId, payload) {
  const [, action, id, extra] = payload.split(':');
  if (action === 'yes') {
    await setMatch(id, { status: 'interested' });
    await sendText(zaloId, 'Để gửi hồ sơ của bạn đến quán, mình cần hỏi nhanh vài câu — khoảng 5 phút thôi.\n\nCâu trả lời sẽ được tóm tắt gửi cho chủ quán xem xét.');
    return sendButtons(zaloId, 'Bắt đầu nhé?', [
      { title: 'Bắt đầu phỏng vấn', payload: `cand:ivstart:${id}` },
      { title: 'Để lúc khác',       payload: `cand:later:${id}` },
    ]);
  }
  if (action === 'ivstart') return startInterview(zaloId, id);
  if (action === 'later') return sendText(zaloId, 'Ok bạn! Khi nào sẵn sàng, bấm "Bắt đầu phỏng vấn" ở tin nhắn trên nhé.');
  if (action === 'no') {
    await setMatch(id, { status: 'declined' });
    await sendText(zaloId, 'Mình hiểu rồi! Mình sẽ tìm quán khác phù hợp hơn cho bạn 😊');
    const ctx = await loadMatch(id);
    if (ctx?.user) await require('../services/matching').matchCandidate(ctx.user.id);
    return;
  }
  if (action === 'res') return handleCandidateResult(zaloId, id, extra);
  if (action === 'iv') {
    const s = await getSession(zaloId);
    if (s?.flow === 'user_interview') return handleInterviewAnswer(zaloId, payload, s);
  }
}

async function handleShopAction(zaloId, payload, shop) {
  const [, action, id, extra] = payload.split(':');
  if (action === 'renew') return renewJobGroup(zaloId, shop, id);
  if (action === 'unlock') {
    const { data: m } = await supabase.from('matches').select('status').eq('id', id).maybeSingle();
    if (m && ['expired', 'declined'].includes(m.status)) {
      return sendText(zaloId, 'Thẻ hồ sơ này đã hết hạn 48 giờ nên em đã gửi ứng viên sang quán khác ạ. Em sẽ tiếp tục gửi hồ sơ mới cho anh/chị 😊');
    }
    const { initiateUnlockPayment } = require('./shop-payment');
    return initiateUnlockPayment(zaloId, shop?.id, id);
  }
  if (action === 'iv') {
    const ctx = await loadMatch(id);
    const iv = ctx?.match?.interview || {};
    if (!iv.questions) return sendText(zaloId, 'Ứng viên chưa hoàn thành phỏng vấn.');
    const lines = iv.questions.map(q => `❓ ${q.text}\n💬 ${iv.answers?.[q.key] || '—'}`).join('\n\n');
    await sendText(zaloId, `📝 Phỏng vấn AI (tóm tắt):\n\n${lines}`);
    return sendButtons(zaloId, 'Anh/chị chọn giúp em:', [
      { title: `Mở thông tin — ${vnd(PRICES.unlock_candidate)}`, payload: `shop:unlock:${id}` },
      { title: 'Không phù hợp', payload: `shop:no:${id}` },
    ]);
  }
  if (action === 'no') {
    return sendButtons(zaloId, 'Anh/chị cho em biết lý do để lần sau gợi ý chuẩn hơn nhé:',
      REJECT_REASONS.map(r => ({ title: r.label, payload: `shop:reason:${id}:${r.key}` })));
  }
  if (action === 'reason') {
    await setMatch(id, { status: 'rejected', reject_reason: extra });
    const ctx = await loadMatch(id);
    await sendText(zaloId, 'Em đã ghi nhận. Em sẽ tiếp tục gửi hồ sơ phù hợp hơn cho anh/chị ạ 😊');
    if (ctx?.user?.zalo_id) {
      await sendText(ctx.user.zalo_id, `${ctx.shop?.name || 'Quán'} chưa chọn hồ sơ của bạn lần này. Không sao, mình sẽ tìm quán khác cho bạn nhé 😊`).catch(() => {});
      await require('../services/matching').matchCandidate(ctx.user.id);
    }
    if (extra !== 'full' && ctx?.job) await require('../services/matching').matchNewJobs([ctx.job.id]);
    return;
  }
  if (action === 'res') return handleShopResult(zaloId, id, extra);
}

// ------------------------------------------------------------
// 4. Sau khi quán trả phí mở liên lạc
// ------------------------------------------------------------
async function onUnlocked(matchId, txId) {
  const ctx = await loadMatch(matchId);
  if (!ctx) return;
  const due = new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString();
  await supabase.from('unlock_transactions').update({ followup_due: due }).eq('id', txId);
  await setMatch(matchId, { status: 'unlocked' });
  const { user, shop, job } = ctx;
  await sendText(shop.zalo_id, 'Thanh toán thành công ✅ Đây là thông tin liên hệ đầy đủ của ứng viên:');
  await sendText(shop.zalo_id,
    `🔓 THÔNG TIN LIÊN HỆ\n👤 ${user.name || 'Ứng viên'}\n📞 ${user.phone || 'Chưa có số'}\n\n` +
    `Anh/chị chủ động liên hệ với ứng viên để trao đổi cụ thể nhé. Việc Nhà Hàng sẽ hỏi lại kết quả sau 2 ngày 😊`);
  if (user.zalo_id) {
    const role = job.role_label || C.roleLabel(job.role);
    await deliver({
      zaloId: user.zalo_id, phone: user.phone, zns: 'unlocked', relatedId: matchId, relatedType: 'match',
      send: () => sendText(user.zalo_id,
        `🎉 ${shop.name} đã nhận thông tin của bạn cho vị trí ${role} và sẽ liên hệ với bạn sớm.\n` +
        `Bạn để ý điện thoại giúp mình nhé!`),
      data: { ten_ung_vien: user.name || 'bạn', ten_quan: shop.name, vi_tri: role, match_id: matchId,
        dia_chi: branchText(nearestBranch(job, user)) || shop.address || 'Hà Nội' },
    });
  }
}

// ------------------------------------------------------------
// 5. Hỏi kết quả sau 2 ngày (chạy theo cron mỗi giờ)
// ------------------------------------------------------------
function askShopResult(zaloId, txId, role) {
  return sendButtons(zaloId, `Anh/chị ơi, bạn ứng viên ${role} hôm trước được nhận vào làm không ạ?`, [
    { title: 'Đã được nhận ✅',             payload: `shop:res:${txId}:hired` },
    { title: 'Không được nhận',            payload: `shop:res:${txId}:not_hired` },
    { title: 'Chưa liên hệ',               payload: `shop:res:${txId}:not_contacted` },
    { title: 'Không nghe máy / không đến', payload: `shop:res:${txId}:no_show` },
  ]);
}
function askUserResult(zaloId, txId, shopName) {
  return sendButtons(zaloId, `Xin chào! ${shopName || 'Quán'} đã có thông tin của bạn 2 ngày rồi.\n\nBạn đã được nhận vào làm chưa?`, [
    { title: 'Đã được nhận ✅',   payload: `cand:res:${txId}:hired` },
    { title: 'Chưa được nhận',   payload: `cand:res:${txId}:not_hired` },
    { title: 'Quán chưa liên hệ', payload: `cand:res:${txId}:not_contacted` },
  ]);
}

async function runFollowups() {
  const now = new Date().toISOString();
  const { data: due, error } = await supabase.from('unlock_transactions')
    .select('*').eq('status', 'paid').lte('followup_due', now)
    .or('shop_followup_sent.eq.false,user_followup_sent.eq.false');
  if (error || !due?.length) return;
  for (const tx of due) {
    const ctx = await loadMatch(tx.match_id);
    if (!ctx) continue;
    const role = ctx.job.role_label || C.roleLabel(ctx.job.role);
    try {
      if (!tx.shop_followup_sent && ctx.shop?.zalo_id) {
        await deliver({
          zaloId: ctx.shop.zalo_id, phone: ctx.shop.contact_phone, zns: 'shop_result', relatedId: tx.id, relatedType: 'unlock',
          send: () => askShopResult(ctx.shop.zalo_id, tx.id, role),
          data: { ten_quan: ctx.shop.name, vi_tri: role, ten_ung_vien: ctx.user?.name || 'ứng viên', match_id: tx.match_id,
            ngay_nhan: new Date(tx.paid_at || tx.created_at || Date.now()).toLocaleDateString('vi-VN') },
        });
        await supabase.from('unlock_transactions').update({ shop_followup_sent: true }).eq('id', tx.id);
      }
      if (!tx.user_followup_sent && ctx.user?.zalo_id) {
        await deliver({
          zaloId: ctx.user.zalo_id, phone: ctx.user.phone, zns: 'user_result', relatedId: tx.id, relatedType: 'unlock',
          send: () => askUserResult(ctx.user.zalo_id, tx.id, ctx.shop?.name),
          data: { ten_ung_vien: ctx.user.name || 'bạn', ten_quan: ctx.shop?.name || 'Quán', vi_tri: role, match_id: tx.match_id,
            ngay_gioi_thieu: new Date(tx.paid_at || tx.created_at || Date.now()).toLocaleDateString('vi-VN') },
        });
        await supabase.from('unlock_transactions').update({ user_followup_sent: true }).eq('id', tx.id);
      }
    } catch (err) {
      logger.error('Follow-up send failed', { txId: tx.id, error: err.message });
    }
  }
}

async function loadTx(txId) {
  const { data } = await supabase.from('unlock_transactions').select('*').eq('id', txId).single();
  return data;
}

async function handleShopResult(zaloId, txId, result) {
  const tx = await loadTx(txId);
  if (!tx) return;
  await supabase.from('unlock_transactions').update({ shop_result: result }).eq('id', txId);
  const ctx = await loadMatch(tx.match_id);
  if (result === 'hired') {
    await trust.adjust('user', tx.user_id, +5, 'hired', txId);
    await trust.adjust('shop', tx.shop_id, +5, 'hired', txId);
    return sendText(zaloId, 'Chúc mừng quán mình! 🎉 Hi vọng bạn sẽ làm tốt ạ 😊\n\nKhi cần thêm người, anh/chị nhắn "đăng tin" là được!');
  }
  if (result === 'not_hired') {
    await sendText(zaloId, 'Không sao, Việc Nhà Hàng sẽ tìm thêm ứng viên cho anh/chị ạ 😊');
    if (ctx?.job) await require('../services/matching').matchNewJobs([ctx.job.id]);
    return;
  }
  if (result === 'not_contacted') {
    const due = new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString();
    await supabase.from('unlock_transactions').update({ followup_due: due, shop_followup_sent: false }).eq('id', txId);
    return sendText(zaloId, 'Vậy anh/chị liên hệ thử xem sao nhé! Số điện thoại ứng viên em đã gửi hôm trước.\n\nEm hỏi lại anh/chị sau 1–2 ngày nữa nhé 😊');
  }
  if (result === 'no_show') {
    await trust.adjust('user', tx.user_id, -15, 'no_show', txId);
    await sendText(zaloId, 'Em xin lỗi vì trải nghiệm này 🙏 Em đã ghi nhận vào điểm uy tín của ứng viên và sẽ tìm người khác cho anh/chị ngay.');
    if (ctx?.job) await require('../services/matching').matchNewJobs([ctx.job.id]);
  }
}

async function handleCandidateResult(zaloId, txId, result) {
  const tx = await loadTx(txId);
  if (!tx) return;
  await supabase.from('unlock_transactions').update({ user_result: result }).eq('id', txId);
  if (result === 'hired') {
    await trust.adjust('user', tx.user_id, +5, 'hired', txId);
    await trust.adjust('shop', tx.shop_id, +5, 'hired', txId);
    return sendText(zaloId, 'Chúc mừng bạn! 🎉 Làm tốt nhé! 💪');
  }
  if (result === 'not_contacted') {
    // Quán đã báo "đã liên hệ" (nhận/không nhận) thì không trừ, chỉ ghi lại để đối chiếu
    if (!['hired', 'not_hired'].includes(tx.shop_result)) await trust.adjust('shop', tx.shop_id, -5, 'not_contacted', txId);
    else logger.warn('Result conflict', { txId, shop: tx.shop_result, user: result });
  }
  await sendText(zaloId, 'Không sao, mình sẽ tìm quán khác cho bạn 😊\n\nMình sẽ nhắn ngay khi có quán phù hợp tiếp theo nhé!');
  if (tx.user_id) await require('../services/matching').matchCandidate(tx.user_id);
}

// ------------------------------------------------------------
// 6. Gửi lại việc đang chờ khi người dùng nhắn OA (vd. sau khi bấm vào ZNS)
// ------------------------------------------------------------
async function resendPendingForUser(zaloId, user) {
  const { data: tx } = await supabase.from('unlock_transactions')
    .select('id, shop_id').eq('user_id', String(user.id)).eq('status', 'paid')
    .eq('user_followup_sent', true).is('user_result', null).limit(1);
  if (tx?.length) {
    const { data: shop } = await supabase.from('shops').select('name').eq('id', tx[0].shop_id).maybeSingle();
    await askUserResult(zaloId, tx[0].id, shop?.name);
    return true;
  }
  const { data: m } = await supabase.from('matches').select('id')
    .eq('user_id', user.id).eq('status', 'notified').order('created_at', { ascending: false }).limit(1);
  if (m?.length) {
    const ctx = await loadMatch(m[0].id);
    if (ctx?.job?.status === 'active') { await sendInvite(ctx.user, ctx.job, ctx.match, true); return true; }
  }
  return false;
}

async function resendPendingForShop(zaloId, shop) {
  const { data: tx } = await supabase.from('unlock_transactions')
    .select('id, match_id').eq('shop_id', shop.id).eq('status', 'paid')
    .eq('shop_followup_sent', true).is('shop_result', null).limit(1);
  if (tx?.length) {
    const ctx = await loadMatch(tx[0].match_id);
    await askShopResult(zaloId, tx[0].id, ctx?.job?.role_label || C.roleLabel(ctx?.job?.role));
    return true;
  }
  const since = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
  const { data: cards } = await supabase.from('matches').select('id')
    .eq('shop_id', shop.id).eq('status', 'interviewed').gte('sent_at', since)
    .order('sent_at', { ascending: false }).limit(3);
  for (const c of cards || []) {
    const ctx = await loadMatch(c.id);
    if (ctx) await sendCardMessages(ctx, true);
  }
  return !!cards?.length;
}

// ------------------------------------------------------------
// 7. Hết hạn: lời mời / thẻ hồ sơ sau 48 giờ, tin sau 14 ngày
// ------------------------------------------------------------
async function expireMatches(status, timeField, cutoff) {
  const { data } = await supabase.from('matches').update({ status: 'expired', updated_at: new Date().toISOString() })
    .eq('status', status).lt(timeField, cutoff).select('id, user_id, job_post_id');
  return data || [];
}

async function runExpiry() {
  const matching = require('../services/matching');
  const cutoff = new Date(Date.now() - 48 * 3600 * 1000).toISOString();

  // Ứng viên không trả lời lời mời → mời người tiếp theo
  const invites = await expireMatches('notified', 'notified_at', cutoff);
  const jobIds = [...new Set(invites.map(m => m.job_post_id))];

  // Ứng viên bấm "quan tâm" nhưng bỏ dở phỏng vấn
  const dropped = await expireMatches('interested', 'updated_at', cutoff);
  for (const m of dropped) await trust.adjust('user', m.user_id, -3, 'interview_abandoned', m.id);
  jobIds.push(...dropped.map(m => m.job_post_id));

  // Quán không xử lý thẻ hồ sơ → báo ứng viên, tìm quán khác
  const cards = await expireMatches('interviewed', 'sent_at', cutoff);
  for (const m of cards) {
    const ctx = await loadMatch(m.id);
    if (ctx?.user?.zalo_id) {
      await sendText(ctx.user.zalo_id, `${ctx.shop?.name || 'Quán'} chưa phản hồi hồ sơ của bạn sau 48 giờ. Mình sẽ giới thiệu bạn tới quán khác nhé 😊`).catch(() => {});
    }
    await matching.matchCandidate(m.user_id);
  }
  if (jobIds.length) await matching.matchNewJobs([...new Set(jobIds)]);

  // Tin hết 14 ngày → chuyển "expired", nhắc chủ quán gia hạn
  const { data: jobs } = await supabase.from('job_posts').update({ status: 'expired' })
    .eq('status', 'active').lt('expires_at', new Date().toISOString())
    .select('id, post_group_id, shop_id, expires_at');
  const groups = {};
  for (const j of jobs || []) (groups[j.post_group_id || j.id] = groups[j.post_group_id || j.id] || []).push(j);
  for (const [groupId, rows] of Object.entries(groups)) {
    const { data: shop } = await supabase.from('shops').select('id, name, zalo_id, contact_phone').eq('id', rows[0].shop_id).maybeSingle();
    if (!shop?.zalo_id) continue;
    const total = rows.length * PRICES.post_job;
    await deliver({
      zaloId: shop.zalo_id, phone: shop.contact_phone, zns: 'post_expired', relatedId: groupId, relatedType: 'post_group',
      send: () => sendButtons(shop.zalo_id,
        `Tin tuyển ${rows.length} vị trí của ${shop.name} đã hết 14 ngày hiển thị.\n\nAnh/chị muốn gia hạn thêm 14 ngày không ạ? Phí ${vnd(total)}.`, [
          { title: `Gia hạn — ${vnd(total)}`, payload: `shop:renew:${groupId}` },
          { title: '📝 Đăng tin mới',          payload: 'cmd_post_job' },
        ]),
      data: { ten_quan: shop.name, so_vi_tri: String(rows.length), group_id: groupId,
        ngay_het_han: new Date(rows[0].expires_at).toLocaleDateString('vi-VN') },
    });
  }
}

async function renewJobGroup(zaloId, shop, groupId) {
  if (!shop) return;
  if (trust.isRestricted(shop)) return sendText(zaloId, 'Điểm uy tín của quán đang dưới mức cho phép nên tạm thời chưa gia hạn được tin. Anh/chị liên hệ Việc Nhà Hàng để được hỗ trợ ạ.');
  const { data: rows } = await supabase.from('job_posts').select('id').eq('post_group_id', groupId).eq('shop_id', shop.id);
  if (!rows?.length) return sendText(zaloId, 'Em không tìm thấy tin này 😅 Anh/chị gõ "đăng tin" để đăng tin mới nhé.');
  const { initiateJobPostPayment } = require('./shop-payment');
  return initiateJobPostPayment(zaloId, shop.id, groupId, rows.length);
}

function startFollowupCron() {
  const run = () => Promise.resolve()
    .then(runFollowups)
    .then(runExpiry)
    .then(() => require('../services/privacy').runRetention())
    .catch(err => logger.error('Follow-up cron failed', { error: err.message }));
  run();
  setInterval(run, 60 * 60 * 1000);
  logger.info('Follow-up cron started (every 1 hour)');
}

module.exports = {
  inviteCandidate, startInterview, handleInterviewAnswer, handleCandidateAction, handleShopAction,
  sendCandidateCard, candidateCard, onUnlocked, runFollowups, runExpiry, startFollowupCron, buildQuestions,
  resendPendingForUser, resendPendingForShop,
};
