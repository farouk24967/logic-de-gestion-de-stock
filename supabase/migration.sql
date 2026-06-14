-- Create the user_data table for Inventra
-- Run this in Supabase SQL Editor (https://supabase.com → SQL Editor → New Query)

create table if not exists public.user_data (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id)
);

-- Enable Row Level Security
alter table public.user_data enable row level security;

-- Policy: users can only read their own data
create policy "Users can read own data"
  on public.user_data for select
  using (auth.uid() = user_id);

-- Policy: users can insert their own data
create policy "Users can insert own data"
  on public.user_data for insert
  with check (auth.uid() = user_id);

-- Policy: users can update their own data
create policy "Users can update own data"
  on public.user_data for update
  using (auth.uid() = user_id);

-- Policy: users can delete their own data
create policy "Users can delete own data"
  on public.user_data for delete
  using (auth.uid() = user_id);

-- Auto-update updated_at timestamp
create extension if not exists moddatetime;
create trigger handle_updated_at
  before update on public.user_data
  for each row
  execute function moddatetime (updated_at);

-- Function: delete the current user's account entirely
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
as $$
begin
  delete from public.user_data where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end;
$$;
