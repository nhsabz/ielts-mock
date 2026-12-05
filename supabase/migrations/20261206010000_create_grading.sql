-- AI grading queue. One job per essay; a worker (Next.js after() and a
-- scheduled sweep) grades jobs one at a time with the service role.
-- Users can read their own jobs and results but never write them.
create table public.grading_jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'writing' check (kind in ('writing')),
  submission_id uuid not null unique references public.writing_submissions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed')),
  tries integer not null default 0 check (tries >= 0),
  provider text,
  error text check (error is null or char_length(error) <= 2000),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  updated_at timestamptz not null default now()
);

comment on column public.grading_jobs.provider is 'Provider that graded the essay (or was tried last), e.g. gemini.';

create index grading_jobs_queue_idx on public.grading_jobs (status, created_at);
create index grading_jobs_user_day_idx on public.grading_jobs (user_id, created_at desc);

create trigger grading_jobs_set_updated_at
before update on public.grading_jobs
for each row execute function public.set_updated_at();

create table public.grading_results (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.grading_jobs (id) on delete cascade,
  submission_id uuid not null unique references public.writing_submissions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  overall_band numeric(2, 1) not null check (overall_band between 0 and 9 and mod(overall_band * 2, 1) = 0),
  bands jsonb not null check (jsonb_typeof(bands) = 'object'),
  feedback jsonb not null check (jsonb_typeof(feedback) = 'object'),
  provider text not null,
  model text not null,
  created_at timestamptz not null default now()
);

comment on column public.grading_results.bands is 'Band per criterion: taskResponse, coherenceCohesion, lexicalResource, grammaticalRange.';
comment on column public.grading_results.feedback is 'The validated model output: evidence, errors, top 3 fixes (with Bangla), summary.';

-- A user's own API key for grading, encrypted by the app server (AES-256-GCM).
-- Users can see which provider and the last 4 characters, never the ciphertext.
create table public.user_api_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  provider text not null check (provider in ('gemini', 'openrouter')),
  key_ciphertext text not null,
  key_hint text not null check (char_length(key_hint) <= 8),
  updated_at timestamptz not null default now()
);

alter table public.grading_jobs enable row level security;
alter table public.grading_results enable row level security;
alter table public.user_api_keys enable row level security;

create policy "Users can read their own grading jobs"
on public.grading_jobs for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can read their own grading results"
on public.grading_results for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can see their own key settings"
on public.user_api_keys for select to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.grading_jobs, public.grading_results, public.user_api_keys from anon, authenticated;
grant select on public.grading_jobs, public.grading_results to authenticated;
grant select (user_id, provider, key_hint, updated_at) on public.user_api_keys to authenticated;

-- Hands the next job to a worker. Returns nothing while another job is running,
-- so jobs run one at a time; a job running longer than p_stuck_after is taken over.
create function public.claim_grading_job(p_stuck_after interval default interval '5 minutes')
returns setof public.grading_jobs
language plpgsql
set search_path = ''
as $$
begin
  -- Serialises claims so two workers can't both decide nothing is running.
  perform pg_advisory_xact_lock(724001);

  if exists (
    select 1 from public.grading_jobs
    where status = 'running' and started_at > now() - p_stuck_after
  ) then
    return;
  end if;

  return query
  update public.grading_jobs
  set status = 'running', started_at = now(), tries = tries + 1, error = null
  where id = (
    select id from public.grading_jobs
    where status = 'queued' or (status = 'running' and started_at <= now() - p_stuck_after)
    order by created_at
    limit 1
    for update skip locked
  )
  returning *;
end;
$$;

revoke all on function public.claim_grading_job(interval) from public, anon, authenticated;
grant execute on function public.claim_grading_job(interval) to service_role;
