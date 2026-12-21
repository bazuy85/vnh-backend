-- ============================================================
-- Việc Nhà Hàng — cập nhật database cho luồng chatbot v5
-- (tin nhiều vị trí, hồ sơ ứng viên 11 câu, phỏng vấn AI theo tin,
--  mở liên lạc 20.000đ, hỏi kết quả sau 2 ngày)
--
-- Chạy 1 lần trong Supabase → SQL Editor TRƯỚC khi deploy code mới.
-- Chỉ THÊM bảng/cột, không xoá hay đổi dữ liệu cũ. Chạy lại nhiều lần vẫn an toàn.
-- ============================================================

-- ---------- Hồ sơ quán ----------
ALTER TABLE shops ADD COLUMN IF NOT EXISTS branches      JSONB NOT NULL DEFAULT '[]'; -- [{address, district}]
ALTER TABLE shops ADD COLUMN IF NOT EXISTS contact_name  TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS contact_phone TEXT;
ALTER TABLE shops ADD COLUMN IF NOT EXISTS trust_score   INTEGER NOT NULL DEFAULT 100;

-- ---------- Tin tuyển (mỗi dòng = 1 vị trí; các vị trí cùng tin chung post_group_id) ----------
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS post_group_id   UUID;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS role_label      TEXT;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS branches        JSONB NOT NULL DEFAULT '[]';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS slots           INTEGER NOT NULL DEFAULT 1;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS employment_type TEXT;      -- full_time | part_time | both | seasonal
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS shifts          TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS work_hours      TEXT;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS days_off        TEXT;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS salary_unit     TEXT;      -- hour | month | shift
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS extra_income    TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS benefits        TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS experience_req  TEXT;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS min_experience_months INTEGER;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS gender_pref     TEXT;      -- none | male | female (chỉ ưu tiên)
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS other_reqs      TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS start_when      TEXT;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS payment_trans_id TEXT;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS payment_status  TEXT;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS payment_zp_id   TEXT;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS activated_at    TIMESTAMPTZ;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS expires_at      TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_job_posts_group  ON job_posts (post_group_id);
CREATE INDEX IF NOT EXISTS idx_job_posts_status ON job_posts (status);

-- ---------- Hồ sơ ứng viên ----------
ALTER TABLE users ADD COLUMN IF NOT EXISTS desired_roles     TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS employment_type   TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS districts         TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS district          TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS ward              TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS max_distance_km   INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS min_salary        INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS salary_unit       TEXT;      -- month | hour
ALTER TABLE users ADD COLUMN IF NOT EXISTS experience_months INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender            TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS birth_year        INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS available_from    TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone             TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS trust_score       INTEGER NOT NULL DEFAULT 100;

-- ---------- Ghép ứng viên ↔ tin ----------
CREATE TABLE IF NOT EXISTS matches (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         TEXT NOT NULL,
  job_post_id     UUID NOT NULL,
  score           INTEGER NOT NULL DEFAULT 0,
  score_breakdown JSONB,
  status          TEXT NOT NULL DEFAULT 'pending',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, job_post_id)
);
-- status: notified → interested | declined → interviewed → unlocked | rejected
ALTER TABLE matches ADD COLUMN IF NOT EXISTS score_breakdown JSONB;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS distance_km   NUMERIC;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS interview     JSONB NOT NULL DEFAULT '{}';
ALTER TABLE matches ADD COLUMN IF NOT EXISTS reject_reason TEXT;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS notified_at   TIMESTAMPTZ;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS updated_at    TIMESTAMPTZ;

-- ---------- Mở liên lạc (20.000đ/lần) + hỏi kết quả sau 2 ngày ----------
CREATE TABLE IF NOT EXISTS unlock_transactions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id     UUID,
  user_id     TEXT,
  trans_id    TEXT,
  amount      INTEGER,
  status      TEXT NOT NULL DEFAULT 'pending',
  zp_trans_id TEXT,
  paid_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE unlock_transactions ADD COLUMN IF NOT EXISTS match_id           UUID;
ALTER TABLE unlock_transactions ADD COLUMN IF NOT EXISTS followup_due       TIMESTAMPTZ;
ALTER TABLE unlock_transactions ADD COLUMN IF NOT EXISTS shop_followup_sent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE unlock_transactions ADD COLUMN IF NOT EXISTS user_followup_sent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE unlock_transactions ADD COLUMN IF NOT EXISTS shop_result        TEXT;  -- hired | not_hired | not_contacted
ALTER TABLE unlock_transactions ADD COLUMN IF NOT EXISTS user_result        TEXT;  -- hired | not_hired
CREATE INDEX IF NOT EXISTS idx_unlock_followup ON unlock_transactions (status, followup_due);

-- ---------- Nới các ràng buộc cũ cho giá trị mới của v5 ----------
-- (bảng cũ chỉ nhận trạng thái/loại hình của bản đầu; giữ cả giá trị cũ)
ALTER TABLE job_posts DROP CONSTRAINT IF EXISTS job_posts_status_check;
ALTER TABLE job_posts ADD CONSTRAINT job_posts_status_check CHECK (status IN
  ('open','filled','closed','paused','pending_payment','active','expired','cancelled'));
ALTER TABLE job_posts DROP CONSTRAINT IF EXISTS job_posts_shift_check;  -- shift giờ lưu nhiều ca, vd "gay,toi"

ALTER TABLE matches DROP CONSTRAINT IF EXISTS matches_status_check;
ALTER TABLE matches ADD CONSTRAINT matches_status_check CHECK (status IN
  ('pending','sent','viewed','accepted','rejected','notified','interested','declined','interviewed','unlocked'));

ALTER TABLE shops DROP CONSTRAINT IF EXISTS shops_type_check;
ALTER TABLE shops ADD CONSTRAINT shops_type_check CHECK (type IN
  ('restaurant','cafe','bar','fastfood','other','nhau','quan_an','lau_nuong','buffet'));

-- Dịch vụ chỉ ở Hà Nội
ALTER TABLE users ALTER COLUMN city SET DEFAULT 'Hà Nội';
ALTER TABLE shops ALTER COLUMN city SET DEFAULT 'Hà Nội';
