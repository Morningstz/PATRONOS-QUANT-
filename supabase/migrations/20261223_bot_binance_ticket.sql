-- Lets the 24/7 bot call /api/signal on Vercel without a shared password to copy around.
-- bot-tick asks for a one-time ticket bound to the exact message (sha-256); Vercel redeems it once, within 60 seconds.
-- Only accounts in private.bot_binance_owner can get a ticket. Rows there are added by the project owner, never by the app.
create table private.bot_binance_owner (user_id uuid primary key references auth.users(id) on delete cascade);
create table private.signal_ticket (id uuid primary key default gen_random_uuid(), hash text not null, at timestamptz not null default now());
revoke all on private.bot_binance_owner, private.signal_ticket from public, anon, authenticated;

create or replace function public.signal_ticket_new(u uuid, h text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare t uuid;
begin
  if h !~ '^[0-9a-f]{64}$' or not exists (select 1 from private.bot_binance_owner where user_id = u) then return null; end if;
  delete from private.signal_ticket where at < now() - interval '10 minutes';
  insert into private.signal_ticket(hash) values (h) returning id into t;
  return t;
end $$;
revoke execute on function public.signal_ticket_new(uuid, text) from public, anon, authenticated;
grant execute on function public.signal_ticket_new(uuid, text) to service_role;

create or replace function public.signal_ticket_use(t uuid, h text) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  delete from private.signal_ticket where id = t and hash = h and at > now() - interval '60 seconds';
  return found;
end $$;
revoke execute on function public.signal_ticket_use(uuid, text) from public;
grant execute on function public.signal_ticket_use(uuid, text) to anon, authenticated, service_role;
