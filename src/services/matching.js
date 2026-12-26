// ============================================================
// VIỆC NHÀ HÀNG — Ghép ứng viên ↔ vị trí tuyển (theo đặc tả v5)
//
// Điều kiện cứng (không khớp thì không giới thiệu):
//   vị trí · hình thức · ca (ca gãy chỉ khớp người "làm được ca gãy")
//   · khoảng cách ≤ "đi xa tối đa" · lương (nới 10%, quy đổi giờ ↔ tháng)
// Cộng điểm (tối đa 100):
//   khoảng cách 30 · lương 20 · kinh nghiệm 20 · ngày đi làm 10
//   · ca khớp 10 · hồ sơ đầy đủ 5 · uy tín 5 (không chấm theo giới tính)
// Ứng viên 15–17 tuổi: không ghép quán bar, không ghép ca đêm
// ============================================================
const supabase = require('../db/supabase');
const logger = require('../utils/logger');
const C = require('../flows/catalog');

const MIN_SCORE = 50;
const CANDIDATES_PER_JOB = 5;

const geo = require('./geo');
const trust = require('./trust');

function jobBranches(job) {
  return Array.isArray(job.branches) && job.branches.length
    ? job.branches
    : (Array.isArray(job.shops?.branches) && job.shops.branches.length ? job.shops.branches : [{ district: job.shops?.district }]);
}
function distanceKm(user, job) {
  return geo.distanceBetween(geo.userPoints(user), geo.branchPoints(jobBranches(job)));
}

function roleMatches(user, job) {
  const roles = user.desired_roles || [];
  if (roles.includes(C.ANY_ROLE)) return job.role !== 'quan_ly';
  return roles.includes(job.role);
}
function employmentMatches(user, job) {
  const u = user.employment_type, j = job.employment_type;
  if (!u || !j || u === 'both' || j === 'both') return true;
  return u === j;
}
function shiftOverlap(user, job) {
  const us = user.available_shifts || [];
  return (job.shifts || []).filter(s => us.includes(s));
}
function salaryOk(user, job) {
  if (!user.min_salary) return true;
  const jobMax = job.salary_max || job.salary_min;
  if (!jobMax) return true;
  if ((user.salary_unit || 'month') === (job.salary_unit || 'month')) return jobMax >= user.min_salary * 0.9;
  return C.toMonthly(jobMax, job.salary_unit) >= C.toMonthly(user.min_salary, user.salary_unit) * 0.9;
}

function isMinor(user) {
  return user.birth_year ? new Date().getFullYear() - user.birth_year < 18 : false;
}

function evaluate(user, job) {
  if (!roleMatches(user, job)) return null;
  if (!employmentMatches(user, job)) return null;
  const minor = isMinor(user);
  if (minor && job.shops?.type === 'bar') return null;
  const shifts = shiftOverlap(user, job).filter(s => !(minor && s === 'dem'));
  if (job.shifts?.length && !shifts.length) return null;
  const km = distanceKm(user, job);
  if (km != null && user.max_distance_km && km > user.max_distance_km) return null;
  if (!salaryOk(user, job)) return null;

  const b = {};
  b.distance = km == null ? 15 : Math.max(0, Math.round(30 - km * 3));
  if (user.min_salary && job.salary_max) {
    const ratio = C.toMonthly(job.salary_max, job.salary_unit) / Math.max(1, C.toMonthly(user.min_salary, user.salary_unit || 'month'));
    b.salary = Math.round(Math.min(20, Math.max(0, ratio * 16)));
  } else b.salary = 12;
  const need = job.min_experience_months || 0, has = user.experience_months || 0;
  b.experience = has >= need ? (job.experience_req === 'prefer' && has === 0 ? 14 : 20) : Math.round(20 * has / Math.max(need, 1));
  const order = ['now', 'this_week', 'next_week', 'after_tet'];
  const jobNeed = { now: 0, this_week: 1, before_tet: 2, date: 2 }[job.start_when] ?? 1;
  b.start = order.indexOf(user.available_from) <= jobNeed ? 10 : 4;
  b.shift = job.shifts?.length ? Math.round(10 * shifts.length / job.shifts.length) : 6;
  b.profile = 5; // trước đây là điểm ưu tiên giới tính, nay mọi ứng viên như nhau
  b.trust = Math.round(5 * Math.min(100, user.trust_score ?? 100) / 100);
  const total = Object.values(b).reduce((a, v) => a + v, 0);
  return { score: Math.min(100, total), breakdown: b, distance_km: km };
}

async function activeCandidates() {
  const { data, error } = await supabase
    .from('users').select('*')
    .eq('role', 'candidate').eq('onboarding_completed', true).neq('status', 'inactive');
  if (error) { logger.error('Load candidates failed', { error: error.message }); return []; }
  return (data || []).filter(u => !trust.isRestricted(u));
}
async function activeJobs(filter) {
  let q = supabase.from('job_posts').select('*, shops(id, name, type, address, district, branches, zalo_id, contact_name, contact_phone, trust_score)').eq('status', 'active');
  if (filter?.ids) q = q.in('id', filter.ids);
  const { data, error } = await q;
  if (error) { logger.error('Load jobs failed', { error: error.message }); return []; }
  const now = Date.now();
  return (data || []).filter(j => (!j.expires_at || new Date(j.expires_at).getTime() > now) && !trust.isRestricted(j.shops));
}
async function existingMatchKeys(jobIds) {
  const { data } = await supabase.from('matches').select('user_id, job_post_id').in('job_post_id', jobIds);
  return new Set((data || []).map(m => `${m.user_id}|${m.job_post_id}`));
}

async function createMatch(user, job, ev) {
  const { data, error } = await supabase.from('matches').upsert({
    user_id: user.id, job_post_id: job.id, shop_id: job.shop_id, score: ev.score, score_breakdown: ev.breakdown,
    distance_km: ev.distance_km, status: 'notified', notified_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,job_post_id' }).select().single();
  if (error) { logger.error('Create match failed', { error: error.message }); return null; }
  return data;
}

// Sau khi tin được kích hoạt: tìm ứng viên cho từng vị trí và mời họ
async function matchNewJobs(jobIds) {
  const jobs = await activeJobs({ ids: jobIds });
  if (!jobs.length) return 0;
  const users = await activeCandidates();
  const seen = await existingMatchKeys(jobs.map(j => j.id));
  const { inviteCandidate } = require('../flows/match-flow');
  let sent = 0;
  for (const job of jobs) {
    const ranked = users
      .filter(u => !seen.has(`${u.id}|${job.id}`))
      .map(u => ({ u, ev: evaluate(u, job) }))
      .filter(x => x.ev && x.ev.score >= MIN_SCORE)
      .sort((a, b) => b.ev.score - a.ev.score)
      .slice(0, CANDIDATES_PER_JOB);
    for (const { u, ev } of ranked) {
      const match = await createMatch(u, job, ev);
      if (match) { await inviteCandidate(u, job, match); sent++; }
    }
  }
  logger.info('Matched new jobs', { jobIds, invitations: sent });
  return sent;
}

// Sau khi ứng viên tạo/sửa hồ sơ hoặc chưa được nhận: mời vào vị trí phù hợp nhất
async function matchCandidate(userId) {
  const { data: user } = await supabase.from('users').select('*').eq('id', userId).single();
  if (!user || trust.isRestricted(user)) return null;
  const jobs = await activeJobs();
  if (!jobs.length) return null;
  const seen = await existingMatchKeys(jobs.map(j => j.id));
  const best = jobs
    .filter(j => !seen.has(`${user.id}|${j.id}`))
    .map(j => ({ j, ev: evaluate(user, j) }))
    .filter(x => x.ev && x.ev.score >= MIN_SCORE)
    .sort((a, b) => b.ev.score - a.ev.score)[0];
  if (!best) return null;
  const match = await createMatch(user, best.j, best.ev);
  if (!match) return null;
  const { inviteCandidate } = require('../flows/match-flow');
  await inviteCandidate(user, best.j, match);
  return match;
}

module.exports = { evaluate, distanceKm, matchNewJobs, matchCandidate, haversineKm: geo.haversineKm };
