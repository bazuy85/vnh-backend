-- 26/12/2026: pháp lý — lưu sự đồng ý, báo cáo tin, chỉ lưu vị trí gần đúng
alter table public.users add column if not exists consent_at timestamptz, add column if not exists consent_version text;
alter table public.shops add column if not exists consent_at timestamptz, add column if not exists consent_version text;
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  job_post_id uuid references public.job_posts(id) on delete set null,
  reporter_zalo_id text not null,
  reason text,
  created_at timestamptz not null default now()
);
create index if not exists content_reports_job_idx on public.content_reports(job_post_id);
alter table public.content_reports enable row level security;
update public.users set lat = round(lat, 2), lng = round(lng, 2) where lat is not null or lng is not null;
