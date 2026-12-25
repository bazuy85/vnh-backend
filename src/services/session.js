// ============================================================
// Session management — trạng thái hội thoại của từng người dùng
// Thứ tự ưu tiên: Redis (nếu có REDIS_URL) → bảng bot_sessions trên Supabase.
// Bộ nhớ RAM chỉ là bộ đệm, nên bot khởi động lại không làm mất phiên đang khai dở.
// ============================================================
const logger = require('../utils/logger');
const supabase = require('../db/supabase');

const TTL = 60 * 60 * 24; // 24 giờ (giây)
const KEY = (zaloId) => `session:${zaloId}`;

const cache = new Map(); // zaloId -> { data, exp }
let redisClient = null;
let redisTried = false;

async function getRedis() {
  if (redisClient || redisTried) return redisClient;
  redisTried = true;
  if (!process.env.REDIS_URL) return null;
  try {
    const { createClient } = require('redis');
    redisClient = createClient({ url: process.env.REDIS_URL });
    redisClient.on('error', (err) => logger.error('Redis error', { err: err.message }));
    await redisClient.connect();
    logger.info('Redis connected');
  } catch (err) {
    logger.warn('Redis unavailable, using Supabase sessions', { error: err.message });
    redisClient = null;
  }
  return redisClient;
}

function fromCache(zaloId) {
  const hit = cache.get(zaloId);
  if (!hit) return undefined;
  if (hit.exp < Date.now()) { cache.delete(zaloId); return null; }
  return hit.data;
}

async function getSession(zaloId) {
  const cached = fromCache(zaloId);
  if (cached !== undefined) return cached;

  const redis = await getRedis();
  if (redis) {
    const raw = await redis.get(KEY(zaloId));
    return raw ? JSON.parse(raw) : null;
  }
  try {
    const { data, error } = await supabase.from('bot_sessions')
      .select('data, expires_at').eq('zalo_id', String(zaloId)).maybeSingle();
    if (error) throw error;
    if (!data || new Date(data.expires_at).getTime() < Date.now()) return null;
    cache.set(zaloId, { data: data.data, exp: new Date(data.expires_at).getTime() });
    return data.data;
  } catch (err) {
    logger.error('Session read failed', { zaloId, error: err.message });
    return null;
  }
}

async function setSession(zaloId, data) {
  const session = { ...data, updatedAt: Date.now() };
  const exp = Date.now() + TTL * 1000;
  cache.set(zaloId, { data: session, exp });

  const redis = await getRedis();
  if (redis) {
    await redis.setEx(KEY(zaloId), TTL, JSON.stringify(session));
    return session;
  }
  const { error } = await supabase.from('bot_sessions').upsert({
    zalo_id: String(zaloId), data: session,
    expires_at: new Date(exp).toISOString(), updated_at: new Date().toISOString(),
  }, { onConflict: 'zalo_id' });
  if (error) logger.error('Session write failed', { zaloId, error: error.message });
  return session;
}

async function clearSession(zaloId) {
  cache.delete(zaloId);
  const redis = await getRedis();
  if (redis) { await redis.del(KEY(zaloId)); return; }
  const { error } = await supabase.from('bot_sessions').delete().eq('zalo_id', String(zaloId));
  if (error) logger.error('Session clear failed', { zaloId, error: error.message });
}

async function updateSession(zaloId, patch) {
  const current = await getSession(zaloId) || {};
  return setSession(zaloId, { ...current, ...patch });
}

module.exports = { getSession, setSession, clearSession, updateSession };
