-- Sample (model) answers for Writing tasks, shown on the result page after
-- the student submits. No column grant to authenticated: the server reads it
-- with the service role only once the attempt is submitted.
alter table public.test_parts
  add column model_answer text check (model_answer is null or char_length(model_answer) <= 12000);

comment on column public.test_parts.model_answer is
  'Writing sample answer. Not readable by users; shown by the server after submit.';
