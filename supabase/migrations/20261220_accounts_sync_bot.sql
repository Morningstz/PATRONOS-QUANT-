-- Patronos accounts: cloud copy of each user's desk data, and the 24/7 server bot (paper).
create table public.user_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (char_length(key) <= 80),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.user_state enable row level security;
create policy "own state read" on public.user_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "own state insert" on public.user_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own state update" on public.user_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own state delete" on public.user_state for delete to authenticated using ((select auth.uid()) = user_id);

-- Server bot settings, one row per user. Paper only: the server never holds exchange keys.
create table public.bot_config (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  symbols text[] not null default array['BTC','ETH','SOL','XRP'],
  capital numeric not null default 10000 check (capital between 100 and 100000000),
  risk_pct numeric not null default 1 check (risk_pct > 0 and risk_pct <= 2),
  last_run timestamptz,
  last_note text,
  updated_at timestamptz not null default now(),
  constraint symbols_ok check (symbols <@ array['BTC','ETH','SOL','XRP'] and cardinality(symbols) between 1 and 4)
);
alter table public.bot_config enable row level security;
create policy "own bot read" on public.bot_config for select to authenticated using ((select auth.uid()) = user_id);
create policy "own bot insert" on public.bot_config for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own bot update" on public.bot_config for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- last_run / last_note are written by the server only
revoke insert, update on public.bot_config from authenticated, anon;
grant insert (user_id, enabled, symbols, capital, risk_pct, updated_at), update (enabled, symbols, capital, risk_pct, updated_at) on public.bot_config to authenticated;
create index bot_config_enabled_idx on public.bot_config (user_id) where enabled;

-- Working state per user and coin (open order / position). Server only; users can read it.
create table public.bot_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  state jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, symbol)
);
alter table public.bot_state enable row level security;
create policy "own bot state read" on public.bot_state for select to authenticated using ((select auth.uid()) = user_id);

-- Closed trades from the server bot. Server writes, users read.
create table public.bot_trades (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  dir smallint not null,
  entry numeric not null,
  exit numeric not null,
  r numeric not null,
  pnl numeric not null,
  why text,
  opened_at timestamptz,
  closed_at timestamptz not null,
  unique (user_id, symbol, closed_at)
);
alter table public.bot_trades enable row level security;
create policy "own bot trades read" on public.bot_trades for select to authenticated using ((select auth.uid()) = user_id);
create index bot_trades_user_closed_idx on public.bot_trades (user_id, closed_at desc);

-- server (service role) writes these two; signed-in users only read their own rows
revoke all on public.bot_state, public.bot_trades from anon;
revoke insert, update, delete on public.bot_state, public.bot_trades from authenticated;
