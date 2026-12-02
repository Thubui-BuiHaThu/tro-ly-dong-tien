-- MeMe FinGuard: 4 bảng theo plan, mỗi dòng thuộc về một người dùng (kể cả phiên ẩn danh).
-- Chạy một lần trong Supabase > SQL Editor (hoặc `supabase db push`).
-- Row Level Security: mỗi người chỉ đọc và ghi được dòng của chính mình.

create table if not exists public.cashflows (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('income', 'fixed', 'living', 'one_off')),
  name text not null,
  amount bigint not null,
  start_month int not null default 1 check (start_month >= 1),
  end_month int check (end_month is null or end_month >= start_month),
  created_at timestamptz not null default now()
);

create table if not exists public.debts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  monthly_payment bigint not null check (monthly_payment > 0),
  months_left int not null check (months_left > 0),
  due_day int check (due_day between 1 and 31),
  created_at timestamptz not null default now()
);

create table if not exists public.plans (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal text not null,
  target_amount bigint not null check (target_amount > 0),
  -- Số tiền để dành từng tháng, phần tử 0 là tháng 1 (T1).
  monthly_saving jsonb not null default '[]'::jsonb,
  buy_month int check (buy_month >= 1),
  -- Ngày đầu của T1, để đổi số tháng ra ngày thật.
  start_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.reminders (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id bigint references public.plans (id) on delete cascade,
  title text not null,
  due_date date not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['cashflows', 'debts', 'plans', 'reminders'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create index if not exists %I on public.%I (user_id)', t || '_user_id_idx', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
