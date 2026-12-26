// ============================================================
// Flow chủ quán (v5) — Hồ sơ quán + Tin tuyển nhiều vị trí
//
// Hồ sơ quán khai 1 lần: tên, loại hình, các cơ sở ở Hà Nội,
// người phụ trách tuyển, SĐT liên hệ.
// Tin tuyển: một hoặc nhiều vị trí; mỗi vị trí có số lượng, hình thức, ca,
// giờ, ngày nghỉ, lương, thu nhập thêm, quyền lợi, yêu cầu, ngày cần người.
// Phí 50.000đ mỗi vị trí, thanh toán 1 lần cho cả tin qua ZaloPay.
//
// Bảng: shops (… branches, contact_name, contact_phone)
//       job_posts (mỗi dòng 1 vị trí, chung post_group_id)
// ============================================================
const crypto = require('crypto');
const { sendText, sendButtons } = require('../services/zalo');
const { getSession, updateSession, clearSession } = require('../services/session');
const supabase = require('../db/supabase');
const logger = require('../utils/logger');
const C = require('./catalog');
const geo = require('../services/geo');
const ui = require('./ui');
const consent = require('./consent');
const { PRICES } = require('../services/zalopay');

const ROLE_OPTIONS = [...C.ROLES, { key: 'other', label: 'Khác…' }];
const SLOT_OPTIONS = ['1', '2', '3', '4', '5+'].map(k => ({ key: k, label: k === '5+' ? '5 người trở lên' : `${k} người` }));
const MORE_BRANCH = [{ key: 'done', label: 'Hết rồi' }, { key: 'more', label: 'Thêm cơ sở' }];
const MORE_POSITION = [{ key: 'more', label: 'Thêm vị trí' }, { key: 'done', label: 'Không, xong rồi' }];
const SAME_AS_PREV = [{ key: 'same', label: 'Giống vị trí trước' }, { key: 'edit', label: 'Sửa' }];
const CONFIRM = [{ key: 'pay', label: '💳 Thanh toán' }, { key: 'cancel', label: 'Huỷ tin này' }];

const TRUST_NOTE_SHOP =
  `📌 Anh/chị lưu ý giúp em:\n\n` +
  `Mỗi quán trên Việc Nhà Hàng có một điểm uy tín. Thông tin quán và tin tuyển (địa chỉ, lương, ca làm, quyền lợi…) cần đúng với thực tế. ` +
  `Nếu ứng viên phản ánh thông tin sai lệch, điểm uy tín của quán sẽ bị trừ và quán có thể bị hạn chế đăng tin, mở hồ sơ ở những lần sau.`;

// ============================================================
// ENTRY POINT
// ============================================================
async function handleShopMessage(zaloId, messageText, displayName) {
  const session = await getSession(zaloId);

  if (session?.flow === 'shop_profile') return processShopProfile(zaloId, messageText, session);
  if (session?.flow === 'shop_consent') return processExistingConsent(zaloId, messageText);

  if (session?.flow === 'shop_post_job') {
    const shop = await getShopByZaloId(zaloId);
    if (!shop) { await clearSession(zaloId); return startShopProfile(zaloId, displayName); }
    return processJobPost(zaloId, messageText, session, shop);
  }

  const shop = await getShopByZaloId(zaloId);
  if (!shop || !shop.onboarding_completed) return startShopProfile(zaloId, displayName);
  if (!shop.consent_at) {
    await updateSession(zaloId, { flow: 'shop_consent', userType: 'shop' });
    return consent.ask(zaloId, 'shop');
  }
  return handleShopCommands(zaloId, messageText, shop);
}

async function getShopByZaloId(zaloId) {
  const { data } = await supabase
    .from('shops')
    .select('id, name, type, address, district, branches, contact_name, contact_phone, onboarding_completed, zalo_id, trust_score, consent_at')
    .eq('zalo_id', zaloId)
    .maybeSingle();
  return data;
}

function shopBranches(shop) {
  const b = Array.isArray(shop.branches) ? shop.branches : [];
  if (b.length) return b;
  return shop.address ? [{ address: shop.address, district: shop.district }] : [];
}
function branchShort(b) {
  const d = C.districtByKey(b.district);
  return `${b.address.split(',')[0]}${d ? ` (${d.label})` : ''}`;
}

// ============================================================
// Flow 1: Hồ sơ quán (khai 1 lần)
// ============================================================
async function startShopProfile(zaloId, displayName) {
  await updateSession(zaloId, { flow: 'shop_profile', step: 'p_consent', displayName, branches: [] });
  await sendText(zaloId,
    `Chào anh/chị! 👋 Mình là trợ lý của Việc Nhà Hàng.\n\n` +
    `Mình giúp quán F&B tại Hà Nội tìm nhân viên nhanh, tự động gợi ý ứng viên ở gần quán.\n\n` +
    `• Đăng tin: ${fmtVnd(PRICES.post_job)}/vị trí, tin hiển thị 14 ngày\n` +
    `• Mở liên lạc ứng viên: ${fmtVnd(PRICES.unlock_candidate)}/lần, chỉ trả khi quán muốn liên hệ\n\n` +
    `Lần đầu dùng, anh/chị khai thông tin quán 1 lần, các tin sau dùng lại.`
  );
  return consent.ask(zaloId, 'shop');
}

// Quán cũ (tạo hồ sơ trước khi có bước xin đồng ý)
async function processExistingConsent(zaloId, text) {
  const ok = consent.parse(text);
  if (ok === null) return consent.ask(zaloId, 'shop');
  await clearSession(zaloId);
  if (!ok) return sendText(zaloId, consent.DECLINED.shop);
  await supabase.from('shops').update(consent.stamp()).eq('zalo_id', zaloId);
  return sendText(zaloId, 'Cảm ơn anh/chị! Anh/chị nhắn "đăng tin" để tuyển người, hoặc "xem tin" để xem tin đang chạy nhé.');
}

async function processShopProfile(zaloId, text, s) {
  const step = s.step;

  if (step === 'p_consent') {
    const ok = consent.parse(text);
    if (ok === null) return consent.ask(zaloId, 'shop');
    if (!ok) { await clearSession(zaloId); return sendText(zaloId, consent.DECLINED.shop); }
    await updateSession(zaloId, { step: 'p_name', ...consent.stamp() });
    await sendText(zaloId, TRUST_NOTE_SHOP);
    return sendText(zaloId, '① Tên quán / thương hiệu của anh/chị là gì?');
  }

  if (step === 'p_name') {
    const name = text.trim();
    if (name.length < 2) return sendText(zaloId, 'Anh/chị gõ tên quán giúp em nhé!');
    await updateSession(zaloId, { step: 'p_type', shop_name: name });
    return ui.ask(zaloId, `✅ ${name}\n\n② Quán thuộc loại hình nào?`, C.SHOP_TYPES, { prefix: 'stype' });
  }

  if (step === 'p_type') {
    const k = ui.parse(text, C.SHOP_TYPES, { prefix: 'stype' });
    if (!k) return ui.ask(zaloId, 'Anh/chị chọn giúp em loại hình quán:', C.SHOP_TYPES, { prefix: 'stype' });
    await updateSession(zaloId, { step: 'p_address', shop_type: k[0] });
    return askAddress(zaloId, 1);
  }

  if (step === 'p_address') {
    if (C.isOutsideHanoi(text)) {
      await clearSession(zaloId);
      return sendText(zaloId,
        `Hiện Việc Nhà Hàng mới nhận tin tuyển dụng tại Hà Nội thôi ạ 🙏\n\n` +
        `Em đã ghi nhận, khi dịch vụ mở ở khu vực của anh/chị em sẽ báo ngay nhé!`);
    }
    const d = C.findDistrict(text);
    if (!d) {
      return sendText(zaloId,
        `Em chưa nhận ra quận/huyện trong địa chỉ này 😅\n` +
        `Anh/chị gõ lại giúp em, kèm tên quận nhé. Ví dụ: 88 Tân Mai, P. Tân Mai, Q. Hoàng Mai`);
    }
    const point = await geo.geocode(text.trim()); // null nếu chưa có khoá Goong/Google
    const branches = [...(s.branches || []), {
      address: text.trim(), district: d.key, ward: C.findWard(text),
      ...(point ? { lat: point.lat, lng: point.lng } : {}),
    }];
    await updateSession(zaloId, { step: 'p_more_branch', branches });
    return ui.ask(zaloId,
      `📍 Cơ sở ${branches.length}: ${text.trim()} — Q. ${d.label}, Hà Nội ✓\n\nQuán còn cơ sở nào khác không?`,
      MORE_BRANCH, { prefix: 'branch' });
  }

  if (step === 'p_more_branch') {
    const k = ui.parse(text, MORE_BRANCH, { prefix: 'branch' });
    if (k?.[0] === 'more') {
      await updateSession(zaloId, { step: 'p_address' });
      return askAddress(zaloId, (s.branches || []).length + 1);
    }
    if (!k) return ui.ask(zaloId, 'Quán còn cơ sở nào khác không?', MORE_BRANCH, { prefix: 'branch' });
    await updateSession(zaloId, { step: 'p_contact' });
    return sendText(zaloId, '④ Ai là người phụ trách tuyển? (tên + chức danh, ví dụ: Chị Ba – chủ quán)');
  }

  if (step === 'p_contact') {
    if (text.trim().length < 2) return sendText(zaloId, 'Anh/chị gõ tên người phụ trách tuyển giúp em nhé!');
    await updateSession(zaloId, { step: 'p_phone', contact_name: text.trim() });
    return sendText(zaloId, '⑤ Số điện thoại / Zalo liên hệ của quán? (ví dụ: 0912 345 678)');
  }

  if (step === 'p_phone') {
    const phone = C.parsePhone(text);
    if (!phone) return sendText(zaloId, 'Số điện thoại chưa đúng 😅 Anh/chị gõ lại giúp em, ví dụ: 0912 345 678');
    await updateSession(zaloId, { contact_phone: phone });
    return completeShopProfile(zaloId);
  }

  logger.warn('Unknown step in shop_profile', { zaloId, step });
  await clearSession(zaloId);
  return startShopProfile(zaloId, s.displayName);
}

function askAddress(zaloId, n) {
  return sendText(zaloId,
    `${n === 1 ? '③' : '📍'} Địa chỉ ${n === 1 ? 'quán' : `cơ sở ${n}`}? (số nhà, đường, phường, quận)\n` +
    `Ví dụ: 88 Tân Mai, P. Tân Mai, Q. Hoàng Mai`);
}

async function completeShopProfile(zaloId) {
  const s = await getSession(zaloId);
  try {
    const { data: user, error: userErr } = await supabase
      .from('users')
      .upsert({
        zalo_id: zaloId, name: s.displayName || null, role: 'shop_owner', status: 'active',
        onboarding_completed: true, last_active_at: new Date().toISOString(),
      }, { onConflict: 'zalo_id' })
      .select('id').single();
    if (userErr) throw userErr;

    const main = s.branches[0];
    const { data: shop, error: shopErr } = await supabase
      .from('shops')
      .upsert({
        zalo_id: zaloId, owner_id: user.id, name: s.shop_name, type: s.shop_type,
        address: main.address, district: main.district, branches: s.branches,
        contact_name: s.contact_name, contact_phone: s.contact_phone,
        status: 'active', onboarding_completed: true, last_active_at: new Date().toISOString(),
        ...(s.consent_at ? { consent_at: s.consent_at, consent_version: s.consent_version } : {}),
      }, { onConflict: 'zalo_id' })
      .select('id, name, type, address, district, branches, contact_name, contact_phone, onboarding_completed, zalo_id, trust_score, consent_at')
      .single();
    if (shopErr) throw shopErr;

    await sendText(zaloId,
      `✅ Đã lưu hồ sơ quán ${s.shop_name} (${s.branches.length} cơ sở).\n\n` +
      `Giờ em hỏi về tin tuyển. Một tin có thể gồm nhiều vị trí — phí ${fmtVnd(PRICES.post_job)} mỗi vị trí, tin hiển thị 14 ngày.`);
    logger.info('Shop profile completed', { zaloId, shopName: s.shop_name });
    await clearSession(zaloId);
    return startJobPost(zaloId, shop);
  } catch (err) {
    logger.error('Failed to save shop profile', { zaloId, error: err.message });
    await sendText(zaloId, 'Có lỗi xảy ra 😕 Anh/chị gõ "đăng tin" để thử lại giúp em nhé!');
  }
}

// ============================================================
// Flow 2: Tin tuyển nhiều vị trí
// ============================================================
async function startJobPost(zaloId, shop) {
  if (require('../services/trust').isRestricted(shop)) {
    return sendText(zaloId, 'Điểm uy tín của quán đang dưới mức cho phép nên tạm thời chưa đăng được tin mới. Anh/chị liên hệ Việc Nhà Hàng để được hỗ trợ ạ.');
  }
  await updateSession(zaloId, { flow: 'shop_post_job', userType: 'shop', shopId: shop.id, positions: [], cur: {}, step: 'j_role' });
  return askRole(zaloId, 1);
}

function askRole(zaloId, n) {
  return ui.ask(zaloId, n === 1 ? '⑥ Quán cần tuyển vị trí nào?' : `Vị trí thứ ${n}?`, ROLE_OPTIONS, { prefix: 'role' });
}

// Các bước của 1 vị trí, theo thứ tự. Vị trí thứ 2 trở đi hỏi "giống vị trí trước?" sau bước lương.
const DETAIL_STEPS = ['j_days_off', 'j_extra', 'j_benefits', 'j_exp', 'j_gender', 'j_other', 'j_start'];

async function processJobPost(zaloId, text, s, shop) {
  const cur = s.cur || {};
  const n = (s.positions || []).length + 1;
  const branches = shopBranches(shop);
  const save = (patch, step) => updateSession(zaloId, { cur: { ...cur, ...patch }, step });

  switch (s.step) {
    case 'j_role': {
      const k = ui.parse(text, ROLE_OPTIONS, { prefix: 'role' });
      if (!k) return askRole(zaloId, n);
      if (k[0] === 'other') {
        await save({}, 'j_role_other');
        return sendText(zaloId, 'Anh/chị gõ tên vị trí cần tuyển giúp em nhé (ví dụ: Lễ tân, Bảo vệ, Giao hàng).');
      }
      await save({ role: k[0], role_label: C.roleLabel(k[0]) }, null);
      return afterRole(zaloId, branches);
    }
    case 'j_role_other': {
      if (C.isNonFnb(text)) {
        await save({}, 'j_role');
        await sendText(zaloId,
          'Hiện Việc Nhà Hàng chỉ hỗ trợ vị trí trong nhà hàng, quán ăn, quán cafe (phục vụ, bán hàng, bếp, pha chế, thu ngân, quản lý…). Rất tiếc em chưa đăng được vị trí này ạ.');
        return askRole(zaloId, n);
      }
      if (C.isDiscriminatory(text)) {
        return sendText(zaloId, 'Tên vị trí không được kèm yêu cầu về ngoại hình ạ. Anh/chị gõ lại tên vị trí giúp em (ví dụ: Lễ tân, Giao hàng). Ưu tiên nam/nữ em sẽ hỏi ở bước sau.');
      }
      await save({ role: 'other', role_label: text.trim() }, null);
      return afterRole(zaloId, branches);
    }
    case 'j_branches': {
      const opts = branches.map((b, i) => ({ key: String(i), label: branchShort(b) }));
      const k = ui.parse(text, opts, { multi: true });
      if (!k) return ui.ask(zaloId, 'Làm ở cơ sở nào? (chọn nhiều)', opts, { multi: true });
      await save({ branches: k.map(i => branches[+i]) }, 'j_slots');
      return ui.ask(zaloId, 'Cần mấy người?', SLOT_OPTIONS, { prefix: 'slots' });
    }
    case 'j_slots': {
      const k = ui.parse(text, SLOT_OPTIONS, { prefix: 'slots' });
      const typed = parseInt(text, 10);
      if (k?.[0] === '5+') { await save({}, 'j_slots_n'); return sendText(zaloId, 'Anh/chị gõ số người cần tuyển nhé (ví dụ: 6).'); }
      const slots = k ? parseInt(k[0], 10) : (typed > 0 ? typed : null);
      if (!slots) return ui.ask(zaloId, 'Cần mấy người?', SLOT_OPTIONS, { prefix: 'slots' });
      await save({ slots }, 'j_emp');
      return ui.ask(zaloId, 'Hình thức làm việc?', C.EMPLOYMENT_SHOP, { prefix: 'emp' });
    }
    case 'j_slots_n': {
      const slots = parseInt(text, 10);
      if (!(slots > 0)) return sendText(zaloId, 'Anh/chị gõ số người giúp em nhé (ví dụ: 6).');
      await save({ slots }, 'j_emp');
      return ui.ask(zaloId, 'Hình thức làm việc?', C.EMPLOYMENT_SHOP, { prefix: 'emp' });
    }
    case 'j_emp': {
      const k = ui.parse(text, C.EMPLOYMENT_SHOP, { prefix: 'emp' });
      if (!k) return ui.ask(zaloId, 'Hình thức làm việc?', C.EMPLOYMENT_SHOP, { prefix: 'emp' });
      await save({ employment_type: k[0] }, 'j_shifts');
      return ui.ask(zaloId, 'Ca làm? (chọn nhiều)', C.SHIFTS, { multi: true });
    }
    case 'j_shifts': {
      const k = ui.parse(text, C.SHIFTS, { multi: true });
      if (!k) return ui.ask(zaloId, 'Ca làm? (chọn nhiều)', C.SHIFTS, { multi: true });
      await save({ shifts: k }, 'j_hours');
      return sendText(zaloId, 'Giờ làm cụ thể? (ví dụ: 10h–14h và 17h–22h)');
    }
    case 'j_hours': {
      if (C.isDiscriminatory(text)) {
        return sendText(zaloId, 'Phần giờ làm không được kèm yêu cầu về ngoại hình ạ. Anh/chị gõ lại giờ làm giúp em (ví dụ: 17h–23h).');
      }
      await save({ work_hours: text.trim() }, 'j_sal_unit');
      return ui.ask(zaloId, 'Lương tính theo?', C.SALARY_UNITS, { prefix: 'unit' });
    }
    case 'j_sal_unit': {
      const k = ui.parse(text, C.SALARY_UNITS, { prefix: 'unit' });
      if (!k) return ui.ask(zaloId, 'Lương tính theo?', C.SALARY_UNITS, { prefix: 'unit' });
      await save({ salary_unit: k[0] }, 'j_salary');
      return sendText(zaloId, salaryPrompt(k[0]));
    }
    case 'j_salary': {
      const r = C.parseSalaryRange(text, cur.salary_unit);
      if (!r) return sendText(zaloId, 'Em chưa đọc được mức lương 😅 ' + salaryPrompt(cur.salary_unit));
      await sendText(zaloId, `Ghi nhận: ${C.fmtSalary(r.min, r.max, cur.salary_unit)} ✓`);
      if (n > 1) {
        await save({ salary_min: r.min, salary_max: r.max }, 'j_same');
        return ui.ask(zaloId, 'Ngày nghỉ, quyền lợi và yêu cầu giống vị trí trước nhé?', SAME_AS_PREV, { prefix: 'same' });
      }
      await save({ salary_min: r.min, salary_max: r.max }, 'j_days_off');
      return askDetail(zaloId, 'j_days_off');
    }
    case 'j_same': {
      const k = ui.parse(text, SAME_AS_PREV, { prefix: 'same' });
      if (!k) return ui.ask(zaloId, 'Ngày nghỉ, quyền lợi và yêu cầu giống vị trí trước nhé?', SAME_AS_PREV, { prefix: 'same' });
      if (k[0] === 'same') {
        const prev = s.positions[s.positions.length - 1];
        const copy = {};
        for (const f of ['days_off', 'extra_income', 'benefits', 'experience_req', 'gender_pref', 'other_reqs', 'start_when']) copy[f] = prev[f];
        return finishPosition(zaloId, { ...s, cur: { ...cur, ...copy } });
      }
      await save({}, 'j_days_off');
      return askDetail(zaloId, 'j_days_off');
    }
    case 'j_days_off': {
      const k = ui.parse(text, C.DAYS_OFF, { prefix: 'off' });
      if (!k) return askDetail(zaloId, 'j_days_off');
      return nextDetail(zaloId, s, { days_off: k[0] });
    }
    case 'j_extra': {
      const k = ui.parse(text, C.EXTRA_INCOME, { multi: true, optional: true });
      if (!k) return askDetail(zaloId, 'j_extra');
      return nextDetail(zaloId, s, { extra_income: k });
    }
    case 'j_benefits': {
      const k = ui.parse(text, C.BENEFITS, { multi: true, optional: true });
      if (!k) return askDetail(zaloId, 'j_benefits');
      return nextDetail(zaloId, s, { benefits: k });
    }
    case 'j_exp': {
      const k = ui.parse(text, C.EXPERIENCE_REQ, { prefix: 'exp' });
      if (!k) return askDetail(zaloId, 'j_exp');
      return nextDetail(zaloId, s, { experience_req: k[0] });
    }
    case 'j_gender': {
      const k = ui.parse(text, C.GENDER_PREF, { prefix: 'gender' });
      if (!k) return askDetail(zaloId, 'j_gender');
      return nextDetail(zaloId, s, { gender_pref: k[0] });
    }
    case 'j_other': {
      if (C.isDiscriminatory(text)) {
        return sendText(zaloId,
          'Em chưa đăng được yêu cầu về ngoại hình, chiều cao ạ. Anh/chị có thể chọn "Ưu tiên nam/nữ" ở câu trước. Mọi ứng viên của Việc Nhà Hàng đều từ 18 tuổi.\n\nAnh/chị chọn lại yêu cầu khác giúp em (gõ số, hoặc "bỏ qua").');
      }
      const k = ui.parse(text, C.OTHER_REQS, { multi: true, optional: true });
      if (!k) return askDetail(zaloId, 'j_other');
      return nextDetail(zaloId, s, { other_reqs: k });
    }
    case 'j_start': {
      const k = ui.parse(text, C.START_WHEN_SHOP, { prefix: 'start' });
      if (!k) return askDetail(zaloId, 'j_start');
      return finishPosition(zaloId, { ...s, cur: { ...cur, start_when: k[0] } });
    }
    case 'j_more': {
      const k = ui.parse(text, MORE_POSITION, { prefix: 'pos' });
      if (!k) return ui.ask(zaloId, 'Quán còn tuyển vị trí nào khác không?', MORE_POSITION, { prefix: 'pos' });
      if (k[0] === 'more') { await updateSession(zaloId, { cur: {}, step: 'j_role' }); return askRole(zaloId, n); }
      return confirmJobPost(zaloId, s, shop);
    }
    case 'j_confirm': {
      const k = ui.parse(text, CONFIRM, { prefix: 'jp' });
      const t = C.normalize(text);
      if (k?.[0] === 'pay' || t.includes('thanh toan')) return payJobPost(zaloId, s, shop);
      if (k?.[0] === 'cancel' || t.includes('huy')) {
        await clearSession(zaloId);
        return sendText(zaloId, 'Đã huỷ tin. Anh/chị gõ "đăng tin" bất cứ lúc nào để bắt đầu lại nhé!');
      }
      return ui.ask(zaloId, 'Anh/chị bấm Thanh toán để kích hoạt tin, hoặc Huỷ.', CONFIRM, { prefix: 'jp' });
    }
    case 'j_wait_pay': {
      const t = C.normalize(text);
      if (t.includes('huy')) { await clearSession(zaloId); return sendText(zaloId, 'Đã huỷ thanh toán. Gõ "đăng tin" để đăng lại nhé!'); }
      if (s.order_url) return sendText(zaloId, `Tin sẽ kích hoạt ngay khi thanh toán xong. Link thanh toán:\n${s.order_url}`);
      return payJobPost(zaloId, s, shop);
    }
    default:
      logger.warn('Unknown step in shop_post_job', { zaloId, step: s.step });
      await clearSession(zaloId);
      return startJobPost(zaloId, shop);
  }
}

async function afterRole(zaloId, branches) {
  if (branches.length > 1) {
    await updateSession(zaloId, { step: 'j_branches' });
    const opts = branches.map((b, i) => ({ key: String(i), label: branchShort(b) }));
    return ui.ask(zaloId, 'Làm ở cơ sở nào? (chọn nhiều)', opts, { multi: true });
  }
  const s = await getSession(zaloId);
  await updateSession(zaloId, { cur: { ...s.cur, branches }, step: 'j_slots' });
  return ui.ask(zaloId, 'Cần mấy người?', SLOT_OPTIONS, { prefix: 'slots' });
}

function salaryPrompt(unit) {
  if (unit === 'hour') return 'Mức lương theo giờ? (gõ khoảng, ví dụ: 25–30k/h). Part-time ở Hà Nội thường 20–40k/giờ.';
  if (unit === 'shift') return 'Mức lương mỗi ca? (ví dụ: 200k/ca)';
  return 'Mức lương mỗi tháng? (gõ khoảng, ví dụ: 7–9tr). Phục vụ full-time ở Hà Nội thường 6,5–9 triệu + tip.';
}

function askDetail(zaloId, step) {
  switch (step) {
    case 'j_days_off': return ui.ask(zaloId, 'Ngày nghỉ?', C.DAYS_OFF, { prefix: 'off' });
    case 'j_extra':    return ui.ask(zaloId, 'Thu nhập thêm? (chọn nhiều)', C.EXTRA_INCOME, { multi: true, optional: true });
    case 'j_benefits': return ui.ask(zaloId, 'Quyền lợi cho nhân viên? (chọn nhiều — ứng viên rất hay lọc theo mục này)', C.BENEFITS, { multi: true, optional: true });
    case 'j_exp':      return ui.ask(zaloId, 'Yêu cầu kinh nghiệm?', C.EXPERIENCE_REQ, { prefix: 'exp' });
    case 'j_gender':   return ui.ask(zaloId, 'Ưu tiên giới tính? (dùng để ưu tiên khi xếp hồ sơ)', C.GENDER_PREF, { prefix: 'gender' });
    case 'j_other':    return ui.ask(zaloId, 'Yêu cầu khác? (chọn nhiều)', C.OTHER_REQS, { multi: true, optional: true });
    case 'j_start':    return ui.ask(zaloId, 'Quán cần người từ khi nào?', C.START_WHEN_SHOP, { prefix: 'start' });
  }
}

async function nextDetail(zaloId, s, patch) {
  const idx = DETAIL_STEPS.indexOf(s.step);
  const next = DETAIL_STEPS[idx + 1];
  await updateSession(zaloId, { cur: { ...s.cur, ...patch }, step: next });
  return askDetail(zaloId, next);
}

async function finishPosition(zaloId, s) {
  const positions = [...(s.positions || []), s.cur];
  await updateSession(zaloId, { positions, cur: {}, step: 'j_more' });
  return ui.ask(zaloId, `✅ Xong vị trí ${s.cur.role_label}.\n\nQuán còn tuyển vị trí nào khác không?`, MORE_POSITION, { prefix: 'pos' });
}

function describePosition(p, i) {
  const branchText = (p.branches || []).map(branchShort).join(' · ');
  const lines = [
    `${i + 1}️⃣ ${p.role_label} × ${p.slots} — ${C.labelOf(C.EMPLOYMENT_SHOP, p.employment_type)}`,
    `📍 ${branchText}`,
    `🕐 ${C.labelsOf(C.SHIFTS, p.shifts)}${p.work_hours ? ` (${p.work_hours})` : ''}, nghỉ ${C.labelOf(C.DAYS_OFF, p.days_off).toLowerCase()}`,
    `💰 ${C.fmtSalary(p.salary_min, p.salary_max, p.salary_unit)}${p.extra_income?.length ? ' + ' + C.labelsOf(C.EXTRA_INCOME, p.extra_income).toLowerCase() : ''}`,
  ];
  if (p.benefits?.length) lines.push(`🎁 ${C.labelsOf(C.BENEFITS, p.benefits)}`);
  const req = [C.labelOf(C.EXPERIENCE_REQ, p.experience_req), ...(p.other_reqs || []).map(k => C.labelOf(C.OTHER_REQS, k))];
  if (p.gender_pref && p.gender_pref !== 'none') req.push(C.labelOf(C.GENDER_PREF, p.gender_pref));
  lines.push(`📌 ${req.filter(Boolean).join(' · ')} · Cần người: ${C.labelOf(C.START_WHEN_SHOP, p.start_when).toLowerCase()}`);
  return lines.join('\n');
}

async function confirmJobPost(zaloId, s, shop) {
  const positions = s.positions || [];
  const total = positions.length * PRICES.post_job;
  await updateSession(zaloId, { step: 'j_confirm' });
  await sendText(zaloId,
    `📋 Xác nhận tin đăng — ${shop.name}\n` +
    `Liên hệ: ${shop.contact_name || ''}${shop.contact_phone ? ' · ' + shop.contact_phone : ''}\n\n` +
    positions.map(describePosition).join('\n\n') +
    `\n\nPhí: ${positions.length} vị trí × ${fmtVnd(PRICES.post_job)} = ${fmtVnd(total)}`);
  return ui.ask(zaloId, `Thanh toán ${fmtVnd(total)} để kích hoạt tin?`, CONFIRM, { prefix: 'jp' });
}

// Lưu các vị trí (chưa kích hoạt) rồi tạo đơn ZaloPay cho cả tin
async function payJobPost(zaloId, s, shop) {
  const groupId = s.post_group_id || crypto.randomUUID();
  try {
    if (!s.post_group_id) {
      const rows = (s.positions || []).map(p => ({
        shop_id: shop.id, post_group_id: groupId,
        role: p.role, role_label: p.role_label, branches: p.branches, slots: p.slots,
        employment_type: p.employment_type, shifts: p.shifts, shift: (p.shifts || []).join(','),
        work_hours: p.work_hours, days_off: p.days_off,
        salary_unit: p.salary_unit, salary_min: p.salary_min, salary_max: p.salary_max,
        extra_income: p.extra_income || [], benefits: p.benefits || [],
        experience_req: p.experience_req,
        min_experience_months: (C.EXPERIENCE_REQ.find(e => e.key === p.experience_req) || {}).months || 0,
        gender_pref: p.gender_pref || 'none', other_reqs: p.other_reqs || [], start_when: p.start_when,
        requirements: C.labelsOf(C.OTHER_REQS, p.other_reqs) || null,
        status: 'pending_payment', payment_status: 'pending',
      }));
      const { error } = await supabase.from('job_posts').insert(rows);
      if (error) throw error;
      await updateSession(zaloId, { post_group_id: groupId });
    }
    const { initiateJobPostPayment } = require('./shop-payment');
    const order = await initiateJobPostPayment(zaloId, shop.id, groupId, (s.positions || []).length);
    if (order) await updateSession(zaloId, { step: 'j_wait_pay', order_url: order.order_url });
  } catch (err) {
    logger.error('Failed to save job post', { zaloId, error: err.message });
    await sendText(zaloId, 'Có lỗi khi lưu tin 😕 Anh/chị gõ "thanh toán" để thử lại giúp em nhé!');
  }
}

// ============================================================
// Lệnh của quán đã có hồ sơ
// ============================================================
async function handleShopCommands(zaloId, text, shop) {
  const t = C.normalize(text);
  if (t.includes('dang tin') || t.includes('tuyen') || t.includes('tim nhan vien') || t === 'cmd_post_job' || t === 'start') {
    return startJobPost(zaloId, shop);
  }
  if (t.includes('xem tin') || t.includes('tin dang') || t === 'cmd_view_posts') {
    return showShopJobPosts(zaloId, shop.id);
  }
  if (t.includes('huy') || t === 'cancel') {
    await clearSession(zaloId);
    return sendText(zaloId, 'Đã huỷ. Anh/chị gõ "đăng tin" bất cứ lúc nào để bắt đầu lại nhé!');
  }
  if (await require('./match-flow').resendPendingForShop(zaloId, shop)) return;
  return sendButtons(zaloId, `Chào anh/chị, ${shop.name} cần em hỗ trợ gì ạ?`, [
    { title: '📝 Đăng tin tuyển dụng mới', payload: 'cmd_post_job' },
    { title: '📋 Xem tin đang tuyển',      payload: 'cmd_view_posts' },
  ]);
}

async function showShopJobPosts(zaloId, shopId) {
  const { data: posts } = await supabase
    .from('job_posts')
    .select('id, role, role_label, slots, salary_min, salary_max, salary_unit, status, expires_at')
    .eq('shop_id', shopId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(10);

  if (!posts || posts.length === 0) {
    return sendText(zaloId, 'Quán chưa có tin tuyển dụng nào đang hiển thị.\n\nGõ "đăng tin" để đăng tin mới!');
  }
  const lines = posts.map((p, i) =>
    `${i + 1}. ${p.role_label || C.roleLabel(p.role)} × ${p.slots || 1} — ${C.fmtSalary(p.salary_min, p.salary_max, p.salary_unit || 'month')}` +
    (p.expires_at ? ` (đến ${new Date(p.expires_at).toLocaleDateString('vi-VN')})` : '')).join('\n');
  return sendText(zaloId, `📋 Vị trí đang tuyển (${posts.length}):\n\n${lines}\n\nGõ "đăng tin" để thêm tin mới!`);
}

function fmtVnd(v) { return v.toLocaleString('vi-VN') + 'đ'; }

module.exports = { handleShopMessage, getShopByZaloId, describePosition, shopBranches };
