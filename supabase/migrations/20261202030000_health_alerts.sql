-- Đếm ẩn danh người dùng rơi vào mức Báo động sau khi soi ưu đãi (dòng trên trang /ops).
-- Không có user_id: cột nguoi là HMAC-SHA256 của user_id với khóa bí mật của server, chỉ để đếm số người khác nhau.
create table if not exists public.health_alerts (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  nguoi text not null check (char_length(nguoi) = 32),
  so_thang smallint not null check (so_thang between 1 and 6),
  thang_dau smallint not null check (thang_dau between 1 and 6)
);

create index if not exists health_alerts_created_at_idx on public.health_alerts (created_at desc);

-- RLS bật, không policy: app không đọc/ghi trực tiếp; chỉ server (service_role).
alter table public.health_alerts enable row level security;
revoke all on public.health_alerts from anon, authenticated;
grant select, insert on public.health_alerts to service_role;
