-- Báo cáo lừa đảo người dùng đồng ý chia sẻ ẩn danh cho đội chống gian lận.
-- Không có user_id, không có ảnh; nội dung đã xóa số điện thoại, số tài khoản, tên người, link chỉ còn tên miền.
create table if not exists public.scam_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  scam_type text not null check (scam_type in ('lua_otp', 'phi_truoc', 'link_gia', 'lai_an', 'khac')),
  signals text[] not null default '{}',
  risk_level text not null check (risk_level in ('cao', 'trung_binh', 'thap')),
  risk_score smallint not null check (risk_score between 0 and 20),
  est_yearly_rate numeric check (est_yearly_rate is null or (est_yearly_rate >= 0 and est_yearly_rate < 100)),
  channel text not null check (channel in ('sms', 'zalo', 'web', 'san', 'khac')),
  redacted_text text not null check (char_length(redacted_text) between 1 and 2000),
  domains text[] not null default '{}',
  is_demo boolean not null default false
);

create index if not exists scam_reports_created_at_idx on public.scam_reports (created_at desc);

-- Row Level Security bật và KHÔNG có policy nào: app (anon, authenticated) không đọc, không ghi trực tiếp được.
-- Chỉ server (secret key, vai trò service_role) đọc/ghi qua api/scam-report và api/ops.
alter table public.scam_reports enable row level security;
revoke all on public.scam_reports from anon, authenticated;
grant select, insert, delete on public.scam_reports to service_role;
