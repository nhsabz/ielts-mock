-- Test content: tests, parts, question groups, questions and (locked) answers.
-- Content is written only by scripts/import-content.ts using the service role.

create table public.tests (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  skill text not null check (skill in ('reading', 'listening', 'writing', 'speaking')),
  type text not null check (type in ('academic', 'general')),
  title text not null check (char_length(title) between 1 and 120),
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  source text not null check (char_length(source) > 0),
  duration_min integer not null check (duration_min > 0),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.tests.source is 'Where the test came from, so it can be removed quickly if asked.';

create index tests_skill_published_idx on public.tests (skill) where published;

create trigger tests_set_updated_at
before update on public.tests
for each row execute function public.set_updated_at();

-- Reading passage, Listening part, Writing task (part_no 1 / 2) or Speaking part.
create table public.test_parts (
  id bigint generated always as identity primary key,
  test_id text not null references public.tests (id) on delete cascade,
  part_no integer not null check (part_no between 1 and 4),
  title text,
  passage_text text,
  audio_path text,
  transcript text,
  prompt text,
  image_path text,
  min_words integer,
  content jsonb,
  unique (test_id, part_no)
);

comment on column public.test_parts.transcript is 'Listening transcript. Not readable by users; shown by the server after submit.';
comment on column public.test_parts.content is 'Skill-specific extras, e.g. Speaking questions and cue card.';

create table public.question_groups (
  id bigint generated always as identity primary key,
  part_id bigint not null references public.test_parts (id) on delete cascade,
  position integer not null,
  type text not null check (type in (
    'tfng', 'ynng', 'matching_headings', 'matching_information', 'matching_features',
    'matching_sentence_endings', 'mcq_single', 'mcq_multiple', 'sentence_completion',
    'summary_completion', 'note_completion', 'table_completion', 'form_completion',
    'flow_chart_completion', 'diagram_labelling', 'plan_labelling', 'map_labelling', 'short_answer'
  )),
  instructions text not null,
  word_limit jsonb,
  options jsonb,
  choose integer,
  image_path text,
  context text,
  unique (part_id, position)
);

create table public.questions (
  id bigint generated always as identity primary key,
  group_id bigint not null references public.question_groups (id) on delete cascade,
  test_id text not null references public.tests (id) on delete cascade,
  number integer not null check (number between 1 and 40),
  text text not null default '',
  options jsonb,
  unique (test_id, number)
);

create index questions_group_id_idx on public.questions (group_id);

-- Correct answers are kept apart so no user-facing API can ever read them.
-- Only the service role (server-side scoring and the import script) can.
create table public.question_answers (
  test_id text not null references public.tests (id) on delete cascade,
  number integer not null check (number between 1 and 40),
  answers jsonb not null check (jsonb_typeof(answers) = 'array'),
  primary key (test_id, number)
);

alter table public.tests enable row level security;
alter table public.test_parts enable row level security;
alter table public.question_groups enable row level security;
alter table public.questions enable row level security;
alter table public.question_answers enable row level security;

create policy "Signed-in users can read published tests"
on public.tests for select
to authenticated
using (published);

create policy "Signed-in users can read parts of published tests"
on public.test_parts for select
to authenticated
using (exists (select 1 from public.tests t where t.id = test_id and t.published));

create policy "Signed-in users can read groups of published tests"
on public.question_groups for select
to authenticated
using (exists (
  select 1 from public.test_parts p join public.tests t on t.id = p.test_id
  where p.id = part_id and t.published
));

create policy "Signed-in users can read questions of published tests"
on public.questions for select
to authenticated
using (exists (select 1 from public.tests t where t.id = test_id and t.published));

-- question_answers has no policies on purpose: RLS denies every user.

revoke all on public.tests, public.test_parts, public.question_groups, public.questions, public.question_answers
  from anon, authenticated;
grant select on public.tests, public.question_groups, public.questions to authenticated;
-- Column grant keeps the Listening transcript out of reach until the server reveals it.
grant select (id, test_id, part_no, title, passage_text, audio_path, prompt, image_path, min_words, content)
  on public.test_parts to authenticated;

-- Private bucket for audio and images. Signed-in users may read; only the service role writes.
insert into storage.buckets (id, name, public)
values ('content', 'content', false)
on conflict (id) do nothing;

create policy "Signed-in users can read content media"
on storage.objects for select
to authenticated
using (bucket_id = 'content');

-- Replaces one test and all its parts in a single transaction, so re-running the
-- import updates a test instead of duplicating it. Payload is built by
-- lib/content/import.ts (toImportPayload).
create function public.import_test(payload jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  t jsonb := payload -> 'test';
  part jsonb;
  grp jsonb;
  q jsonb;
  new_part_id bigint;
  new_group_id bigint;
begin
  insert into public.tests (id, skill, type, title, difficulty, source, duration_min, published)
  values (
    t ->> 'id', t ->> 'skill', t ->> 'type', t ->> 'title', t ->> 'difficulty',
    t ->> 'source', (t ->> 'duration_min')::integer, (t ->> 'published')::boolean
  )
  on conflict (id) do update set
    skill = excluded.skill,
    type = excluded.type,
    title = excluded.title,
    difficulty = excluded.difficulty,
    source = excluded.source,
    duration_min = excluded.duration_min,
    published = excluded.published;

  delete from public.test_parts where test_id = t ->> 'id';
  delete from public.question_answers where test_id = t ->> 'id';

  for part in select value from jsonb_array_elements(payload -> 'parts') loop
    insert into public.test_parts (
      test_id, part_no, title, passage_text, audio_path, transcript, prompt, image_path, min_words, content
    )
    values (
      t ->> 'id', (part ->> 'part_no')::integer, part ->> 'title', part ->> 'passage_text',
      part ->> 'audio_path', part ->> 'transcript', part ->> 'prompt', part ->> 'image_path',
      (part ->> 'min_words')::integer, part -> 'content'
    )
    returning id into new_part_id;

    for grp in select value from jsonb_array_elements(coalesce(part -> 'groups', '[]'::jsonb)) loop
      insert into public.question_groups (
        part_id, position, type, instructions, word_limit, options, choose, image_path, context
      )
      values (
        new_part_id, (grp ->> 'position')::integer, grp ->> 'type', grp ->> 'instructions',
        grp -> 'word_limit', grp -> 'options', (grp ->> 'choose')::integer,
        grp ->> 'image_path', grp ->> 'context'
      )
      returning id into new_group_id;

      for q in select value from jsonb_array_elements(grp -> 'questions') loop
        insert into public.questions (group_id, test_id, number, text, options)
        values (new_group_id, t ->> 'id', (q ->> 'number')::integer, q ->> 'text', q -> 'options');

        insert into public.question_answers (test_id, number, answers)
        values (t ->> 'id', (q ->> 'number')::integer, q -> 'answers');
      end loop;
    end loop;
  end loop;
end;
$$;

revoke execute on function public.import_test(jsonb) from public, anon, authenticated;
grant execute on function public.import_test(jsonb) to service_role;
