-- Diagnostic test and AI study plan (Prompt 9).
-- Users can read their own rows but never write them: scores, plans and
-- tasks are written on the server with the service role.

-- Diagnostic question sets, imported from content files. They hold the
-- grammar answer key, so only the service role can read them.
create table public.diagnostic_sets (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 120),
  source text not null check (char_length(source) between 1 and 500),
  published boolean not null default true,
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger diagnostic_sets_set_updated_at
before update on public.diagnostic_sets
for each row execute function public.set_updated_at();

alter table public.diagnostic_sets enable row level security;
revoke all on public.diagnostic_sets from anon, authenticated;

-- One row per diagnostic a student takes. Each section is a normal attempt.
create table public.diagnostics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  set_id text not null references public.diagnostic_sets (id),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  grammar_answers jsonb check (grammar_answers is null or jsonb_typeof(grammar_answers) = 'object'),
  grammar_score integer check (grammar_score is null or grammar_score >= 0),
  grammar_total integer check (grammar_total is null or grammar_total > 0),
  grammar_result jsonb check (grammar_result is null or jsonb_typeof(grammar_result) = 'object'),
  reading_attempt_id uuid references public.attempts (id) on delete set null,
  listening_attempt_id uuid references public.attempts (id) on delete set null,
  writing_attempt_id uuid references public.attempts (id) on delete set null,
  speaking_attempt_id uuid references public.attempts (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index diagnostics_user_idx on public.diagnostics (user_id, started_at desc);

create trigger diagnostics_set_updated_at
before update on public.diagnostics
for each row execute function public.set_updated_at();

alter table public.diagnostics enable row level security;

create policy "Users can read their own diagnostics"
on public.diagnostics for select
to authenticated
using ((select auth.uid()) = user_id);

-- AI study plans. The newest ready plan is the current one.
create table public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  diagnostic_id uuid references public.diagnostics (id) on delete set null,
  status text not null default 'queued' check (status in ('queued', 'running', 'ready', 'failed')),
  tries integer not null default 0 check (tries >= 0),
  -- What the plan was made from (profile, estimates, weak areas), kept for retries.
  inputs jsonb not null check (jsonb_typeof(inputs) = 'object'),
  -- Summary and weekly goals; daily tasks are rows in study_tasks.
  plan jsonb check (plan is null or jsonb_typeof(plan) = 'object'),
  start_date date not null,
  provider text,
  model text,
  error text check (error is null or char_length(error) <= 2000),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  updated_at timestamptz not null default now()
);

comment on column public.study_plans.provider is 'Provider that wrote the plan (or was tried last), e.g. gemini.';

create index study_plans_user_idx on public.study_plans (user_id, created_at desc);
create index study_plans_queue_idx on public.study_plans (status, created_at);

create trigger study_plans_set_updated_at
before update on public.study_plans
for each row execute function public.set_updated_at();

alter table public.study_plans enable row level security;

create policy "Users can read their own study plans"
on public.study_plans for select
to authenticated
using ((select auth.uid()) = user_id);

create table public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.study_plans (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  due_date date not null,
  position integer not null check (position >= 0),
  title text not null check (char_length(title) between 1 and 200),
  title_bn text not null check (char_length(title_bn) between 1 and 300),
  skill text not null check (skill in ('reading', 'listening', 'writing', 'speaking', 'grammar', 'vocabulary')),
  kind text not null check (kind in ('test', 'lesson', 'activity')),
  test_id text references public.tests (id) on delete set null,
  lesson_id text check (lesson_id is null or char_length(lesson_id) <= 100),
  minutes integer not null check (minutes between 5 and 180),
  done_at timestamptz,
  unique (plan_id, due_date, position)
);

create index study_tasks_user_day_idx on public.study_tasks (user_id, due_date);

alter table public.study_tasks enable row level security;

create policy "Users can read their own study tasks"
on public.study_tasks for select
to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.diagnostics, public.study_plans, public.study_tasks from anon;
grant select on public.diagnostics, public.study_plans, public.study_tasks to authenticated;
