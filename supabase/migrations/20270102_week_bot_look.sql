-- Between the runs of every quarter hour: once a minute look whether a Breakout position is gone on Binance, so its message comes within about a minute.
-- Only asks when something is open. The minute of a run and the one after it are left to the run itself.
create or replace function private.week_bot_look() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.week_bot where enabled and state ->> 'mode' = 'demo' and jsonb_array_length(coalesce(state -> 'pos', '[]'::jsonb)) > 0) then return; end if;
  perform net.http_post(
    url := 'https://cwilefrymitwhdxqbnuo.supabase.co/functions/v1/week-bot',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select secret from private.bot_secret where id = 1)),
    body := '{"look":true}'::jsonb,
    timeout_milliseconds := 30000);
end $$;
revoke execute on function private.week_bot_look() from public, anon, authenticated;
select cron.schedule('patronos-week-look', '2-14,17-29,32-44,47-59 * * * *', $$select private.week_bot_look()$$);
