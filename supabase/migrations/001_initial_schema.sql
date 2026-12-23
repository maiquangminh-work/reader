-- ============================================================================
-- Personal Hub (Home) — 2-User Secure Schema with Fail-Closed RLS
-- Timezone default: Asia/Ho_Chi_Minh | Currency default: VND
-- Default visibility: 'shared' (with per-item 'private' toggle)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Hard Allowlist of strictly 2 authorized users
create table if not exists public.allowed_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  created_at timestamptz not null default now()
);

alter table public.allowed_users enable row level security;
alter table public.allowed_users force row level security;

-- Helper functions (SECURITY DEFINER with locked search_path)
create or replace function public.is_allowed_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.allowed_users au
    where au.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_mfa_verified()
returns boolean
language sql
stable
as $$
  select coalesce((select auth.jwt() ->> 'aal') = 'aal2', false);
$$;

-- Hard limit: prevent more than 2 rows in allowed_users
create or replace function public.enforce_max_two_users()
returns trigger
language plpgsql
as $$
begin
  if (select count(*) from public.allowed_users) >= 2 then
    raise exception 'Hệ thống chỉ cho phép tối đa 2 người dùng.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_max_two_users on public.allowed_users;
create trigger trg_enforce_max_two_users
before insert on public.allowed_users
for each row execute function public.enforce_max_two_users();

drop policy if exists allowed_users_select on public.allowed_users;
create policy allowed_users_select on public.allowed_users
  for select using (public.is_allowed_user());

-- Updated-at trigger helper
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Tasks & Goals
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  visibility text not null default 'shared' check (visibility in ('private', 'shared')),
  title text not null,
  description text,
  target_date date,
  progress numeric(5,2) not null default 0 check (progress >= 0 and progress <= 100),
  status text not null default 'active' check (status in ('active', 'completed', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  visibility text not null default 'shared' check (visibility in ('private', 'shared')),
  goal_id uuid references public.goals(id) on delete set null,
  title text not null,
  notes text,
  status text not null default 'todo' check (status in ('inbox', 'todo', 'in_progress', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  due_at timestamptz,
  tags text[] not null default '{}',
  recurrence_rule text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- 3. Calendar Events
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  visibility text not null default 'shared' check (visibility in ('private', 'shared')),
  task_id uuid references public.tasks(id) on delete set null,
  title text not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  color text not null default 'rose',
  recurrence_rule text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- 4. Habits & Health Logs
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  visibility text not null default 'shared' check (visibility in ('private', 'shared')),
  title text not null,
  target_per_week int not null default 7 check (target_per_week between 1 and 7),
  color text not null default 'rose',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  visibility text not null default 'shared' check (visibility in ('private', 'shared')),
  habit_id uuid not null references public.habits(id) on delete cascade,
  log_date date not null,
  completed boolean not null default true,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, owner_id, log_date)
);

create table if not exists public.health_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  visibility text not null default 'private' check (visibility in ('private', 'shared')),
  log_date date not null,
  water_ml int check (water_ml >= 0),
  sleep_hours numeric(4,2) check (sleep_hours >= 0 and sleep_hours <= 24),
  workout_minutes int check (workout_minutes >= 0),
  weight_kg numeric(5,2) check (weight_kg > 0 and weight_kg < 500),
  mood smallint check (mood between 1 and 5),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, log_date)
);

-- 5. Personal Finance & Shared Fund (VND)
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  visibility text not null default 'private' check (visibility in ('private', 'shared')),
  name text not null,
  kind text not null default 'bank' check (kind in ('cash', 'bank', 'credit', 'savings', 'shared_fund')),
  currency text not null default 'VND',
  initial_balance numeric(16,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  visibility text not null default 'shared' check (visibility in ('private', 'shared')),
  wallet_id uuid not null references public.wallets(id) on delete cascade,
  target_wallet_id uuid references public.wallets(id) on delete set null,
  kind text not null check (kind in ('income', 'expense', 'transfer')),
  amount numeric(16,2) not null check (amount > 0),
  category text not null,
  merchant text,
  note text,
  occurred_at timestamptz not null default now(),
  receipt_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  visibility text not null default 'shared' check (visibility in ('private', 'shared')),
  category text not null,
  month_key text not null, -- e.g. '2026-12'
  limit_amount numeric(16,2) not null check (limit_amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (owner_id, visibility, category, month_key)
);

-- 6. DocLens Documents & Marks
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  visibility text not null default 'shared' check (visibility in ('private', 'shared')),
  file_name text not null,
  extension text not null,
  file_size bigint not null default 0,
  storage_path text,
  reading_status text not null default 'reading' check (reading_status in ('unread', 'reading', 'done')),
  word_count int not null default 0,
  parsed_json jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.doc_marks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  visibility text not null default 'shared' check (visibility in ('private', 'shared')),
  document_id uuid not null references public.documents(id) on delete cascade,
  mark_type text not null check (mark_type in ('frame', 'inline')),
  block_id text not null,
  selected_text text,
  style text,
  color text not null default 'yellow',
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- 7. Append-only Security Audit Log
create table if not exists public.security_audit_logs (
  id bigserial primary key,
  user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.security_audit_logs enable row level security;
alter table public.security_audit_logs force row level security;

drop policy if exists audit_select on public.security_audit_logs;
create policy audit_select on public.security_audit_logs
  for select using (public.is_allowed_user());

drop policy if exists audit_insert on public.security_audit_logs;
create policy audit_insert on public.security_audit_logs
  for insert with check (public.is_allowed_user() and user_id = (select auth.uid()));
-- No UPDATE / DELETE policies => append-only!

-- 8. Apply standard Fail-Closed RLS policies + updated_at triggers
do $$
declare
  tbl text;
  tables text[] := array[
    'goals',
    'tasks',
    'calendar_events',
    'habits',
    'habit_logs',
    'health_logs',
    'wallets',
    'transactions',
    'budgets',
    'documents',
    'doc_marks'
  ];
begin
  foreach tbl in array tables loop
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('alter table public.%I force row level security;', tbl);

    execute format('drop policy if exists %I_select on public.%I;', tbl, tbl);
    execute format('drop policy if exists %I_insert on public.%I;', tbl, tbl);
    execute format('drop policy if exists %I_update on public.%I;', tbl, tbl);
    execute format('drop policy if exists %I_delete on public.%I;', tbl, tbl);

    execute format(
      'create policy %I_select on public.%I for select using (public.is_allowed_user() and (owner_id = (select auth.uid()) or visibility = ''shared''));',
      tbl, tbl
    );
    execute format(
      'create policy %I_insert on public.%I for insert with check (public.is_allowed_user() and owner_id = (select auth.uid()));',
      tbl, tbl
    );
    execute format(
      'create policy %I_update on public.%I for update using (public.is_allowed_user() and (owner_id = (select auth.uid()) or visibility = ''shared'')) with check (public.is_allowed_user() and (owner_id = (select auth.uid()) or visibility = ''shared''));',
      tbl, tbl
    );
    execute format(
      'create policy %I_delete on public.%I for delete using (public.is_allowed_user() and owner_id = (select auth.uid()));',
      tbl, tbl
    );

    execute format('drop trigger if exists trg_%I_updated_at on public.%I;', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.touch_updated_at();',
      tbl, tbl
    );
  end loop;
end $$;

-- 9. Private Storage Bucket for PDFs, Docs & Receipts
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'personal-files',
  'personal-files',
  false,
  52428800,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'text/plain',
    'text/markdown',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
on conflict (id) do update set public = false;

drop policy if exists pf_select on storage.objects;
create policy pf_select on storage.objects
  for select using (
    bucket_id = 'personal-files'
    and public.is_allowed_user()
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (storage.foldername(name))[1] = 'shared'
    )
  );

drop policy if exists pf_insert on storage.objects;
create policy pf_insert on storage.objects
  for insert with check (
    bucket_id = 'personal-files'
    and public.is_allowed_user()
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (storage.foldername(name))[1] = 'shared'
    )
  );

drop policy if exists pf_delete on storage.objects;
create policy pf_delete on storage.objects
  for delete using (
    bucket_id = 'personal-files'
    and public.is_allowed_user()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
