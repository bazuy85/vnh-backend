// ============================================================
// Vị trí & khoảng cách
// - Ứng viên gửi vị trí Zalo → webhook đổi thành tin "loc:<lat>,<lng>"
// - Địa chỉ quán → toạ độ qua Goong (GOONG_API_KEY) hoặc Google (GOOGLE_MAPS_API_KEY)
// - Không có toạ độ thì dùng tâm quận (catalog.HN_DISTRICTS)
// ============================================================
const axios = require('axios');
const logger = require('../utils/logger');
const C = require('../flows/catalog');

const ROAD_FACTOR = 1.3; // đường đi thực tế ≈ 1,3 × đường chim bay trong nội đô

function haversineKm(a, b) {
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function inHanoi(lat, lng) {
  return lat >= 20.53 && lat <= 21.40 && lng >= 105.28 && lng <= 106.03;
}

function nearestDistrict(lat, lng) {
  let best = null, bestD = Infinity;
  for (const d of C.HN_DISTRICTS) {
    const km = haversineKm({ lat, lng }, d);
    if (km < bestD) { bestD = km; best = d; }
  }
  return best;
}

// "loc:21.0,105.8" → { lat, lng }
function parseLoc(text) {
  const m = String(text || '').match(/^loc:\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = parseFloat(m[1]), lng = parseFloat(m[2]);
  return isFinite(lat) && isFinite(lng) ? { lat, lng } : null;
}

// Lấy toạ độ từ sự kiện user_send_location của Zalo OA
function coordsFromEvent(event) {
  const atts = event?.message?.attachments || [];
  for (const a of atts) {
    const c = a?.payload?.coordinates || a?.payload;
    const lat = parseFloat(c?.latitude ?? c?.lat);
    const lng = parseFloat(c?.longitude ?? c?.lng ?? c?.long);
    if (isFinite(lat) && isFinite(lng)) return { lat, lng };
  }
  return null;
}

function geocodeAvailable() {
  return !!(process.env.GOONG_API_KEY || process.env.GOOGLE_MAPS_API_KEY);
}

async function geocode(address) {
  const q = /hà nội|ha noi/i.test(address) ? address : `${address}, Hà Nội`;
  try {
    if (process.env.GOONG_API_KEY) {
      const { data } = await axios.get('https://rsapi.goong.io/geocode', {
        params: { address: q, api_key: process.env.GOONG_API_KEY }, timeout: 5000,
      });
      const loc = data?.results?.[0]?.geometry?.location;
      if (loc && inHanoi(loc.lat, loc.lng)) return { lat: loc.lat, lng: loc.lng };
    } else if (process.env.GOOGLE_MAPS_API_KEY) {
      const { data } = await axios.get('https://maps.googleapis.com/maps/api/geocode/json', {
        params: { address: q, region: 'vn', key: process.env.GOOGLE_MAPS_API_KEY }, timeout: 5000,
      });
      const loc = data?.results?.[0]?.geometry?.location;
      if (loc && inHanoi(loc.lat, loc.lng)) return { lat: loc.lat, lng: loc.lng };
    }
  } catch (err) {
    logger.warn('Geocode failed', { address: q, error: err.message });
  }
  return null;
}

// Điểm của ứng viên: toạ độ thật nếu có, nếu không thì tâm các quận đã chọn
function userPoints(user) {
  if (isFinite(parseFloat(user.lat)) && isFinite(parseFloat(user.lng))) {
    return [{ lat: parseFloat(user.lat), lng: parseFloat(user.lng), precise: true, key: user.district }];
  }
  const keys = (user.districts && user.districts.length) ? user.districts : [user.district].filter(Boolean);
  return keys.map(C.districtByKey).filter(Boolean).map(d => ({ lat: d.lat, lng: d.lng, key: d.key }));
}
function branchPoints(branches) {
  return (branches || []).map(b => {
    if (isFinite(parseFloat(b.lat)) && isFinite(parseFloat(b.lng))) {
      return { lat: parseFloat(b.lat), lng: parseFloat(b.lng), precise: true, key: b.district };
    }
    const d = C.districtByKey(b.district);
    return d ? { lat: d.lat, lng: d.lng, key: d.key } : null;
  }).filter(Boolean);
}

// Khoảng cách gần nhất (km, ước lượng đường đi) giữa ứng viên và các cơ sở
function distanceBetween(up, jp) {
  if (!up.length || !jp.length) return null;
  let best = Infinity;
  for (const u of up) for (const j of jp) {
    const km = (!u.precise || !j.precise) && u.key && u.key === j.key
      ? 1.5 // cùng quận nhưng thiếu toạ độ thật
      : haversineKm(u, j) * ROAD_FACTOR;
    best = Math.min(best, km);
  }
  return Math.max(0.1, Math.round(best * 10) / 10);
}

// Làm tròn toạ độ ~1 km: đủ để tính quãng đường, không lộ vị trí nhà chính xác
const coarse = v => Math.round(parseFloat(v) * 100) / 100;

module.exports = {
  coarse,
  haversineKm, inHanoi, nearestDistrict, parseLoc, coordsFromEvent,
  geocode, geocodeAvailable, userPoints, branchPoints, distanceBetween,
};
