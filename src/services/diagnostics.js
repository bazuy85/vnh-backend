// ============================================================
// Kiểm tra cấu hình lúc khởi động (chỉ ghi log, không ghi giá trị bí mật):
// - ZaloPay đang chạy thử (sandbox) hay thật
// - Các biến tuỳ chọn đã có chưa (Goong, Claude, webhook secret, mẫu ZNS)
// - Danh sách mẫu ZNS của OA và tham số từng mẫu (gọi API ZNS)
// ============================================================
const axios = require('axios');
const logger = require('../utils/logger');
const { getAccessToken } = require('./zalo');
const { TEMPLATE_ENV, templateFor } = require('./notify');

function configReport() {
  const ep = process.env.ZALOPAY_ENDPOINT || 'https://sb-openapi.zalopay.vn/v2';
  const set = k => (process.env[k] ? 'set' : 'missing');
  logger.info('Config check', {
    zalopay_mode: /sb-openapi|sandbox/i.test(ep) ? 'SANDBOX (thử nghiệm, không thu tiền thật)' : 'production',
    zalopay_app_id_is_demo: (process.env.ZALOPAY_APP_ID || '2553') === '2553',
    goong: set('GOONG_API_KEY'), google_maps: set('GOOGLE_MAPS_API_KEY'),
    claude: process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY ? 'set' : 'missing',
    webhook_secret: set('ZALO_WEBHOOK_SECRET'),
    zns_templates: Object.fromEntries(Object.entries(TEMPLATE_ENV).map(([kind, k]) => [kind, templateFor(kind) || 'chưa có mẫu duyệt'])),
  });
}

async function znsTemplateReport() {
  try {
    const token = await getAccessToken();
    const { data } = await axios.get('https://business.openapi.zalo.me/template/all', {
      params: { offset: 0, limit: 100 }, headers: { access_token: token }, timeout: 10000,
    });
    if (data.error && data.error !== 0) { logger.warn('ZNS template list error', { error: data.error, message: data.message }); return; }
    const list = data.data || [];
    logger.info('ZNS templates', { count: list.length });
    for (const t of list) {
      let params = null;
      try {
        const { data: info } = await axios.get('https://business.openapi.zalo.me/template/info/v2', {
          params: { template_id: t.templateId }, headers: { access_token: token }, timeout: 10000,
        });
        params = (info.data?.listParams || []).map(p => `${p.name}:${p.type}${p.require ? '*' : ''}(${p.maxLength ?? ''})`);
      } catch (e) { params = ['(không đọc được: ' + e.message + ')']; }
      logger.info('ZNS template', { id: t.templateId, name: t.templateName, status: t.status, quality: t.templateQuality, params });
    }
  } catch (err) {
    logger.warn('ZNS template check failed', { error: err.message });
  }
}

function runStartupDiagnostics() {
  configReport();
  setTimeout(() => znsTemplateReport(), 5000);
}

module.exports = { runStartupDiagnostics, znsTemplateReport };
