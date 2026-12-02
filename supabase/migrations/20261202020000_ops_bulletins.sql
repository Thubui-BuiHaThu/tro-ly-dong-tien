-- Bản tin "AI tóm tắt xu hướng" đã tạo cho trang /ops; tạo mới tối đa mỗi 10 phút (kiểm tra ở api/ops).
create table if not exists public.ops_bulletins (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  lines text[] not null check (array_length(lines, 1) = 5),
  facts jsonb not null
);

create index if not exists ops_bulletins_created_at_idx on public.ops_bulletins (created_at desc);

-- Giống scam_reports: RLS bật, không policy, app không đọc/ghi trực tiếp; chỉ server (service_role).
alter table public.ops_bulletins enable row level security;
revoke all on public.ops_bulletins from anon, authenticated;
grant select, insert on public.ops_bulletins to service_role;
