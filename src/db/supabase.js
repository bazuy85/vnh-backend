const { createClient } = require('@supabase/supabase-js');

let _supabase = null;

// Bot chạy phía server nên dùng secret key (service_role): các bảng đã bật RLS
// và chỉ cho service_role đọc/ghi. Publishable/anon key chỉ còn làm dự phòng.
function getClient() {
  if (!_supabase) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
      || process.env.SUPABASE_SECRET_KEY
      || process.env.SUPABASE_ANON_KEY;
    if (!url || !key) {
      throw new Error('SUPABASE_URL hoac SUPABASE_SERVICE_ROLE_KEY chua duoc cau hinh');
    }
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_SECRET_KEY) {
      console.warn('[supabase] Dang dung anon/publishable key: RLS se chan ghi du lieu. Hay dat SUPABASE_SERVICE_ROLE_KEY.');
    }
    _supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return _supabase;
}

module.exports = new Proxy({}, {
  get(_, prop) {
    return getClient()[prop];
  }
});
