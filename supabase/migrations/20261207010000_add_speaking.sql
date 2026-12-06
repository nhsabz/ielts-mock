-- Speaking practice: one recording per answered question, stored as WAV in a
-- private bucket, and Speaking attempts graded through the same queue as
-- Writing essays. Rows are written by the app server (service role) after it
-- has checked the attempt belongs to the user and is still open.
create table public.speaking_recordings (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  part_no smallint not null check (part_no in (1, 2, 3)),
  position smallint not null check (position between 0 and 11),
  question text not null check (char_length(question) between 1 and 2000),
  audio_path text not null check (char_length(audio_path) <= 500),
  duration_sec numeric(5, 1) not null check (duration_sec between 0 and 600),
  created_at timestamptz not null default now(),
  unique (attempt_id, part_no, position)
);

comment on column public.speaking_recordings.question is 'The question as the student saw it (copied, so later content edits do not change it).';
comment on column public.speaking_recordings.audio_path is 'Object path in the speaking-audio bucket: "<user id>/<attempt id>/p<part>-<position>.wav".';

create index speaking_recordings_attempt_idx on public.speaking_recordings (attempt_id, part_no, position);

alter table public.speaking_recordings enable row level security;

create policy "Users can read their own recordings"
on public.speaking_recordings for select
to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.speaking_recordings from anon, authenticated;
grant select on public.speaking_recordings to authenticated;

-- Private bucket for Speaking answers. Each user may only use the folder named after their user id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('speaking-audio', 'speaking-audio', false, 4194304, array['audio/wav'])
on conflict (id) do nothing;

create policy "Users can read their own speaking audio"
on storage.objects for select
to authenticated
using (bucket_id = 'speaking-audio' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can upload speaking audio to their own folder"
on storage.objects for insert
to authenticated
with check (bucket_id = 'speaking-audio' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can replace their own speaking audio"
on storage.objects for update
to authenticated
using (bucket_id = 'speaking-audio' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'speaking-audio' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can delete their own speaking audio"
on storage.objects for delete
to authenticated
using (bucket_id = 'speaking-audio' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- The grading queue now also holds Speaking attempts. A job points at either
-- a Writing essay (submission_id) or a Speaking attempt (attempt_id).
alter table public.grading_jobs drop constraint grading_jobs_kind_check;
alter table public.grading_jobs add constraint grading_jobs_kind_check check (kind in ('writing', 'speaking'));
alter table public.grading_jobs alter column submission_id drop not null;
alter table public.grading_jobs add column attempt_id uuid unique references public.attempts (id) on delete cascade;
alter table public.grading_jobs add constraint grading_jobs_target_check check (
  (kind = 'writing' and submission_id is not null and attempt_id is null)
  or (kind = 'speaking' and attempt_id is not null and submission_id is null)
);

comment on column public.grading_jobs.attempt_id is 'The Speaking attempt to grade (kind = speaking).';

alter table public.grading_results alter column submission_id drop not null;
alter table public.grading_results add column attempt_id uuid unique references public.attempts (id) on delete cascade;
alter table public.grading_results add constraint grading_results_target_check check (num_nonnulls(submission_id, attempt_id) = 1);

comment on column public.grading_results.bands is 'Band per criterion. Writing: taskResponse, coherenceCohesion, lexicalResource, grammaticalRange. Speaking: fluencyCoherence, lexicalResource, grammaticalRange, pronunciation (null when not assessed).';
