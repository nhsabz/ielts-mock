-- Writing essays, one row per task of a submitted Writing attempt.
-- Rows are created only by public.submit_writing_attempt, which also closes the
-- attempt in the same transaction. Users can read their own rows; grading
-- (a later migration) moves status on from 'pending'.
create table public.writing_submissions (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  task_no smallint not null check (task_no in (1, 2)),
  prompt text not null check (char_length(prompt) between 1 and 5000),
  essay text not null check (char_length(essay) <= 20000),
  word_count integer not null check (word_count >= 0),
  min_words integer not null check (min_words > 0),
  image_path text check (image_path is null or char_length(image_path) <= 500),
  status text not null default 'pending' check (status in ('pending', 'grading', 'graded', 'failed')),
  created_at timestamptz not null default now(),
  unique (attempt_id, task_no)
);

comment on column public.writing_submissions.prompt is 'The task prompt as the student saw it (copied, so later content edits do not change it).';
comment on column public.writing_submissions.image_path is 'Chart image as "<bucket>/<path>" in Supabase Storage, e.g. "content/..." or "user-uploads/...".';

create index writing_submissions_user_idx on public.writing_submissions (user_id, created_at desc);

alter table public.writing_submissions enable row level security;

create policy "Users can read their own essays"
on public.writing_submissions for select
to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.writing_submissions from anon, authenticated;
grant select on public.writing_submissions to authenticated;

-- Saves the essays and closes the attempt atomically. Runs as the table owner,
-- but only for the calling user's own open Writing attempt. Word counts are
-- computed by the app server and passed in.
create function public.submit_writing_attempt(p_attempt_id uuid, p_tasks jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_started timestamptz;
  v_task jsonb;
begin
  if v_user is null then
    raise exception 'not signed in';
  end if;
  if jsonb_typeof(p_tasks) <> 'array' or jsonb_array_length(p_tasks) not between 1 and 2 then
    raise exception 'expected 1 or 2 tasks';
  end if;

  select started_at into v_started
  from public.attempts
  where id = p_attempt_id and user_id = v_user and skill = 'writing' and submitted_at is null
  for update;
  if not found then
    return false;
  end if;

  for v_task in select * from jsonb_array_elements(p_tasks) loop
    insert into public.writing_submissions (attempt_id, user_id, task_no, prompt, essay, word_count, min_words, image_path)
    values (
      p_attempt_id,
      v_user,
      (v_task ->> 'task_no')::smallint,
      v_task ->> 'prompt',
      coalesce(v_task ->> 'essay', ''),
      (v_task ->> 'word_count')::integer,
      (v_task ->> 'min_words')::integer,
      v_task ->> 'image_path'
    );
  end loop;

  update public.attempts
  set answers = coalesce((
        select jsonb_object_agg('task' || (t ->> 'task_no'), coalesce(t ->> 'essay', ''))
        from jsonb_array_elements(p_tasks) as t
      ), '{}'::jsonb),
      submitted_at = now(),
      time_spent_sec = greatest(0, extract(epoch from now() - v_started)::integer)
  where id = p_attempt_id;

  return true;
end;
$$;

revoke all on function public.submit_writing_attempt(uuid, jsonb) from public, anon;
grant execute on function public.submit_writing_attempt(uuid, jsonb) to authenticated;

-- Private bucket for files students upload (custom Writing Task 1 charts).
-- Each user may only use the folder named after their user id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('user-uploads', 'user-uploads', false, 4194304, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "Users can read their own uploads"
on storage.objects for select
to authenticated
using (bucket_id = 'user-uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can upload to their own folder"
on storage.objects for insert
to authenticated
with check (bucket_id = 'user-uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can replace their own uploads"
on storage.objects for update
to authenticated
using (bucket_id = 'user-uploads' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'user-uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can delete their own uploads"
on storage.objects for delete
to authenticated
using (bucket_id = 'user-uploads' and (storage.foldername(name))[1] = (select auth.uid())::text);
