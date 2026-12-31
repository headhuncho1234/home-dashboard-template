-- Home dashboard: everything the dashboard stores, in a new Supabase project of your own.
-- Paste all of this into Supabase > SQL Editor > New query, then press Run. Safe to run twice.
-- Row level security is on with no policies: only the server's secret key can read or write.

-- Raw Health Auto Export deliveries (the daily sync from your iPhone).
create table if not exists public.health_exports (
  id bigint generated always as identity primary key,
  received_at timestamptz not null default now(),
  payload jsonb not null
);
create index if not exists health_exports_received_at_idx on public.health_exports (received_at desc);
alter table public.health_exports enable row level security;

-- One row per day: sleep, steps, heart rate, weight, HRV, VO2 max.
create table if not exists public.health_daily (
  day date primary key,
  sleep_hours numeric,
  deep_hours numeric,
  rem_hours numeric,
  steps integer,
  active_kcal integer,
  resting_hr numeric,
  avg_hr numeric,
  weight_lb numeric,
  hrv_ms numeric,
  vo2max numeric,
  walk_run_miles numeric,
  updated_at timestamptz not null default now()
);
alter table public.health_daily enable row level security;

-- Every workout from Apple Health (Apple Watch, Strong and other apps write there).
create table if not exists public.health_workouts (
  id text primary key,
  name text not null,
  start_at timestamptz not null,
  day date not null,
  minutes numeric,
  kcal integer,
  miles numeric,
  source text,
  updated_at timestamptz not null default now()
);
create index if not exists health_workouts_start_at_idx on public.health_workouts (start_at desc);
alter table public.health_workouts enable row level security;

-- Blink sign-in, sealed with a key made from DASH_ACCESS_KEY. Never stores your Blink password.
create table if not exists public.dashboard_secrets (
  name text primary key,
  sealed text not null,
  updated_at timestamptz not null default now()
);
alter table public.dashboard_secrets enable row level security;

-- Optional morning digest: important email, to-dos and tasks, one row per morning.
create table if not exists public.dashboard_digest (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  digest jsonb not null
);
create index if not exists dashboard_digest_created_at_idx on public.dashboard_digest (created_at desc);
alter table public.dashboard_digest enable row level security;

-- Bills and budget card: everything is typed in on the dashboard. No bank connection.
create extension if not exists pgcrypto;

-- Monthly bills: name, amount and the day of the month it's due.
create table if not exists public.budget_bills (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  amount numeric not null default 0,
  due_day integer not null check (due_day between 1 and 31),
  created_at timestamptz not null default now()
);
alter table public.budget_bills enable row level security;

-- Which bills are paid in which month (YYYY-MM). Ticking a bill adds a row.
create table if not exists public.budget_bill_paid (
  bill_id uuid not null references public.budget_bills (id) on delete cascade,
  month text not null,
  paid_at timestamptz not null default now(),
  primary key (bill_id, month)
);
alter table public.budget_bill_paid enable row level security;

-- The spending budget for each month (YYYY-MM).
create table if not exists public.budget_months (
  month text primary key,
  budget numeric not null,
  updated_at timestamptz not null default now()
);
alter table public.budget_months enable row level security;

-- Spending you add as you go.
create table if not exists public.budget_spend (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  amount numeric not null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists budget_spend_day_idx on public.budget_spend (day desc);
alter table public.budget_spend enable row level security;
