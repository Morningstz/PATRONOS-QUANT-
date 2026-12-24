-- Morning briefing: hourly at minute 3; the function sends each phone its briefing once a day at its own chosen hour.
create or replace function private.morning_brief() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://cwilefrymitwhdxqbnuo.supabase.co/functions/v1/morning-brief',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select secret from private.bot_secret where id = 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000);
end $$;
revoke execute on function private.morning_brief() from public, anon, authenticated;

select cron.schedule('patronos-morning-brief', '3 * * * *', 'select private.morning_brief()');
