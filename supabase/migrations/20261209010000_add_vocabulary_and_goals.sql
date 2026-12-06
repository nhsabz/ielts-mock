-- Vocabulary flashcards, cached word meanings and daily goals (Prompt 10).
-- Users read decks, their own saved words and their own review progress.
-- Every write goes through the server with the service role, so review
-- schedules and XP can't be changed from the browser.

-- Topic decks, imported from content files.
create table public.vocab_decks (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  topic text not null check (topic in (
    'education', 'environment', 'technology', 'health', 'work', 'cities',
    'media', 'crime', 'travel', 'science', 'society', 'family', 'general'
  )),
  level text not null check (level in ('B1', 'B2', 'C1')),
  title text not null check (char_length(title) between 1 and 120),
  title_bn text not null check (char_length(title_bn) between 1 and 200),
  source text not null check (char_length(source) between 1 and 500),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger vocab_decks_set_updated_at
before update on public.vocab_decks
for each row execute function public.set_updated_at();

alter table public.vocab_decks enable row level security;

create policy "Signed-in users can read published decks"
on public.vocab_decks for select
to authenticated
using (published);

-- A card belongs to a deck (shared) or to one student (a saved word), never both.
-- Deck cards have stable ids ("<deck id>/<word>") so review progress survives a re-import.
create table public.vocab_cards (
  id text primary key check (char_length(id) between 1 and 200),
  deck_id text references public.vocab_decks (id) on delete cascade,
  owner_id uuid references auth.users (id) on delete cascade,
  word text not null check (char_length(word) between 1 and 60),
  part_of_speech text check (part_of_speech is null or char_length(part_of_speech) <= 30),
  meaning_en text not null check (char_length(meaning_en) between 1 and 300),
  meaning_bn text not null check (char_length(meaning_bn) between 1 and 400),
  example text check (example is null or char_length(example) <= 300),
  source text not null check (char_length(source) between 1 and 500),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  check ((deck_id is null) <> (owner_id is null))
);

create index vocab_cards_deck_idx on public.vocab_cards (deck_id, position) where deck_id is not null;
create unique index vocab_cards_owner_word_idx on public.vocab_cards (owner_id, lower(word)) where owner_id is not null;

alter table public.vocab_cards enable row level security;

create policy "Users can read published deck cards and their own words"
on public.vocab_cards for select
to authenticated
using (
  owner_id = (select auth.uid())
  or exists (select 1 from public.vocab_decks d where d.id = deck_id and d.published)
);

-- AI-written meanings, generated once per word and shared. Server only.
create table public.word_meanings (
  word text primary key check (word = lower(word) and char_length(word) between 1 and 60),
  part_of_speech text check (part_of_speech is null or char_length(part_of_speech) <= 30),
  meaning_en text not null check (char_length(meaning_en) between 1 and 300),
  meaning_bn text not null check (char_length(meaning_bn) between 1 and 400),
  example text check (example is null or char_length(example) <= 300),
  provider text not null,
  model text not null,
  created_at timestamptz not null default now()
);

alter table public.word_meanings enable row level security;
revoke all on public.word_meanings from anon, authenticated;

-- Spaced-repetition (SM-2) state of one card for one student.
create table public.vocab_reviews (
  user_id uuid not null references auth.users (id) on delete cascade,
  card_id text not null references public.vocab_cards (id) on delete cascade,
  ease numeric(4, 2) not null default 2.5 check (ease between 1.3 and 5),
  interval_days integer not null default 0 check (interval_days between 0 and 36500),
  repetitions integer not null default 0 check (repetitions >= 0),
  due_on date not null,
  last_rating text not null check (last_rating in ('again', 'hard', 'good', 'easy')),
  reviewed_at timestamptz not null default now(),
  primary key (user_id, card_id)
);

create index vocab_reviews_due_idx on public.vocab_reviews (user_id, due_on);

alter table public.vocab_reviews enable row level security;

create policy "Users can read their own card progress"
on public.vocab_reviews for select
to authenticated
using ((select auth.uid()) = user_id);

-- One row per rating, for XP, streaks and the daily questions goal.
create table public.vocab_review_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  card_id text not null,
  rating text not null check (rating in ('again', 'hard', 'good', 'easy')),
  reviewed_at timestamptz not null default now()
);

create index vocab_review_log_user_idx on public.vocab_review_log (user_id, reviewed_at);

alter table public.vocab_review_log enable row level security;

create policy "Users can read their own review log"
on public.vocab_review_log for select
to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.vocab_decks, public.vocab_cards, public.vocab_reviews, public.vocab_review_log from anon;
grant select on public.vocab_decks, public.vocab_cards, public.vocab_reviews, public.vocab_review_log to authenticated;

-- Daily goals, edited by the student in Settings (profiles already allow updating your own row).
alter table public.profiles
  add column goal_minutes integer not null default 30 check (goal_minutes between 5 and 300),
  add column goal_questions integer not null default 20 check (goal_questions between 0 and 500),
  add column goal_tasks integer not null default 2 check (goal_tasks between 0 and 10);
