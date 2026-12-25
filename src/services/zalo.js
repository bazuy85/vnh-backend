// Zalo OA API - gui tin nhan cho user
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');
const ZALO_API_BASE = 'https://openapi.zalo.me/v3.0/oa';
// Zalo xoay vong refresh token: moi lan refresh thanh cong token cu bi huy.
// Token moi duoc luu o day (Railway Volume mount tai /data) de khong bi mat khi restart.
const TOKEN_FILE = process.env.ZALO_TOKEN_FILE || '/data/zalo_refresh_token.json';
let accessToken = null;
let tokenExpiry = 0;
function loadRefreshToken() {
try {
const saved = JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8'));
// Neu bien moi truong ZALO_REFRESH_TOKEN da bi doi tay thi uu tien gia tri do
if (saved && saved.token && saved.env === process.env.ZALO_REFRESH_TOKEN) return saved.token;
} catch (e) {}
return process.env.ZALO_REFRESH_TOKEN;
}
function saveRefreshToken(token) {
try {
fs.mkdirSync(path.dirname(TOKEN_FILE), { recursive: true });
fs.writeFileSync(TOKEN_FILE, JSON.stringify({ env: process.env.ZALO_REFRESH_TOKEN, token }), { mode: 0o600 });
logger.info('Saved rotated Zalo refresh token', { file: TOKEN_FILE });
} catch (e) {
logger.error('CANNOT save rotated Zalo refresh token - add a Railway Volume mounted at /data', { error: e.message });
}
}
async function getAccessToken() {
if (accessToken && Date.now() < tokenExpiry) return accessToken;
try {
const res = await axios.post('https://oauth.zaloapp.com/v4/oa/access_token', null, {
params: { app_id: process.env.ZALO_APP_ID, grant_type: 'refresh_token', refresh_token: loadRefreshToken() },
headers: { secret_key: process.env.ZALO_APP_SECRET }
});
// Zalo tra HTTP 200 ngay ca khi loi - PHAI kiem tra body
if (res.data.error && res.data.error !== 0) {
throw new Error('Zalo token error ' + res.data.error + ': ' + (res.data.error_description || res.data.error_name || res.data.message));
}
if (!res.data.access_token) throw new Error('Zalo did not return access_token');
if (res.data.refresh_token) saveRefreshToken(res.data.refresh_token);
accessToken = res.data.access_token;
const expiresIn = parseInt(res.data.expires_in, 10) || 3600;
tokenExpiry = Date.now() + (expiresIn - 60) * 1000;
logger.info('Zalo access token refreshed', { expiresIn });
return accessToken;
} catch (err) {
logger.error('Failed to get Zalo access token', { error: err.message });
accessToken = null;
tokenExpiry = 0;
throw err;
}
}
async function sendText(zaloUserId, text) {
try {
const token = await getAccessToken();
const res = await axios.post(ZALO_API_BASE + '/message/cs', { recipient: { user_id: zaloUserId }, message: { text } }, { headers: { access_token: token } });
if (res.data.error !== 0) throw new Error('Zalo API error ' + res.data.error + ': ' + res.data.message);
logger.info('Text sent OK', { zaloUserId, msgId: res.data.data && res.data.data.message_id, preview: text.substring(0, 50) });
} catch (err) {
logger.error('Failed to send text message', { zaloUserId, error: err.message });
throw err;
}
}
async function sendButtons(zaloUserId, text, buttons) {
try {
const token = await getAccessToken();
const elements = buttons.map(btn => ({ title: btn.title, image_url: btn.imageUrl || '', subtitle: btn.subtitle || '', default_action: { type: 'oa.query.show', payload: btn.payload }, buttons: [{ title: btn.title, type: 'oa.query.show', payload: btn.payload }] }));
const res = await axios.post(ZALO_API_BASE + '/message/cs', { recipient: { user_id: zaloUserId }, message: { attachment: { type: 'template', payload: { template_type: 'list', elements } } } }, { headers: { access_token: token } });
if (res.data.error !== 0) throw new Error('Zalo template error ' + res.data.error + ': ' + res.data.message);
logger.info('Buttons sent OK', { zaloUserId, buttonCount: buttons.length });
} catch (err) {
logger.warn('Button template failed, falling back to text', { zaloUserId, error: err.message });
const fallback = text + '\n\n' + buttons.map((b, i) => (i + 1) + '. ' + b.title).join('\n') + '\n\n(Nhan so hoac ten de chon)';
await sendText(zaloUserId, fallback);
}
}
async function sendZNS(zaloPhone, templateId, templateData) {
try {
const token = await getAccessToken();
const res = await axios.post('https://business.openapi.zalo.me/message/template', { phone: zaloPhone, template_id: templateId, template_data: templateData, tracking_id: 'vnh_' + Date.now() }, { headers: { access_token: token } });
// Zalo tra HTTP 200 ca khi loi - phai kiem tra body
if (res.data && res.data.error && res.data.error !== 0) throw new Error('ZNS error ' + res.data.error + ': ' + res.data.message);
logger.info('ZNS sent', { phone: zaloPhone, templateId });
return res.data;
} catch (err) {
logger.error('ZNS send failed', { phone: zaloPhone, templateId, error: err.message });
throw err;
}
}
module.exports = { sendText, sendButtons, sendZNS, getAccessToken };
