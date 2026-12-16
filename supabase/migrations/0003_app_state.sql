-- Option 1: Persistent JSONB state table for Tolaram Secret Santa 2026
-- Run this once in Supabase Dashboard -> SQL Editor

create table if not exists public.app_state (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_state enable row level security;

-- Deny all direct client/anon access; only server-side service_role key can read/write.
revoke all on table public.app_state from anon, authenticated;
