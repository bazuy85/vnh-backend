-- ============================================================
-- Việc Nhà Hàng — phiên hội thoại bền, vị trí ứng viên, điểm uy tín, hết hạn
-- (đã chạy trên Supabase project viec-nha-hang). Chạy lại nhiều lần vẫn an toàn.
-- ============================================================

-- Phiên hội thoại (thay cho bộ nhớ RAM, không mất khi bot khởi động lại)
CREATE TABLE IF NOT EXISTS bot_sessions (
  zalo_id    TEXT PRIMARY KEY,
  data       JSONB NOT NULL DEFAULT '{}',
  expires_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bot_sessions_expires ON bot_sessions (expires_at);
ALTER TABLE bot_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access" ON bot_sessions;
CREATE POLICY "Service role full access" ON bot_sessions FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Vị trí ứng viên gửi qua Zalo
ALTER TABLE users ADD COLUMN IF NOT EXISTS lat NUMERIC;
ALTER TABLE users ADD COLUMN IF NOT EXISTS lng NUMERIC;

-- Lịch sử điểm uy tín (mỗi sự kiện tính 1 lần)
CREATE TABLE IF NOT EXISTS trust_events (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_type TEXT NOT NULL CHECK (subject_type IN ('user', 'shop')),
  subject_id   TEXT NOT NULL,
  delta        INTEGER NOT NULL,
  reason       TEXT NOT NULL,
  ref_id       TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (subject_type, subject_id, reason, ref_id)
);
ALTER TABLE trust_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access" ON trust_events;
CREATE POLICY "Service role full access" ON trust_events FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Lời mời / thẻ hồ sơ hết hạn sau 48 giờ
ALTER TABLE matches DROP CONSTRAINT IF EXISTS matches_status_check;
ALTER TABLE matches ADD CONSTRAINT matches_status_check CHECK (status IN
  ('pending','sent','viewed','accepted','rejected','notified','interested','declined','interviewed','unlocked','expired'));

-- Mẫu ZNS mới của luồng v5
ALTER TABLE zns_logs DROP CONSTRAINT IF EXISTS zns_logs_template_name_check;
