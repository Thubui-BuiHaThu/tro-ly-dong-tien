-- Chi tiêu sinh hoạt thật theo ngày: mỗi người một dòng mỗi ngày (tổng tiền đã tiêu trong ngày).
-- Chạy một lần trong Supabase > SQL Editor (hoặc `supabase db push`).
-- Row Level Security: mỗi người chỉ đọc và ghi được dòng của chính mình; xóa tài khoản thì xóa theo.
create table if not exists public.daily_spending (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  amount bigint not null check (amount >= 0 and amount <= 1000000000),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, day)
);

alter table public.daily_spending enable row level security;
drop policy if exists "own rows" on public.daily_spending;
create policy "own rows" on public.daily_spending for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.daily_spending to authenticated;
