-- AI tutor chat (Prompt 11).
-- Students read their own conversations and messages. Every write goes through
-- the server with the service role, so the daily message limit can't be dodged
-- from the browser.

create table public.tutor_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null check (mode in ('explain', 'review', 'strategy')),
  language text not null check (language in ('en', 'bn')),
  title text not null check (char_length(title) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tutor_conversations_user_idx on public.tutor_conversations (user_id, updated_at desc);

create trigger tutor_conversations_set_updated_at
before update on public.tutor_conversations
for each row execute function public.set_updated_at();

alter table public.tutor_conversations enable row level security;

create policy "Users can read their own tutor conversations"
on public.tutor_conversations for select
to authenticated
using ((select auth.uid()) = user_id);

create table public.tutor_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.tutor_conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 20000),
  -- Which provider answered (assistant messages only), for the grading log.
  provider text,
  model text,
  created_at timestamptz not null default now()
);

create index tutor_messages_conversation_idx on public.tutor_messages (conversation_id, created_at);
-- The daily limit counts the student's own messages since midnight UTC.
create index tutor_messages_user_idx on public.tutor_messages (user_id, created_at) where role = 'user';

alter table public.tutor_messages enable row level security;

create policy "Users can read their own tutor messages"
on public.tutor_messages for select
to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.tutor_conversations, public.tutor_messages from anon;
grant select on public.tutor_conversations, public.tutor_messages to authenticated;
