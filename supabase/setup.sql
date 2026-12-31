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
