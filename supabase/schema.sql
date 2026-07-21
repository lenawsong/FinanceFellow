-- Run this once in your Supabase project's SQL editor (Dashboard → SQL Editor → New query).
-- Covers both Home (retirement) plans and Investments profiles in one table,
-- distinguished by `type`, so History can show and manage both together.

create extension if not exists "pgcrypto"; -- provides gen_random_uuid()

create table if not exists saved_plans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  type        text not null check (type in ('retirement', 'investment')),
  name        text not null,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists saved_plans_user_id_idx on saved_plans(user_id);
create index if not exists saved_plans_user_type_idx on saved_plans(user_id, type);

-- Row Level Security: without this, any logged-in user could query any
-- other user's rows directly from the browser. This is not optional.
alter table saved_plans enable row level security;

create policy "Users can view their own saved plans"
  on saved_plans for select
  using (auth.uid() = user_id);

create policy "Users can insert their own saved plans"
  on saved_plans for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own saved plans"
  on saved_plans for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own saved plans"
  on saved_plans for delete
  using (auth.uid() = user_id);

-- Keeps updated_at current on every edit, so "last updated" in the UI is accurate.
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger saved_plans_set_updated_at
  before update on saved_plans
  for each row
  execute function set_updated_at();
