-- Đếm lượt gọi API công khai /api/v1/scan để giới hạn số lần mỗi phút (các hàm Vercel không chung bộ nhớ).
-- Không lưu key: cột key_hash là SHA-256 rút gọn của key. Không lưu nội dung gửi lên.
create table if not exists public.api_calls (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  key_hash text not null check (char_length(key_hash) = 32)
);

create index if not exists api_calls_key_time_idx on public.api_calls (key_hash, created_at desc);

-- RLS bật, không policy: app không đọc/ghi; chỉ server (service_role), được xóa dòng cũ hơn 1 ngày.
alter table public.api_calls enable row level security;
revoke all on public.api_calls from anon, authenticated;
grant select, insert, delete on public.api_calls to service_role;
