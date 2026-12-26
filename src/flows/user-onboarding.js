// ============================================================
// Flow ứng viên (v5) — Hồ sơ 11 câu, chỉ Hà Nội
// Gần hết là bấm chọn; chỉ năm sinh và số điện thoại phải gõ.
// Schema: users (… desired_roles, employment_type, districts, ward,
//   max_distance_km, available_shifts, min_salary, salary_unit,
//   experience_months, gender, birth_year, available_from, phone)
// ============================================================
const { sendText, sendButtons } = require('../services/zalo');
const { getSession, updateSession, clearSession } = require('../services/session');
const supabase = require('../db/supabase');
const logger = require('../utils/logger');
const C = require('./catalog');
const geo = require('../services/geo');
const ui = require('./ui');
const consent = require('./consent');

const ROLE_OPTIONS = [...C.ROLES, { key: C.ANY_ROLE, label: 'Việc gì cũng được' }];
const DISTRICT_OPTIONS = [...C.HN_DISTRICTS.filter(d => d.urban).map(d => ({ key: d.key, label: d.label })),
  { key: 'huyen', label: 'Huyện ngoại thành (gõ tên huyện)' }];

const TRUST_NOTE_USER =
  `📌 Trước khi bắt đầu, bạn lưu ý giúp mình:\n\n` +
  `Mỗi tài khoản trên Việc Nhà Hàng có một điểm uy tín. Bạn hãy khai đúng thông tin của mình (vị trí, kinh nghiệm, năm sinh, số điện thoại…). ` +
  `Nếu quán phản ánh thông tin sai sự thật, hoặc bạn nhận hẹn mà không đến, điểm uy tín sẽ bị trừ và bạn có thể bị hạn chế nhận việc ở những lần sau.`;

// ============================================================
// ENTRY POINT
// ============================================================
async function handleUserMessage(zaloId, messageText, displayName) {
  const session = await getSession(zaloId);

  if (session?.flow === 'user_interview') {
    return require('./match-flow').handleInterviewAnswer(zaloId, messageText, session);
  }
  if (session?.flow === 'user_onboarding') {
    return processOnboardingStep(zaloId, messageText, session);
  }
  if (session?.flow === 'user_consent') return processExistingConsent(zaloId, messageText, session);

  const { data: existingUser } = await supabase
    .from('users')
    .select('id, onboarding_completed, consent_at')
    .eq('zalo_id', zaloId)
    .eq('role', 'candidate')
    .maybeSingle();

  if (existingUser?.onboarding_completed && !existingUser.consent_at) {
    await updateSession(zaloId, { flow: 'user_consent', userType: 'job_seeker', userId: existingUser.id });
    return consent.ask(zaloId, 'candidate');
  }
  if (existingUser?.onboarding_completed) return handleExistingUser(zaloId, messageText, existingUser, displayName);
  return startOnboarding(zaloId, displayName);
}

// ============================================================
// Bắt đầu
// ============================================================
async function startOnboarding(zaloId, displayName) {
  await updateSession(zaloId, { flow: 'user_onboarding', userType: 'job_seeker', step: 'q_consent', displayName });
  await sendText(zaloId,
    `Xin chào! Mình là trợ lý của Việc Nhà Hàng 🍽️\n\n` +
    `Mình kết nối bạn với nhà hàng, quán ăn, quán cafe tại Hà Nội — hoàn toàn miễn phí với ứng viên.\n\n` +
    `Bạn chỉ cần bấm chọn, khoảng 2 phút là xong hồ sơ!`);
  return consent.ask(zaloId, 'candidate');
}

// Người dùng cũ (tạo hồ sơ trước khi có bước xin đồng ý)
async function processExistingConsent(zaloId, text, s) {
  const ok = consent.parse(text);
  if (ok === null) return consent.ask(zaloId, 'candidate');
  await clearSession(zaloId);
  if (!ok) {
    await supabase.from('users').update({ status: 'inactive' }).eq('zalo_id', zaloId);
    return sendText(zaloId, 'Mình đã tạm dừng hồ sơ của bạn và sẽ không gửi việc nữa. Bạn gõ "xoá dữ liệu" nếu muốn xoá hẳn, hoặc "tìm việc" khi muốn dùng lại nhé.');
  }
  await supabase.from('users').update({ ...consent.stamp(), status: 'active' }).eq('zalo_id', zaloId);
  return sendText(zaloId, 'Cảm ơn bạn! Hồ sơ của bạn vẫn đang hoạt động ✅ Bạn nhắn lại yêu cầu của mình nhé.');
}

const askRoles = zaloId => ui.ask(zaloId, '① Bạn muốn làm vị trí nào?', ROLE_OPTIONS, { multi: true, max: 3 });
const askDistricts = zaloId => ui.ask(zaloId, '③ Bạn muốn làm ở khu vực nào của Hà Nội? (chọn nhiều quận)', DISTRICT_OPTIONS,
  { multi: true, hint: 'Ở huyện ngoại thành thì gõ thẳng tên huyện, ví dụ: Thanh Trì, Gia Lâm.' });
function askSalary(zaloId, employment) {
  if (employment === 'part_time') return ui.ask(zaloId, '⑥ Lương part-time tối thiểu bạn mong muốn?', C.SALARY_USER_HOUR, { prefix: 'salh' });
  return ui.ask(zaloId, '⑥ Lương full-time tối thiểu bạn mong muốn?', C.SALARY_USER_MONTH, { prefix: 'salm' });
}

// ============================================================
// Từng bước
// ============================================================
async function processOnboardingStep(zaloId, text, s) {
  switch (s.step) {
    case 'q_consent': {
      const ok = consent.parse(text);
      if (ok === null) return consent.ask(zaloId, 'candidate');
      if (!ok) { await clearSession(zaloId); return sendText(zaloId, consent.DECLINED.candidate); }
      await updateSession(zaloId, { step: 'q_roles', ...consent.stamp() });
      await sendText(zaloId, TRUST_NOTE_USER);
      return askRoles(zaloId);
    }
    case 'q_roles': {
      let k = ui.parse(text, ROLE_OPTIONS, { multi: true, max: 3 });
      if (!k) return askRoles(zaloId);
      if (k.includes(C.ANY_ROLE)) k = [C.ANY_ROLE];
      await updateSession(zaloId, { step: 'q_emp', desired_roles: k });
      return ui.ask(zaloId, `✅ ${k.map(C.roleLabel).join(', ')}\n\n② Bạn muốn làm theo hình thức nào?`, C.EMPLOYMENT_USER, { prefix: 'emp' });
    }
    case 'q_emp': {
      const k = ui.parse(text, C.EMPLOYMENT_USER, { prefix: 'emp' });
      if (!k) return ui.ask(zaloId, '② Bạn muốn làm theo hình thức nào?', C.EMPLOYMENT_USER, { prefix: 'emp' });
      await updateSession(zaloId, { step: 'q_districts', employment_type: k[0] });
      return askDistricts(zaloId);
    }
    case 'q_districts': {
      if (C.isOutsideHanoi(text)) {
        await clearSession(zaloId);
        return sendText(zaloId, 'Hiện Việc Nhà Hàng mới hoạt động tại Hà Nội thôi bạn ạ 🙏\n\nMình đã ghi lại và sẽ nhắn ngay khi dịch vụ mở ở thành phố bạn nhé!');
      }
      let keys = (ui.parse(text, DISTRICT_OPTIONS, { multi: true }) || []).filter(k => k !== 'huyen');
      for (const d of C.findDistricts(text)) if (!keys.includes(d.key)) keys.push(d.key);
      if (!keys.length) return askDistricts(zaloId);
      await updateSession(zaloId, { step: 'q_ward', districts: keys });
      return sendText(zaloId,
        `✅ ${keys.map(k => C.labelOf(C.HN_DISTRICTS, k)).join(', ')}\n\n` +
        `📍 Để tính quãng đường đến quán chính xác, bạn gửi vị trí nhà giúp mình nhé: bấm dấu ➕ (hoặc biểu tượng ghim) trong khung chat → "Vị trí" → gửi.\n\n` +
        `Không muốn gửi vị trí thì gõ tên phường (ví dụ: Tương Mai, Giáp Bát) hoặc gõ "bỏ qua".`);
    }
    case 'q_ward': {
      const t = C.normalize(text);
      const loc = geo.parseLoc(text);
      if (loc && !geo.inHanoi(loc.lat, loc.lng)) {
        return sendText(zaloId, 'Vị trí này nằm ngoài Hà Nội 😅 Bạn gửi lại vị trí nhà ở Hà Nội, hoặc gõ tên phường giúp mình nhé.');
      }
      const ward = loc || t === 'bo qua' ? null : text.trim().replace(/^(phường|phuong|p\.)\s*/i, '');
      if (loc) await sendText(zaloId, '✅ Đã nhận vị trí của bạn. Mình sẽ tính quãng đường đến từng quán theo vị trí này.');
      // Chỉ lưu vị trí gần đúng (~1 km), không lưu toạ độ chính xác của nhà ứng viên
      await updateSession(zaloId, { step: 'q_dist', ward, lat: loc ? geo.coarse(loc.lat) : null, lng: loc ? geo.coarse(loc.lng) : null });
      return ui.ask(zaloId, '④ Bạn đi làm xa tối đa bao nhiêu?', C.DISTANCES, { prefix: 'dist' });
    }
    case 'q_dist': {
      const k = ui.parse(text, C.DISTANCES, { prefix: 'dist' });
      if (!k) return ui.ask(zaloId, '④ Bạn đi làm xa tối đa bao nhiêu?', C.DISTANCES, { prefix: 'dist' });
      await updateSession(zaloId, { step: 'q_shifts', max_distance_km: C.DISTANCES.find(d => d.key === k[0]).km });
      return ui.ask(zaloId, '⑤ Bạn làm được ca nào? (chọn nhiều)', C.USER_SHIFTS, { multi: true });
    }
    case 'q_shifts': {
      const k = ui.parse(text, C.USER_SHIFTS, { multi: true });
      if (!k) return ui.ask(zaloId, '⑤ Bạn làm được ca nào? (chọn nhiều)', C.USER_SHIFTS, { multi: true });
      await updateSession(zaloId, { step: 'q_salary', available_shifts: k });
      return askSalary(zaloId, s.employment_type);
    }
    case 'q_salary': {
      const hourly = s.employment_type === 'part_time';
      const list = hourly ? C.SALARY_USER_HOUR : C.SALARY_USER_MONTH;
      let min = null;
      const k = ui.parse(text, list, { prefix: hourly ? 'salh' : 'salm' });
      if (k) min = list.find(o => o.key === k[0]).min;
      else { const r = C.parseSalaryRange(text, hourly ? 'hour' : 'month'); if (r) min = r.min; }
      if (min == null) return askSalary(zaloId, s.employment_type);
      await updateSession(zaloId, { step: 'q_exp', min_salary: min, salary_unit: hourly ? 'hour' : 'month' });
      return ui.ask(zaloId, '⑦ Kinh nghiệm làm nhà hàng / quán của bạn?', C.EXPERIENCE_USER, { prefix: 'exp' });
    }
    case 'q_exp': {
      const k = ui.parse(text, C.EXPERIENCE_USER, { prefix: 'exp' });
      if (!k) return ui.ask(zaloId, '⑦ Kinh nghiệm làm nhà hàng / quán của bạn?', C.EXPERIENCE_USER, { prefix: 'exp' });
      await updateSession(zaloId, { step: 'q_gender', experience_months: C.EXPERIENCE_USER.find(o => o.key === k[0]).months });
      return ui.ask(zaloId, '⑧ Giới tính của bạn?', C.GENDER_USER, { prefix: 'gender' });
    }
    case 'q_gender': {
      const k = ui.parse(text, C.GENDER_USER, { prefix: 'gender' });
      if (!k) return ui.ask(zaloId, '⑧ Giới tính của bạn?', C.GENDER_USER, { prefix: 'gender' });
      await updateSession(zaloId, { step: 'q_birth', gender: k[0] });
      return sendText(zaloId, '⑨ Bạn sinh năm bao nhiêu? (gõ số, ví dụ 2002)');
    }
    case 'q_birth': {
      const y = parseInt((text.match(/\d{4}/) || [])[0], 10);
      const now = new Date().getFullYear();
      if (!y || y < now - 70 || y > now - 10) return sendText(zaloId, 'Bạn gõ năm sinh giúp mình nhé, ví dụ 2002.');
      if (now - y < 15) {
        await clearSession(zaloId);
        return sendText(zaloId, 'Theo quy định lao động, Việc Nhà Hàng chỉ giới thiệu việc cho bạn từ 15 tuổi trở lên. Mình chưa lưu hồ sơ của bạn. Hẹn gặp lại bạn sau nhé! 🙏');
      }
      const patch = { step: 'q_start', birth_year: y };
      if (now - y < 18 && s.employment_type !== 'part_time') {
        patch.employment_type = 'part_time';
        await sendText(zaloId, 'Bạn chưa đủ 18 tuổi nên theo quy định lao động, mình chỉ giới thiệu việc part-time, không có ca đêm và không giới thiệu quán bar cho bạn nhé.');
      }
      await updateSession(zaloId, patch);
      return ui.ask(zaloId, '⑩ Bạn đi làm được từ khi nào?', C.START_WHEN_USER, { prefix: 'start' });
    }
    case 'q_start': {
      const k = ui.parse(text, C.START_WHEN_USER, { prefix: 'start' });
      if (!k) return ui.ask(zaloId, '⑩ Bạn đi làm được từ khi nào?', C.START_WHEN_USER, { prefix: 'start' });
      await updateSession(zaloId, { step: 'q_phone', available_from: k[0] });
      return sendText(zaloId,
        `⑪ Số điện thoại của bạn? (ví dụ 0908 123 456)\n\n` +
        `Số điện thoại chỉ được mở cho quán khi bạn đã đồng ý ứng tuyển và quán chọn liên hệ.`);
    }
    case 'q_phone': {
      const phone = C.parsePhone(text);
      if (!phone) return sendText(zaloId, 'Số điện thoại chưa đúng 😅 Bạn gõ lại giúp mình, ví dụ 0908 123 456.');
      await updateSession(zaloId, { phone });
      return completeOnboarding(zaloId);
    }
  }
  logger.warn('Unknown step in user_onboarding', { zaloId, step: s.step });
  await clearSession(zaloId);
  return startOnboarding(zaloId, s.displayName);
}

// ============================================================
// Lưu hồ sơ
// ============================================================
async function completeOnboarding(zaloId) {
  const s = await getSession(zaloId);
  try {
    const { data: user, error } = await supabase.from('users').upsert({
      zalo_id: zaloId,
      name: s.displayName || null,
      role: 'candidate',
      desired_roles: s.desired_roles,
      desired_role: s.desired_roles[0],
      employment_type: s.employment_type,
      districts: s.districts,
      district: s.districts[0],
      location: s.districts.map(k => C.labelOf(C.HN_DISTRICTS, k)).join(', '),
      ward: s.ward,
      lat: s.lat != null ? geo.coarse(s.lat) : null,
      lng: s.lng != null ? geo.coarse(s.lng) : null,
      ...(s.consent_at ? { consent_at: s.consent_at, consent_version: s.consent_version } : {}),
      max_distance_km: s.max_distance_km,
      available_shifts: s.available_shifts,
      min_salary: s.min_salary,
      desired_salary: s.min_salary,
      salary_unit: s.salary_unit,
      experience_months: s.experience_months,
      experience_years: Math.floor((s.experience_months || 0) / 12),
      gender: s.gender,
      birth_year: s.birth_year,
      available_from: s.available_from,
      phone: s.phone,
      status: 'active',
      onboarding_completed: true,
      last_active_at: new Date().toISOString(),
    }, { onConflict: 'zalo_id' }).select('id').single();
    if (error) throw error;
    await clearSession(zaloId);

    await sendText(zaloId,
      `✅ Hồ sơ đã lưu!\n\n` +
      `📋 Vị trí: ${s.desired_roles.map(C.roleLabel).join(', ')}\n` +
      `🕐 ${C.labelOf(C.EMPLOYMENT_USER, s.employment_type)} · ${C.labelsOf(C.USER_SHIFTS, s.available_shifts)}\n` +
      `📍 ${s.districts.map(k => 'Q. ' + C.labelOf(C.HN_DISTRICTS, k)).join(', ')}${s.ward ? ` (P. ${s.ward})` : ''}` +
      `${s.max_distance_km < 999 ? `, đi xa tối đa ${s.max_distance_km}km` : ''}\n` +
      `💰 Lương mong muốn: ${s.min_salary ? 'từ ' + C.fmtSalary(s.min_salary, s.min_salary, s.salary_unit) : 'thoả thuận'}\n` +
      `📌 Kinh nghiệm: ${C.labelOf(C.EXPERIENCE_USER, String(s.experience_months))}\n` +
      `👤 ${C.labelOf(C.GENDER_USER, s.gender)}, sinh năm ${s.birth_year} · Đi làm được: ${C.labelOf(C.START_WHEN_USER, s.available_from).toLowerCase()}\n\n` +
      `Mình tự động tìm quán phù hợp và sẽ nhắn Zalo cho bạn. Gõ "sửa hồ sơ" nếu cần đổi thông tin, "xoá dữ liệu" nếu muốn xoá hồ sơ nhé! 🎯`);
    logger.info('User onboarding completed', { zaloId });

    const match = await require('../services/matching').matchCandidate(user.id);
    if (!match) logger.info('No job yet for new candidate', { userId: user.id });
  } catch (err) {
    logger.error('Failed to save user onboarding', { zaloId, error: err.message });
    await sendText(zaloId, 'Có lỗi xảy ra khi lưu hồ sơ 😕 Bạn gõ "bắt đầu" để thử lại nhé!');
  }
}

// ============================================================
// Ứng viên đã có hồ sơ
// ============================================================
async function handleExistingUser(zaloId, text, user, displayName) {
  const t = C.normalize(text);
  if (t.includes('sua') || t.includes('thay doi') || t.includes('cap nhat') || t.includes('bat dau')) {
    return startOnboarding(zaloId, displayName);
  }
  if (t.includes('ket qua') || t.includes('trang thai') || t.includes('tim viec')) return showUserResults(zaloId, user.id);
  if (await require('./match-flow').resendPendingForUser(zaloId, user)) return;
  return sendButtons(zaloId, 'Hồ sơ của bạn đang hoạt động ✅\n\nBạn muốn:', [
    { title: '📊 Xem việc đã giới thiệu', payload: 'ket qua' },
    { title: '✏️ Sửa hồ sơ',              payload: 'sua ho so' },
  ]);
}

async function showUserResults(zaloId, userId) {
  const { data: matches } = await supabase
    .from('matches')
    .select('id, status, score, job_posts(role, role_label, salary_min, salary_max, salary_unit, shops(name, district))')
    .eq('user_id', String(userId))
    .order('created_at', { ascending: false })
    .limit(5);

  if (!matches || matches.length === 0) {
    return sendText(zaloId, 'Mình đang tìm quán phù hợp cho bạn ⏳\n\nMình sẽ nhắn ngay khi có kết quả!');
  }
  const STATUS = { notified: 'Chờ bạn trả lời', interested: 'Chờ phỏng vấn', interviewed: 'Đã gửi quán', unlocked: 'Quán đã nhận thông tin', rejected: 'Quán chưa chọn', declined: 'Bạn đã bỏ qua' };
  const lines = matches.map((m, i) => {
    const j = m.job_posts || {};
    return `${i + 1}. ${j.shops?.name || 'Quán F&B'} — ${j.role_label || C.roleLabel(j.role)}\n   ${C.fmtSalary(j.salary_min, j.salary_max, j.salary_unit || 'month')} · ${STATUS[m.status] || m.status}`;
  }).join('\n\n');
  return sendText(zaloId, `📊 Việc đã giới thiệu cho bạn:\n\n${lines}`);
}

module.exports = { handleUserMessage };
