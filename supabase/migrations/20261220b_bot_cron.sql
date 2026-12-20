-- Run the server bot every 5 minutes (minute 1, 6, 11 ... so the 5m candle has just closed).
create extension if not exists pg_cron;
create extension if not exists pg_net;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.bot_secret (id int primary key default 1 check (id = 1), secret text not null default encode(extensions.gen_random_bytes(24), 'hex'));
insert into private.bot_secret default values;

create or replace function public.bot_cron_check(s text) returns boolean
language sql security definer set search_path = '' stable
as $$ select exists (select 1 from private.bot_secret where secret = s) $$;
revoke execute on function public.bot_cron_check(text) from public, anon, authenticated;
grant execute on function public.bot_cron_check(text) to service_role;

create or replace function private.bot_tick() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://cwilefrymitwhdxqbnuo.supabase.co/functions/v1/bot-tick',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select secret from private.bot_secret where id = 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000);
end $$;

select cron.schedule('patronos-bot-tick', '1-59/5 * * * *', 'select private.bot_tick()');
