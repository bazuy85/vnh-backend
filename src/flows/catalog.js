// ============================================================
// Danh mục option dùng chung cho chủ quán và ứng viên (theo đặc tả v5)
// Hai phía phải chọn từ cùng một danh mục thì mới ghép được.
// ============================================================

const ROLES = [
  { key: 'phuc_vu',  label: 'Phục vụ bàn',          group: 'phuc_vu' },
  { key: 'order',    label: 'Order',                group: 'phuc_vu' },
  { key: 'ban_hang', label: 'Bán hàng',             group: 'phuc_vu' },
  { key: 'thu_ngan', label: 'Thu ngân',             group: 'thu_ngan' },
  { key: 'pha_che',  label: 'Pha chế / Barista',    group: 'bar' },
  { key: 'phu_bep',  label: 'Phụ bếp / sơ chế',     group: 'bep' },
  { key: 'bep',      label: 'Bếp chính',            group: 'bep' },
  { key: 'rua_bat',  label: 'Rửa bát',              group: 'ho_tro' },
  { key: 'tap_vu',   label: 'Tạp vụ',               group: 'ho_tro' },
  { key: 'quan_ly',  label: 'Quản lý / Trưởng ca',  group: 'quan_ly' },
];
const ANY_ROLE = 'any';

const SHOP_TYPES = [
  { key: 'restaurant', label: 'Nhà hàng' },
  { key: 'nhau',       label: 'Quán nhậu / bia' },
  { key: 'cafe',       label: 'Cafe / trà sữa' },
  { key: 'quan_an',    label: 'Quán ăn (cơm, phở, bún, bánh mì…)' },
  { key: 'lau_nuong',  label: 'Lẩu / nướng / BBQ' },
  { key: 'buffet',     label: 'Buffet' },
  { key: 'bar',        label: 'Bar / lounge' },
  { key: 'other',      label: 'Khác' },
];

const EMPLOYMENT_SHOP = [
  { key: 'full_time', label: 'Full-time' },
  { key: 'part_time', label: 'Part-time' },
  { key: 'both',      label: 'Cả hai' },
  { key: 'seasonal',  label: 'Thời vụ / theo ca' },
];
const EMPLOYMENT_USER = [
  { key: 'full_time', label: 'Full-time' },
  { key: 'part_time', label: 'Part-time' },
  { key: 'seasonal',  label: 'Thời vụ / theo ca' },
  { key: 'both',      label: 'Cái nào cũng được' },
];

// Ca chuẩn, khung giờ quy ước để ghép
const SHIFTS = [
  { key: 'sang',  label: 'Sáng 6–12h' },
  { key: 'trua',  label: 'Trưa 10–14h' },
  { key: 'chieu', label: 'Chiều 13–18h' },
  { key: 'toi',   label: 'Tối 17–23h' },
  { key: 'dem',   label: 'Đêm / đến hết khách' },
  { key: 'gay',   label: 'Ca gãy' },
  { key: 'xoay',  label: 'Xoay ca' },
];
const USER_SHIFTS = SHIFTS.map(s =>
  s.key === 'gay' ? { key: 'gay', label: 'Làm được ca gãy' } :
  s.key === 'xoay' ? { key: 'xoay', label: 'Xoay ca được' } : s);

const DAYS_OFF = [
  { key: '1_tuan',     label: '1 ngày/tuần' },
  { key: '2_thang',    label: '2 ngày/tháng' },
  { key: '3_4_thang',  label: '3–4 ngày/tháng' },
  { key: 'luan_phien', label: 'Nghỉ luân phiên' },
  { key: 'khac',       label: 'Khác' },
];

const SALARY_UNITS = [
  { key: 'hour',  label: 'Theo giờ' },
  { key: 'month', label: 'Theo tháng' },
  { key: 'shift', label: 'Theo ca / ngày' },
];

const EXTRA_INCOME = [
  { key: 'tip',          label: 'Tip' },
  { key: 'service',      label: 'Service charge' },
  { key: 'kpi',          label: 'Thưởng doanh thu / KPI' },
  { key: 'dat_ban',      label: '% đặt bàn' },
  { key: 'phu_cap',      label: 'Phụ cấp ca gãy / ca đêm' },
  { key: 'chuyen_can',   label: 'Thưởng chuyên cần' },
];

const BENEFITS = [
  { key: 'bao_an',     label: 'Bao ăn ca' },
  { key: 'bao_o',      label: 'Bao ở' },
  { key: 'gui_xe',     label: 'Gửi xe' },
  { key: 'dong_phuc',  label: 'Đồng phục' },
  { key: 'bhxh',       label: 'BHXH' },
  { key: 'luong_13',   label: 'Lương tháng 13' },
  { key: 'thuong_tet', label: 'Thưởng lễ Tết' },
  { key: 'tet_x2',     label: 'Lễ Tết x2–x3' },
  { key: 'dao_tao',    label: 'Có đào tạo' },
  { key: 'luong_som',  label: 'Nhận lương sau ca / tuần' },
];

const EXPERIENCE_REQ = [
  { key: 'none',   label: 'Không cần (có đào tạo)', months: 0 },
  { key: 'prefer', label: 'Ưu tiên có',             months: 0 },
  { key: '6m',     label: 'Từ 6 tháng',             months: 6 },
  { key: '1y',     label: 'Từ 1 năm',               months: 12 },
  { key: '2y',     label: 'Từ 2 năm',               months: 24 },
];
const EXPERIENCE_USER = [
  { key: '0',   label: 'Chưa có',      months: 0 },
  { key: '3',   label: 'Dưới 6 tháng', months: 3 },
  { key: '9',   label: '6–12 tháng',   months: 9 },
  { key: '18',  label: '1–2 năm',      months: 18 },
  { key: '30',  label: 'Trên 2 năm',   months: 30 },
];

const GENDER_PREF = [
  { key: 'none',   label: 'Không yêu cầu' },
  { key: 'male',   label: 'Ưu tiên nam' },
  { key: 'female', label: 'Ưu tiên nữ' },
];
const GENDER_USER = [
  { key: 'male',   label: 'Nam' },
  { key: 'female', label: 'Nữ' },
  { key: 'none',   label: 'Không muốn nói' },
];

const OTHER_REQS = [
  { key: 'le_tet',     label: 'Làm được lễ Tết' },
  { key: 'cuoi_tuan',  label: 'Làm cuối tuần' },
  { key: 'sinh_vien',  label: 'Nhận sinh viên' },
  { key: 'di_lam_ngay', label: 'Đi làm ngay' },
];

const START_WHEN_SHOP = [
  { key: 'now',       label: 'Ngay' },
  { key: 'this_week', label: 'Trong tuần' },
  { key: 'before_tet', label: 'Trước Tết' },
  { key: 'date',      label: 'Ngày cụ thể' },
];
const START_WHEN_USER = [
  { key: 'now',       label: 'Ngay' },
  { key: 'this_week', label: 'Trong tuần' },
  { key: 'next_week', label: 'Tuần sau' },
  { key: 'after_tet', label: 'Sau Tết' },
];

const DISTANCES = [
  { key: '3',   label: 'Dưới 3km',      km: 3 },
  { key: '5',   label: '3–5km',         km: 5 },
  { key: '10',  label: '5–10km',        km: 10 },
  { key: '999', label: 'Đâu cũng được', km: 999 },
];

const SALARY_USER_MONTH = [
  { key: '0',  label: 'Dưới 6tr',  min: 0 },
  { key: '6',  label: '6–7tr',     min: 6_000_000 },
  { key: '7',  label: '7–8tr',     min: 7_000_000 },
  { key: '8',  label: '8–10tr',    min: 8_000_000 },
  { key: '10', label: '10–15tr',   min: 10_000_000 },
  { key: '15', label: 'Trên 15tr', min: 15_000_000 },
  { key: 'tt', label: 'Thoả thuận', min: 0 },
];
const SALARY_USER_HOUR = [
  { key: '20', label: '20–25k/h',  min: 20_000 },
  { key: '25', label: '25–30k/h',  min: 25_000 },
  { key: '30', label: '30–35k/h',  min: 30_000 },
  { key: '35', label: 'Trên 35k/h', min: 35_000 },
];

// ------------------------------------------------------------
// Hà Nội — quận/huyện theo tên gọi TRƯỚC sáp nhập, toạ độ gần đúng (tâm quận)
// ------------------------------------------------------------
const HN_DISTRICTS = [
  { key: 'hoan kiem',    label: 'Hoàn Kiếm',    lat: 21.0285, lng: 105.8542, urban: true },
  { key: 'ba dinh',      label: 'Ba Đình',      lat: 21.0358, lng: 105.8306, urban: true },
  { key: 'dong da',      label: 'Đống Đa',      lat: 21.0180, lng: 105.8300, urban: true },
  { key: 'hai ba trung', label: 'Hai Bà Trưng', lat: 21.0090, lng: 105.8570, urban: true },
  { key: 'hoang mai',    label: 'Hoàng Mai',    lat: 20.9800, lng: 105.8600, urban: true },
  { key: 'thanh xuan',   label: 'Thanh Xuân',   lat: 20.9950, lng: 105.8100, urban: true },
  { key: 'cau giay',     label: 'Cầu Giấy',     lat: 21.0317, lng: 105.7978, urban: true },
  { key: 'tay ho',       label: 'Tây Hồ',       lat: 21.0712, lng: 105.8220, urban: true },
  { key: 'long bien',    label: 'Long Biên',    lat: 21.0469, lng: 105.8900, urban: true },
  { key: 'nam tu liem',  label: 'Nam Từ Liêm',  lat: 21.0100, lng: 105.7650, urban: true },
  { key: 'bac tu liem',  label: 'Bắc Từ Liêm',  lat: 21.0700, lng: 105.7700, urban: true },
  { key: 'ha dong',      label: 'Hà Đông',      lat: 20.9600, lng: 105.7700, urban: true },
  { key: 'thanh tri',    label: 'Thanh Trì',    lat: 20.9420, lng: 105.8450 },
  { key: 'gia lam',      label: 'Gia Lâm',      lat: 21.0200, lng: 105.9300 },
  { key: 'dong anh',     label: 'Đông Anh',     lat: 21.1500, lng: 105.8500 },
  { key: 'soc son',      label: 'Sóc Sơn',      lat: 21.2560, lng: 105.8480 },
  { key: 'me linh',      label: 'Mê Linh',      lat: 21.1800, lng: 105.7200 },
  { key: 'hoai duc',     label: 'Hoài Đức',     lat: 21.0250, lng: 105.7000 },
  { key: 'dan phuong',   label: 'Đan Phượng',   lat: 21.0870, lng: 105.6700 },
  { key: 'son tay',      label: 'Sơn Tây',      lat: 21.1380, lng: 105.5050 },
  { key: 'thuong tin',   label: 'Thường Tín',   lat: 20.8700, lng: 105.8600 },
  { key: 'thanh oai',    label: 'Thanh Oai',    lat: 20.8600, lng: 105.7700 },
  { key: 'chuong my',    label: 'Chương Mỹ',    lat: 20.8800, lng: 105.6500 },
  { key: 'quoc oai',     label: 'Quốc Oai',     lat: 20.9900, lng: 105.6400 },
  { key: 'thach that',   label: 'Thạch Thất',   lat: 21.0300, lng: 105.5700 },
  { key: 'phuc tho',     label: 'Phúc Thọ',     lat: 21.1000, lng: 105.5700 },
  { key: 'ba vi',        label: 'Ba Vì',        lat: 21.2000, lng: 105.4200 },
  { key: 'my duc',       label: 'Mỹ Đức',       lat: 20.6900, lng: 105.7300 },
  { key: 'ung hoa',      label: 'Ứng Hòa',      lat: 20.7300, lng: 105.7800 },
  { key: 'phu xuyen',    label: 'Phú Xuyên',    lat: 20.7300, lng: 105.9100 },
];

// Dấu hiệu địa chỉ ngoài Hà Nội
const OUTSIDE_HN = ['ho chi minh', 'hcm', 'sai gon', 'saigon', 'da nang', 'hai phong', 'can tho',
  'binh duong', 'dong nai', 'quan 1', 'quan 3', 'quan 7', 'go vap', 'binh thanh', 'thu duc', 'tan binh', 'phu nhuan'];

// Việc ngoài F&B, bot từ chối lịch sự
const NON_FNB = ['massage', 'spa', 'karaoke', 'tiep vien', 'livestream', 'xuong may', 'cong nhan',
  'ke toan', 'nhan su', 'thu mua', 'ban si', 'sale bat dong san', 'bat dong san', 'tiep thi qua dien thoai'];
// Yêu cầu ngoại hình, bot không đăng
const APPEARANCE = ['ngoai hinh', 'ua nhin', 'xinh', 'dep trai', 'chieu cao', 'cao 1m', 'cao tu', 'can nang'];

function normalize(text) {
  return String(text || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
}

function findDistrict(text) {
  const t = ' ' + normalize(text).replace(/[.,;]/g, ' ') + ' ';
  return HN_DISTRICTS.find(d => t.includes(' ' + d.key + ' ')) || null;
}
function findDistricts(text) {
  const t = ' ' + normalize(text).replace(/[.,;]/g, ' ') + ' ';
  return HN_DISTRICTS.filter(d => t.includes(' ' + d.key + ' '));
}
function districtByKey(key) { return HN_DISTRICTS.find(d => d.key === key) || null; }
function isOutsideHanoi(text) {
  const t = normalize(text);
  if (findDistrict(t)) return false;
  return OUTSIDE_HN.some(k => t.includes(k));
}
function isNonFnb(text) { const t = normalize(text); return NON_FNB.some(k => t.includes(k)); }
function mentionsAppearance(text) { const t = normalize(text); return APPEARANCE.some(k => t.includes(k)); }
// Yêu cầu phân biệt đối xử khi tuyển dụng (giới tính, tuổi, ngoại hình) — Bộ luật Lao động cấm
const DISCRIMINATION = [
  'chi tuyen nam', 'chi tuyen nu', 'chi nhan nam', 'chi nhan nu', 'uu tien nam', 'uu tien nu',
  'tuyen nam', 'tuyen nu', 'nam gioi', 'nu gioi', 'nu tu', 'nam tu', 'nu duoi', 'nam duoi',
  'duoi 25 tuoi', 'duoi 30 tuoi', 'duoi 35 tuoi', 'khong qua 25', 'khong qua 30', 'khong qua 35',
  'tuoi tu', 'do tuoi', 'gioi han tuoi', 'tren 18 duoi', 'khong tuyen nguoi', 'khong nhan nguoi',
];
function isDiscriminatory(text) {
  const t = ' ' + normalize(text).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' ';
  if (/ (nam|nu) $/.test(t) && t.trim().split(' ').length <= 5) return true; // "Phục vụ nữ"
  return mentionsAppearance(text) || DISCRIMINATION.some(k => t.includes(' ' + k + ' ') || t.includes(' ' + k));
}

// "88 tan mai, phuong tan mai" → "Tân Mai" (chỉ lấy phần sau "phường/p.")
function findWard(text) {
  const m = String(text || '').match(/(?:phường|phuong|p\.)\s*([^,\n]+)/i);
  return m ? m[1].trim() : null;
}

// ------------------------------------------------------------
// Lương: "7-8tr", "7–9 triệu", "25-30k/h", "28k", "200k/ca", "8 triệu"
// Trả { min, max } tính bằng đồng
// ------------------------------------------------------------
function parseMoney(numStr, unitHint, defaultUnit) {
  let n = parseFloat(String(numStr).replace(',', '.'));
  if (isNaN(n)) return null;
  const u = normalize(unitHint || '');
  if (/^(tr|trieu|m)/.test(u)) return Math.round(n * 1_000_000);
  if (/^(k|nghin|ngan)/.test(u)) return Math.round(n * 1_000);
  if (n >= 1000) return Math.round(n); // đã ghi đầy đủ số đồng
  if (defaultUnit === 'month') return Math.round(n * 1_000_000);
  return Math.round(n * 1_000); // theo giờ / theo ca: mặc định nghìn đồng
}
function parseSalaryRange(text, salaryUnit) {
  const t = normalize(text).replace(/(\d)\.(\d{3})/g, '$1$2');
  const re = /(\d+(?:[.,]\d+)?)\s*(tr|trieu|k|nghin|ngan|m)?/g;
  const found = [];
  let m;
  while ((m = re.exec(t)) && found.length < 2) found.push({ n: m[1], u: m[2] || '' });
  if (!found.length) return null;
  const unit2 = found[1]?.u || found[0].u;
  const min = parseMoney(found[0].n, found[0].u || unit2, salaryUnit);
  const max = found[1] ? parseMoney(found[1].n, found[1].u || found[0].u, salaryUnit) : min;
  if (!min) return null;
  return { min: Math.min(min, max), max: Math.max(min, max) };
}

function fmtMoney(v) {
  if (v >= 1_000_000) return (v / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' triệu';
  if (v >= 1_000) return Math.round(v / 1_000) + 'k';
  return v + 'đ';
}
function fmtSalary(min, max, unit) {
  const suffix = unit === 'hour' ? '/giờ' : unit === 'shift' ? '/ca' : '/tháng';
  let range = fmtMoney(min);
  if (max && max !== min) {
    const a = fmtMoney(min), b = fmtMoney(max);
    // "7 triệu–8 triệu" → "7–8 triệu"; "25k–30k" → "25–30k"
    const sa = a.match(/^([\d.,]+)\s?(triệu|k)$/), sb = b.match(/^([\d.,]+)\s?(triệu|k)$/);
    range = sa && sb && sa[2] === sb[2] ? `${sa[1]}–${sb[1]}${sa[2] === 'k' ? 'k' : ' triệu'}` : `${a}–${b}`;
  }
  return range + suffix;
}

// Quy đổi về lương tháng để so sánh (8 giờ/ca, 26 công/tháng)
function toMonthly(amount, unit) {
  if (!amount) return 0;
  if (unit === 'hour') return amount * 8 * 26;
  if (unit === 'shift') return amount * 26;
  return amount;
}

function parsePhone(text) {
  const digits = String(text || '').replace(/[^\d+]/g, '').replace(/^\+84/, '0').replace(/^84(?=\d{9}$)/, '0');
  return /^0(3|5|7|8|9)\d{8}$/.test(digits) ? digits : null;
}

function labelOf(list, key) { return (list.find(o => o.key === key) || {}).label || key || ''; }
function labelsOf(list, keys) { return (keys || []).map(k => labelOf(list, k)).filter(Boolean).join(', '); }
function roleLabel(key) { return key === ANY_ROLE ? 'Việc gì cũng được' : labelOf(ROLES, key); }

module.exports = {
  ROLES, ANY_ROLE, SHOP_TYPES, EMPLOYMENT_SHOP, EMPLOYMENT_USER, SHIFTS, USER_SHIFTS, DAYS_OFF,
  SALARY_UNITS, EXTRA_INCOME, BENEFITS, EXPERIENCE_REQ, EXPERIENCE_USER, GENDER_PREF, GENDER_USER,
  OTHER_REQS, START_WHEN_SHOP, START_WHEN_USER, DISTANCES, SALARY_USER_MONTH, SALARY_USER_HOUR,
  HN_DISTRICTS, normalize, findDistrict, findDistricts, districtByKey, isOutsideHanoi, isNonFnb,
  mentionsAppearance, isDiscriminatory, findWard, parseSalaryRange, fmtMoney, fmtSalary, toMonthly, parsePhone,
  labelOf, labelsOf, roleLabel,
};
