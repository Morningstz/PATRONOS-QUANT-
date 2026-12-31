-- PATRONOS KEJAR 100 (paper only). The owner reads the bot and may only switch it on or off; money and trades are written by the server.
create table public.week_bot (user_id uuid primary key references auth.users (id) on delete cascade, enabled boolean not null default false, capital numeric not null default 6431 check (capital between 100 and 1000000), cfg jsonb not null default '{}', state jsonb, updated_at timestamptz not null default now());
alter table public.week_bot enable row level security;
create policy "own week bot read" on public.week_bot for select using ((select auth.uid()) = user_id);
create policy "own week bot switch" on public.week_bot for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.week_bot from anon, authenticated;
grant select on public.week_bot to authenticated;
grant update (enabled) on public.week_bot to authenticated;
-- every trained model is kept, the newest one is used; to go back, delete the newest row
create table public.week_model (id bigint generated always as identity primary key, made_at timestamptz not null default now(), note text, model jsonb not null);
alter table public.week_model enable row level security;
revoke all on public.week_model from anon, authenticated;

create or replace function private.week_bot_tick() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.week_bot where enabled) then return; end if;
  perform net.http_post(
    url := 'https://cwilefrymitwhdxqbnuo.supabase.co/functions/v1/week-bot',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select secret from private.bot_secret where id = 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000);
end $$;
revoke execute on function private.week_bot_tick() from public, anon, authenticated;
-- ten seconds after each quarter hour, so the candle has just closed
select cron.schedule('patronos-week-bot', '*/15 * * * *', $$select pg_sleep(8), private.week_bot_tick()$$);
