-- Run this in your Supabase SQL editor AFTER schema.sql. Purely additive —
-- doesn't touch saved_plans at all.

create table if not exists chat_conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  plan_id     uuid not null references saved_plans(id) on delete cascade,
  plan_type   text not null check (plan_type in ('retirement', 'investment')),
  created_at  timestamptz not null default now()
);

create table if not exists chat_messages (
  id                uuid primary key default gen_random_uuid(),
  conversation_id   uuid not null references chat_conversations(id) on delete cascade,
  role              text not null check (role in ('user', 'assistant')),
  content           text not null,
  created_at        timestamptz not null default now()
);

create index if not exists chat_conversations_user_plan_idx
  on chat_conversations(user_id, plan_id);
create index if not exists chat_messages_conversation_idx
  on chat_messages(conversation_id, created_at);

alter table chat_conversations enable row level security;
alter table chat_messages enable row level security;

create policy "Users can view their own conversations"
  on chat_conversations for select
  using (auth.uid() = user_id);

create policy "Users can create their own conversations"
  on chat_conversations for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own conversations"
  on chat_conversations for delete
  using (auth.uid() = user_id);

-- Messages don't have their own user_id column — access is scoped through
-- the parent conversation, which is what actually enforces "only your data."
create policy "Users can view messages in their own conversations"
  on chat_messages for select
  using (
    exists (
      select 1 from chat_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );

create policy "Users can add messages to their own conversations"
  on chat_messages for insert
  with check (
    exists (
      select 1 from chat_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );
