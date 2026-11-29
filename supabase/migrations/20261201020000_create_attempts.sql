-- One row per test a user starts (Reading, Listening, Writing, Speaking).
-- Users can create attempts and autosave answers while an attempt is open.
-- Submitting, scoring and timing are written only by the server (service role),
-- so a user can never set their own score.
create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  skill text not null check (skill in ('reading', 'listening', 'writing', 'speaking')),
  test_id text references public.tests (id) on delete set null,
  mode text not null check (mode in ('practice', 'exam', 'custom')),
  timed boolean not null default false,
  duration_min integer check (duration_min is null or duration_min > 0),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  state jsonb not null default '{}'::jsonb check (jsonb_typeof(state) = 'object'),
  raw_score integer,
  total_questions integer,
  band numeric(2, 1) check (band is null or (band between 0 and 9 and mod(band * 2, 1) = 0)),
  time_spent_sec integer,
  result jsonb,
  updated_at timestamptz not null default now(),
  check (test_id is not null or mode = 'custom')
);

comment on column public.attempts.answers is 'Answers by question number (Reading/Listening) or essay text by task (Writing). Autosaved.';
comment on column public.attempts.state is 'UI state worth keeping: flagged questions, highlights, notes.';
comment on column public.attempts.result is 'Per-question marking and breakdowns, written by the server on submit.';

create index attempts_user_skill_idx on public.attempts (user_id, skill, started_at desc);

create trigger attempts_set_updated_at
before update on public.attempts
for each row execute function public.set_updated_at();

alter table public.attempts enable row level security;

create policy "Users can read their own attempts"
on public.attempts for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can start their own attempts"
on public.attempts for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can autosave their own open attempts"
on public.attempts for update
to authenticated
using ((select auth.uid()) = user_id and submitted_at is null)
with check ((select auth.uid()) = user_id and submitted_at is null);

revoke all on public.attempts from anon, authenticated;
grant select on public.attempts to authenticated;
-- Column grants: users choose what to start and save answers; everything else is server-written.
grant insert (skill, test_id, mode, timed, duration_min) on public.attempts to authenticated;
grant update (answers, state) on public.attempts to authenticated;
